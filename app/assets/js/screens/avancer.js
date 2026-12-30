/* PRO VERSETS+ — Avancer : explorer, rechercher, lire, s'entraîner sans note */
(function (PV) {
  'use strict';
  const { h, icon, plural } = PV.util;
  const { toast } = PV.ui;

  /* ---------- Écran racine ---------- */
  function render() {
    PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);
    const eng = PV.store.engagementToFollow();
    const currentPlan = PV.study.data().plans.filter(plan=>plan.kind==='memorize'&&!plan.archived)
      .sort((a,b)=>a.end-b.end).find(plan=>{const state=PV.studyPlans.progress(plan);return !state.ended&&state.left;});
    const reviews = PV.screens.reviewEntries();
    const due = PV.store.dueReviews();

    const wrap = h('div', { class:'hub-card-stack avancer-home' });
    wrap.appendChild(PV.ui.rootChrome());
    wrap.appendChild(h('header', { class: 'study-banner avancer-banner' },
      h('h1', null, icon('book'), 'Avancer')
    ));

    // Bloc 1 : recherche
    wrap.appendChild(h('button', {
      class: 'searchbar', type: 'button',
      onclick: () => PV.bibleSearch.open(),
      'aria-label': 'Rechercher un passage'
    }, h('span', { html: icon('search') }), 'Référence, mots, thème, livre…', h('span', { class: 'chev', style: { marginLeft: 'auto' }, html: icon('filter') })));

    // Bloc 2 : suivi de l’engagement ouvert
    if (eng || currentPlan) {
      const follow=currentPlan||eng;
      const state=currentPlan&&PV.studyPlans.progress(currentPlan);
      const prog=state ? {mastered:state.done,target:state.target,remainingDays:state.remainingDays,
        pct:Math.round(100*state.done/Math.max(1,state.target))} : PV.analytics.engagementProgress(eng);
      const detail=()=>currentPlan ? PV.router.go('/bible/engagements?from=avancer&type=memorize') : PV.router.go('/avancer/engagement/'+eng.id);
      const expired = follow.end < PV.util.startOfDay(Date.now());
      const deadline = expired ? 'Échéance dépassée' : prog.remainingDays
        ? prog.remainingDays + ' ' + plural(prog.remainingDays, 'jour restant', 'jours restants')
        : 'Dernier jour';
      wrap.appendChild(h('section', { class: 'panel gold-edge engagement-follow' },
        h('div', { class: 'card-head' },
          h('span', { class: 'lead-icon', html: icon('target') }),
          h('h2', { class: 'grow' }, 'Mon engagement'),
          h('button', {class:'pv-stat-link gold-text',type:'button','aria-haspopup':'dialog',
            onclick:()=>engagementResults(eng,state?.masteredKeys)},h('strong',null,prog.mastered + ' / ' + prog.target),icon('chevron'))),
        h('p', { class: 'explain engagement-follow-goal' }, currentPlan?.title||('Maîtriser ' + prog.target + ' passages')),
        h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Passages maîtrisés',
          'aria-valuemin': 0, 'aria-valuemax': prog.target, 'aria-valuenow': prog.mastered },
          h('span', { style: { width: prog.pct + '%' } })),
        h('div', { class: 'study-hub-actions' },
          h('span', { class: 'study-deadline' }, icon('calendar'), deadline),
          h('button', { class: 'btn btn-primary', onclick: detail },
            icon('target'), 'Voir le suivi'))
      ));
    } else {
      wrap.appendChild(h('button', {
        class: 'panel tappable flat', type: 'button',
        style: { width: '100%', textAlign: 'left', border: '0', color: 'inherit', font: 'inherit' },
        onclick: () => PV.router.go('/avancer/engagement/nouveau')
      },
        h('div', { class: 'row-between' },
          h('div', null,
            h('h3', { style: { fontSize: 'var(--fs-base)' } }, 'Nouvel engagement'),
            h('p', { class: 'explain', style: { marginTop: '2px' } }, '5, 10, 20, 30 passages ou un nombre personnalisé.')
          ),
          h('span', { class: 'btn btn-ghost btn-sm' }, 'Créer')
        )
      ));
    }

    const engagementNode = wrap.lastElementChild;
    engagementNode.classList.add('avancer-engagement');
    const seals = PV.analytics.sealCounts();
    const anchored = seals.ancre;
    const objective = PV.store.state.prefs.objective || 40;
    const paragraphs = Object.values(PV.study.data().passages);
    const toVerify = paragraphs.filter(row => Object.keys(row.alerts || {}).length);
    const inStudy = PV.study.pool().length;
    const resume=PV.study.data().training?.queue?.length;
    const firstTime=!paragraphs.some(row=>row.uses.memorize);
    const ready=inStudy>=PV.study.MIN_POOL;
    const nextRoadmap = resume ? 'Reprendre' : toVerify.length ? 'Vérifier' :
      firstTime ? 'Faire le point' : ready ? 'Lancer le test' : 'Continuer';
    let roadmapHint;
    if (resume) roadmapHint = 'Ton entraînement est prêt à reprendre.';
    else if (toVerify.length) roadmapHint = toVerify.length + ' ' + plural(toVerify.length, 'passage à vérifier', 'passages à vérifier');
    else if (firstTime) roadmapHint = 'Choisir tes premiers passages à mémoriser.';
    else if (ready) roadmapHint = 'Tes passages sont prêts pour le test de maîtrise.';
    else if (due.length) roadmapHint = due.length + ' ' + plural(due.length, 'passage à réviser', 'passages à réviser');
    else roadmapHint = anchored + ' / ' + objective + ' passages ancrés';
    const nextAction=()=>{
      if(resume&&PV.screens.resumeTraining())return;
      if(toVerify.length){showReviews(toVerify);return;}
      if(firstTime){assessment();return;}
      if(ready){PV.biblePrograms.test();return;}
      PV.screens.roadmapStart();
    };

    // Bloc 3 : séance guidée (action dominante) et exploration
    const topDuo=h('div', { class: 'duo' },
      h('button', {
        class: 'panel tappable gold-edge card-gold study-roadmap', type: 'button',
        style: { border: '0', color: 'inherit', font: 'inherit' },
        onclick:nextAction
      },
        h('span', { class: 'ico', html: icon('sparkle') }),
        h('h3', null, 'Ma feuille de route'),
        h('p', null, roadmapHint),
        h('span', { class: 'badge plain duo-action avancer-roadmap-action' }, icon('playCircle'), nextRoadmap)
      ),
      h('button', {
        class: 'panel tappable', type: 'button',
        style: { border: '0', color: 'inherit', font: 'inherit' },
        onclick: explore
      },
        h('span', { class: 'ico', html: icon('book') }),
        h('h3', null, 'Explorer'),
        h('p', null, 'Par livre, thème ou catégorie.'),
        h('span', { class: 'badge plain duo-action' }, icon('arrowRight'), 'Parcourir')
      )
    );
    const calendar = PV.agendaGrid();
    calendar.classList.add('avancer-calendar');
    engagementNode.before(topDuo, calendar);

    const lastTest=PV.store.sessions.filter(item=>item.studyTest).sort((a,b)=>b.at-a.at)[0];

    wrap.appendChild(h('div', { class: 'hub-secondary' },
      h('button', { class: 'hub-action', type: 'button', onclick: () => PV.bibleHub.enter('/avancer') },
        icon('book'), h('strong', null, 'Lire la Bible'), icon('chevron')),
      h('button', { class: 'hub-action', type: 'button', 'aria-haspopup': 'dialog', onclick: () =>
        PV.ui.actionSheet('Mes passages et engagements',[
          ['book','Mes passages' ,()=>PV.bibleHub.showPassages('pending')],
          ['target','À renforcer · '+inStudy,()=>PV.bibleHub.showPassages('weak')],
          ['mic','Tester ma maîtrise',PV.biblePrograms.test,Math.min(inStudy,10)+'/10 passages éligibles'],
          ['calendar','Mes engagements',()=>PV.router.go('/bible/agenda?vue=engagements&from=avancer')]
        ]) },icon('book'),h('strong',null,'Mes passages et engagements'),icon('chevron')),
      toVerify.length ? h('button',{class:'hub-action',type:'button',onclick:()=>showReviews(toVerify)},
        icon('refresh'),h('strong',null,toVerify.length+' à vérifier'),icon('chevron')) : null,
      lastTest||PV.study.data().lastTraining ? h('button',{class:'hub-action',type:'button',onclick:()=>PV.ui.actionSheet('Dernier bilan',[
        ...(PV.study.data().lastTraining?[['book','Entraînement',PV.screens.trainingSummary]]:[]),
        ...(lastTest?[['target','Test de maîtrise',()=>PV.router.go('/defi/rapport/'+lastTest.id)]]:[])
      ])},icon('chart'),h('strong',null,'Dernier bilan'),icon('chevron')):null,
      h('button', { class: 'hub-action', type: 'button', 'aria-haspopup': 'dialog', onclick: () =>
        PV.screens.trainingOptions() }, icon('eye'), h('strong', null, 'M’entraîner'), icon('chevron')),
      h('button', { class: 'hub-action', type: 'button', 'aria-haspopup': 'dialog', onclick: () =>
        PV.ui.actionSheet('Collections et feuille de route', [
          ['book', 'Collections thématiques', chooseCollection],
          ['target', 'Régler ma feuille de route', planSettings],
          ['edit','Reprendre mon état des lieux',assessment],
          ['layers', 'Parcourir par catégorie', () => PV.bibleSearch.open({browse:true})]
        ]) }, icon('layers'), h('strong', null, 'Collections et réglages'), icon('chevron')),
      reviews.length ? h('button', { class:'hub-action', type:'button', 'aria-haspopup':'dialog',
        onclick:()=>PV.screens.reviewList(reviews) },
        icon('refresh'), h('strong', null, reviews.length + ' ' + plural(reviews.length, 'passage à revoir', 'passages à revoir')), icon('chevron')) : null));
    view.appendChild(wrap);
  }

  function engagementResults(eng,keys) {
    const rows = keys ? keys.map(key=>({key})) :
      eng.passageIds.filter(id=>PV.mastery.isMastered(id)).map(passageId=>({passageId}));
    PV.modal.open({title:'Passages maîtrisés',period:'Mon engagement',
      body:PV.ui.passageList(rows,'Aucun passage maîtrisé pour cet engagement pour le moment.')});
  }

  function assessment() {
    PV.ui.actionSheet('Faire mon état des lieux',[
      ['book','Je connais déjà des passages',()=>PV.bibleHub.chooseImport('declared'),'Les mettre à renforcer pour préparer le test'],
      ['plus','Choisir des passages à mémoriser',()=>PV.bibleHub.chooseImport(),'Me constituer une première liste'],
      ['play','Découvrir avec une courte séance',()=>PV.screens.trainingOptions()]
    ]);
  }

  function showReviews(rows) {
    PV.modal.open({title:'Passages à vérifier',body:PV.ui.appendPages(h('div',{class:'bible-list'}),rows,row=>
      PV.bibleHub.action(row.ref,()=>PV.bibleHub.passageSheet(row),'refresh'))});
  }

  function explore() {
    PV.ui.actionSheet('Explorer',[
      ['search','Chercher dans la Bible',()=>PV.bibleSearch.open({browse:true})],
      ['plus','Ajouter plusieurs passages',()=>PV.bibleSearch.open({browse:true,multiple:true})],
      ['layers','Collections thématiques',chooseCollection],
      ['list','Importer une liste',()=>PV.bibleHub.chooseImport()]
    ]);
  }

  function themesForLearning() {
    const groups = new Map();
    for (const passage of PV.store.allPassages()) {
      if (!Object.values(passage.modes || {}).some(Boolean)) continue;
      if (!groups.has(passage.category)) groups.set(passage.category, []);
      groups.get(passage.category).push(passage);
    }
    return [...groups.entries()].sort(([left], [right]) => left.localeCompare(right, 'fr'));
  }

  function chooseCollection() {
    const entry = PV.modal.open({ title: 'Collections thématiques',
      body: h('div', { class: 'learning-choices' }, themesForLearning().map(([theme, passages]) =>
        h('button', { class: 'row', type: 'button', onclick: () => {
          PV.modal.close(entry);
          const ordered = passages.slice().sort((a,b) => Number(PV.store.learned(a)) - Number(PV.store.learned(b)) ||
            a.level-b.level || a.rank-b.rank);
          PV.screens.seanceStart(ordered.slice(0,3).map(({id})=>id));
        } }, h('span', { class: 'grow' }, theme), h('span', { class: 'tiny dim' }, passages.length + ' citations')))) });
  }

  function planSettings() {
    const prefs = PV.store.state.prefs;
    const objective = h('input', { class:'input', type:'number', min:1, max:PV.store.allPassages().length,
      required:true, value:prefs.objective || 40 });
    const rhythm = h('select', { class:'select' },
      [['courte','Séances courtes'],['reguliere','Séances régulières'],['flexible','Rythme flexible']].map(([id,label]) =>
        h('option', { value:id, selected:(prefs.learningRhythm || 'flexible') === id }, label)));
    const theme = h('select', { class:'select' }, h('option', {value:''}, 'Tous les thèmes'),
      themesForLearning().map(([name]) => h('option', { value:name, selected:prefs.learningThemes?.includes(name) }, name)));
    const why = h('input', { class:'input', type:'text', value:'', maxlength:100, placeholder:'Facultatif' });
    const fields = h('form', { class:'game-option-stack', onsubmit:(event) => { event.preventDefault(); apply(); } },
      h('label',{class:'field'},'Objectif de citations',objective),
      h('label',{class:'field'},'Rythme',rhythm),
      h('details',null,h('summary',null,'Personnaliser ma feuille de route'),h('div',{class:'bible-form'},
        h('label',{class:'field'},'Thème préféré',theme),h('label',{class:'field'},'Raison de l’ajustement',why))));
    const entry = PV.modal.open({ title:'Ma feuille de route',className:'pv-premium-form',body:fields,
      footer:h('button',{ class:'btn btn-primary btn-block', onclick:apply }, 'Enregistrer') });
    function apply() {
      if (!fields.reportValidity()) return;
      const previous = prefs.objective || 40;
      const target = Number(objective.value);
      PV.store.setLearningPlan(target, rhythm.value, theme.value, why.value.trim(), previous);
      PV.modal.close(entry);
      PV.router.render();
    }
  }

  function renderRecherche() {
    render();
    queueMicrotask(()=>{ if(PV.router.path==='/avancer/recherche')PV.bibleSearch.open({browse:true}); });
  }

  function renderPassage(ctx) {
    render();
    const passage=PV.store.getPassage(ctx.params.id);
    if(passage)queueMicrotask(()=>{ if(PV.router.path==='/avancer/passage/'+ctx.params.id)PV.passageSheet.open(passage); });
    else toast('Passage introuvable.');
  }

  PV.screens = PV.screens || {};
  PV.screens.avancer = render;
  PV.screens.engagementResults = engagementResults;
  PV.screens.recherche = renderRecherche;
  PV.screens.passage = renderPassage;
  PV.screens.chooseLearningCollection = chooseCollection;
})(window.PV = window.PV || {});





