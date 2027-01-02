/* PRO VERSETS+ — entraînement libre : afficher → réfléchir → voir la réponse
   Aucun microphone, aucune dictée, aucun point, aucune note, aucune tentative. */
(function (PV) {
  'use strict';
  const { h, icon, plural, query, rng } = PV.util;
  const { toast } = PV.ui;

  const state = {
    queue: [],
    index: 0,
    revealed: false,
    source: null,
    idsKey: null,
    format: 'mixed',
    back: '/avancer',
    limit: 5,
    ratings: {},
    startedAt: null,
    finished: false
  };
  let tracker = null;

  const SOURCES = [
    { id: 'engagement', label: 'Mon engagement', icon: 'target', desc: 'Les passages de votre engagement actif.' },
    { id: 'weak', label: 'À renforcer', icon: 'refresh', desc: 'Les passages à retravailler.' },
    { id: 'personal', label: 'Mes passages', icon: 'star', desc: 'Votre liste de mémorisation.' },
    { id: 'tous', label: 'Tous les passages', icon: 'book', desc: 'L’ensemble du corpus, par popularité.' },
    { id: 'selection', label: 'Ma sélection', icon: 'star', desc: 'Les passages que vous avez mis à revoir.' }
  ];

  function buildQueue(source, extraIds, format, limit=5) {
    let pool;
    if (source === 'engagement') {
      const eng = PV.biblePrograms.currentGoal();
      pool = eng ? eng.passageIds.map((id) => PV.store.getPassage(id)).filter(Boolean) : [];
    } else if (source === 'selection') {
      pool = PV.store.toReview();
      if (!pool.length) pool = PV.mastery.weakPassages().map((w) => w.passage);
    } else if (source === 'weak' || source === 'personal') {
      const rows = source === 'weak' ? PV.study.pool()
        : Object.values(PV.study.data().passages).filter(row => row.uses.memorize);
      pool = rows.map(row => PV.store.getPassage(row.passageId)).filter(Boolean);
    } else if (source === 'ids') {
      if (!extraIds?.length) return [];
      pool = extraIds.map((id) => PV.store.getPassage(id)).filter(Boolean);
    } else {
      pool = PV.store.allPassages().slice().sort((a, b) => a.rank - b.rank);
      if (PV.study.data().preferReadBooks) {
        const read = new Set(PV.study.summarizeReading().chapters.filter(book => book.done).map(book => book.book));
        pool = pool.filter(passage => read.has(Number(passage.bookIndex)));
      }
    }
    if (format === 'words') pool = pool.filter(passage => passage.modes?.mots);
    if (!pool.length) return [];
    const rand = rng(Date.now());
    const arr = pool.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.slice(0,limit);
  }

  function startSession(source, ids, format = 'mixed', back = '/avancer',limit=5,appointment=null) {
    const queue=buildQueue(source,ids,format,limit);
    if (!queue.length) {
      toast(source === 'tous' && PV.study.data().preferReadBooks
        ? 'Déclare une lecture ou choisis une autre liste.'
        : 'Cette liste ne contient aucun passage pour cet exercice.');
      return false;
    }
    if(PV.passes?.take('training')===false)return false;
    state.queue = queue;
    state.index = 0;
    state.revealed = false;
    state.source = source;
    state.idsKey = ids ? ids.join(',') : null;
    state.format = format;
    state.back = back;
    state.appointment = appointment;
    state.credited = false;
    state.limit = limit;
    state.ratings = {};
    state.autoMarked = {};
    state.lastAudioIndex=null;
    state.finished = false;
    state.startedAt = Date.now();
    if (tracker) tracker.stop();
    tracker = PV.store.startActivity('entrainement');
    remember();
    return true;
  }

  function typeOf(i) { return state.format === 'mixed' ? (i%2 === 0 ? 'recitation' : 'reference') : state.format; }

  function remember() {
    PV.study.data().training = state.queue.length && !state.finished ? {
      ...state, queue:state.queue.map(passage => passage.id)
    } : null;
    PV.store.save();
  }

  function resume() {
    const saved = PV.study.data().training;
    if (!saved?.queue.length) return false;
    const queue = saved.queue.map(id => PV.store.getPassage(id));
    if (queue.some(passage => !passage) || !queue[saved.index]) return false;
    Object.assign(state,{ratings:{},autoMarked:{},limit:5,appointment:null,credited:false},saved,{queue});
    if(!state.revealed)state.lastAudioIndex=null;
    tracker?.stop();
    tracker = PV.store.startActivity('entrainement');
    return true;
  }

  function openOptions(ids, back, initial={}) {
    const format=h('select',{class:'input','aria-label':'Exercice'},
      [['mixed','Alterner les exercices'],['reference','Retrouver la référence'],['recitation','Retrouver le passage'],
        ['words','Mots du verset']].map(([key,name])=>h('option',{value:key},name)));
    const source=h('select',{class:'input','aria-label':'Passages'},SOURCES.map(item=>h('option',{value:item.id},item.label)));
    const length=h('select',{class:'input','aria-label':'Taille de la séance'},[5,10,20].map(n=>h('option',{value:n},n+' passages maximum')));
    if (ids?.length) length.value=ids.length<=5?'5':ids.length<=10?'10':'20';
    source.value=initial.source||(PV.study.pool().length?'weak':PV.biblePrograms.currentGoal()?'engagement':'tous');
    if(initial.format)format.value=initial.format;
    const notice=h('p',{role:'status'});
    const launch=h('button',{type:'button',class:'btn btn-primary btn-block',onclick:start},'Commencer l’entraînement');
    const saved=!ids?.length&&PV.study.data().training?.queue.length;
    const entry=PV.modal.open({title:'M’entraîner',className:'bible-sheet pv-premium-form',
      body:h('div',{class:'bible-form'},
        saved?h('button',{type:'button',class:'btn btn-ghost',onclick:()=>{
          PV.modal.close(entry);resumeTraining();
        }},icon('play'),'Reprendre mon entraînement'):null,
        h('label',null,'Exercice',format),
        ids?.length?h('p',null,'Ta sélection · '+ids.length+' '+plural(ids.length,'passage','passages')):h('label',null,'Passages',source),notice,
        h('details',null,h('summary',null,'Personnaliser la séance'),h('label',null,'Taille de la séance',length))),
      footer:launch});
    format.onchange=source.onchange=length.onchange=update;update();
    function update(){
      const list=buildQueue(ids?.length?'ids':source.value,ids,format.value,Number(length.value));
      launch.disabled=!list.length;
      notice.textContent=list.length ? 'Séance sans note · '+list.length+' '+plural(list.length,'passage','passages') : 'Aucun passage compatible. Essaie une autre liste ou un autre exercice.';
    }
    function start() {
      if(!startSession(ids?.length?'ids':source.value,ids,format.value,back,Number(length.value),initial.appointment))return;
      PV.modal.close(entry,true);
      if(state.format==='words')openWord();
      else if(location.hash==='#/avancer/entrainement')PV.router.render();
      else PV.router.go('/avancer/entrainement');
    }
  }

  function resumeTraining(){
    if(!resume())return false;
    if(state.format==='words')openWord();else PV.router.go('/avancer/entrainement');
    return true;
  }

  function render(ctx) {
    PV.app.renderHeader({});
    const view = document.getElementById('view');
    PV.util.clear(view);
    const q = query();

    // Entrée explicite (fiche passage, rappel de révision, engagement)
    if (q.ids) {
      const ids = q.ids.split(',').filter(Boolean);
      if (!state.queue.length || state.source !== 'ids' || state.idsKey !== q.ids) startSession('ids', ids);
    } else if (!state.queue.length && !resume()) {
      const eng = PV.biblePrograms.currentGoal();
      state.source = eng ? 'engagement' : 'tous';
      startSession(state.source);
    }

    if (!state.queue.length) {
      view.appendChild(chooser());
      return;
    }
    if (state.index >= state.queue.length) {
      view.appendChild(finishedView());
      return;
    }
    view.appendChild(sessionView());
  }

  function chooser() {
    const eng = PV.biblePrograms.currentGoal();
    const wrap = h('div', { class: 'stack-3' },
      h('div', { class: 'welcome', style: { paddingBottom: '0' } },
        h('div', { class: 'hello' }, 'Avancer · sans note'),
        h('h1', null, 'M’entraîner'),
        h('div', { class: 'sub' }, 'Aucun microphone, aucune dictée, aucun point. Vous répondez de mémoire, puis vous vérifiez.')
      )
    );
    for (const s of SOURCES) {
      const disabled = s.id === 'engagement' && !eng;
      wrap.appendChild(h('button', {
        class: 'panel tappable flat', type: 'button', disabled: disabled,
        style: { width: '100%', textAlign: 'left', border: '0', color: 'inherit', font: 'inherit', opacity: disabled ? 0.5 : 1 },
        onclick: () => {
          if (disabled) return;
          if (startSession(s.id)) render();
        }
      },
        h('div', { class: 'row-center' },
          h('span', { class: 'lead-icon', html: icon(s.icon) }),
          h('div', { class: 'grow' },
            h('div', { style: { fontWeight: '650' } }, s.label),
            h('div', { class: 'tiny dim' }, s.desc)
          ),
          h('span', { class: 'chev dim', html: icon('chevron') })
        )
      ));
    }
    wrap.appendChild(h('p', { class: 'tiny dim tc', style: { marginTop: '8px' } },
      'Règle C04 : l’entraînement n’active jamais le microphone et ne valide jamais la maîtrise.'));
    return wrap;
  }

  function sessionView() {
    const passage = state.queue[state.index];
    if (state.format === 'words') return h('div',{class:'train-wrap learning-screen'},
      h('p',{class:'tiny dim'},(state.index+1)+' / '+state.queue.length),
      h('h1',null,'Mots du verset'),
      h('button',{type:'button',class:'btn btn-primary',onclick:openWord},icon('play'),'Continuer'),
      h('button',{type:'button',class:'btn btn-ghost',onclick:quit},'Terminer'));
    const type = typeOf(state.index);
    const revealed = state.revealed;
    const marked = !!(PV.store.state.flags.revoir || {})[passage.id];

    const promptLabel = type === 'recitation' ? 'À réciter de mémoire' : 'Quelle est la référence ?';
    const question=type==='recitation'?'Récite de mémoire le passage de '+PV.voice.referenceForSpeech(passage)+'.':
      promptLabel+' '+PV.ui.passageText(passage);

    const card = h('div', { class: 'train-card' },
      h('div', { class: 'prompt-label' }, promptLabel),
      type === 'recitation'
        ? h('div', { class: 'prompt-ref' }, passage.ref)
        : h('p', { class: 'prompt-verse' }, PV.ui.passageText(passage)),
      !revealed
        ? h('p', { class: 'hint' },
            type === 'recitation'
              ? 'Récitez mentalement ou à voix haute, puis vérifiez.'
              : 'Donnez livre, chapitre et versets, puis vérifiez.')
        : h('div', { class: 'reveal' },
            type === 'recitation'
              ? h('p', { class: 'verse-text', style: { textAlign: 'left' } }, PV.quiz.highlightedPassage(passage))
              : h('div', { class: 'prompt-ref', style: { fontSize: 'var(--fs-xl)' } }, passage.ref),
            h('div', { class: 'version tiny dim', style: { marginTop: '10px' } }, passage.translationLabel)
          )
    );

    const options = [
      { label:marked ? 'Retirer de la liste à revoir' : 'Ajouter à revoir', icon:'refresh', run:() => {
        delete state.autoMarked[passage.id];
        if (marked) PV.store.clearReview(passage.id); else PV.store.markToReview(passage.id);
        remember();render();
      } }
    ];
    if(!revealed){
      options.unshift({label:'Écouter la question',icon:'volume',run:()=>PV.voice.readQuestion(question,{manual:true})});
      if(state.lastAudioIndex!==state.index){
        state.lastAudioIndex=state.index;
        queueMicrotask(()=>{if(card.isConnected)PV.voice.readQuestion(question);});
      }
    }
    if (revealed || type === 'reference') options.push({ label:'Écouter l’extrait', icon:'volume',
      run:() => PV.voice.speak(PV.ui.passageText(passage)) });
    if (passage.modes?.mots) options.push({ label:'Mots du verset', icon:'puzzle',
      run:() => PV.router.go('/avancer/mots?passage=' + passage.id + '&source=training') });
    if (passage.modes?.reference) options.push({ label:'Retrouver la référence', icon:'target',
      run:() => PV.router.go('/avancer/reference?passage=' + passage.id + '&source=training') });
    if (revealed && passage.modes?.dictee) options.push({ label:'Vérifier sans aide', icon:'mic',
      run:() => PV.play.startLearningRecall(passage, { returnTo:'/avancer/entrainement' }) });

    const toolbar = PV.ui.learningActions(h('button', { class:'btn btn-primary', onclick:() => {
      PV.voice.stopSpeaking();
      if (revealed) next();
      else { state.revealed = true; PV.store.recordLearning(passage, 'entrainement_libre', true); remember(); render(); }
    } }, revealed ? 'Suivant' : 'Voir la correction'), options);
    const rate=(value)=>{
      state.ratings[passage.id]=value;
      if(value==='review'&&!marked){
        PV.store.markToReview(passage.id);
        state.autoMarked[passage.id]=true;
      } else if(value==='known'&&state.autoMarked[passage.id]){
        PV.store.clearReview(passage.id);
        delete state.autoMarked[passage.id];
      }
      remember();render();
    };
    const rating=revealed?h('div',{class:'bible-actions training-ratings'},
      h('button',{class:'btn btn-ghost',type:'button','aria-pressed':String(state.ratings[passage.id]==='known'),onclick:()=>rate('known')},'Je l’avais'),
      h('button',{class:'btn btn-ghost',type:'button','aria-pressed':String(state.ratings[passage.id]==='review'),onclick:()=>rate('review')},'À revoir')):null;

    const head = h('div', { class: 'row-between', style: { marginBottom: '4px' } },
      h('button', { class: 'btn btn-quiet', onclick: quit }, icon('close'), 'Terminer'),
      h('span', { class: 'tiny dim' }, `${state.index + 1} / ${state.queue.length}`)
    );

    return h('div', { class: 'train-wrap learning-screen' },
      head,
      card,
      rating,
      toolbar,
      h('p', { class: 'tiny dim tc' }, 'Entraînement libre · aucune note enregistrée · la maîtrise ne change pas.')
    );
  }

  function next(redraw = true) {
    state.index++;
    state.revealed = false;
    if (state.index >= state.queue.length) {
      state.finished = true;
      saveSummary();
      if (tracker) { tracker.stop(); tracker = null; }
    }
    remember();
    if (redraw) render();
  }

  function openWord() {
    const item = state.queue[state.index];
    if (item) PV.router.go('/avancer/mots?' + new URLSearchParams({passage:item.id,source:'training-words'}));
  }

  function wordNext(assisted) {
    const passage=state.queue[state.index];
    if(!passage||state.finished)return;
    state.ratings[passage.id]=assisted?'review':'known';
    next(false);
    if (state.finished) PV.router.go('/avancer/entrainement');
    else openWord();
  }

  function quit() {
    PV.voice.stopQuestion();
    if (tracker) { tracker.stop(); tracker = null; }
    if(!state.finished)saveSummary();
    state.queue = [];
    const back = query().back || state.back;
    remember();
    PV.router.go(['/focus','/progression','/bible/passages','/bible/engagements','/bible/agenda'].includes(back.split('?')[0]) ? back : '/avancer');
  }

  function sessionReport() {
    const ids = state.queue.slice(0,state.index+Number(state.revealed)).map(passage=>passage.id);
    return { at:Date.now(), ids, format:state.format, completed:state.finished,
      review:ids.filter(id=>state.ratings[id]==='review'),
      known:ids.filter(id=>state.ratings[id]==='known') };
  }

  function saveSummary() {
    const report = sessionReport();
    if(!report.ids.length || PV.store.isDemo() || PV.sim) return;
    PV.study.data().lastTraining = report;
    if(!state.finished) return;
    state.credited=PV.agenda.credit({id:'training-'+state.startedAt,at:report.at,appointment:state.appointment,
      kinds:state.appointment?[state.appointment.kind]:['practice'],
      keys:report.ids.map(id=>PV.study.gameKey(PV.store.getPassage(id))).filter(Boolean)});
  }

  function reviewEntries() {
    // Sélection personnelle et recommandations restent distinctes de la liste du test.
    const rows = new Map();
    function add(passage, note) {
      if (!passage) return;
      const key = PV.study.gameKey(passage) || passage.id;
      if (!rows.has(key)) rows.set(key,{passageId:passage.id,note});
    }
    for (const p of PV.store.toReview()) add(p,'Ma sélection');
    for (const w of PV.mastery.weakPassages())
      add(w.passage,w.overall==='a_confirmer'?'À confirmer':'À renforcer');
    for (const row of Object.values(PV.study.data().passages))
      if (row.status==='weak'||row.status==='acquired')
        add(PV.store.getPassage(row.passageId),row.status==='weak'?'À renforcer':'À confirmer');
    return [...rows.values()];
  }

  function retryAction(ids,format) {
    const selected = ids.filter(id=>PV.store.getPassage(id));
    if(!selected.length)return null;
    const label=selected.length>20?'Préparer une séance':
      'Retravailler '+selected.length+' '+plural(selected.length,'passage','passages');
    return PV.bibleHub.action(label,()=>{
      PV.modal.closeAll();
      openOptions(selected,'/avancer',{format});
    },'refresh',true);
  }

  function reviewList(rows) {
    PV.modal.open({title:'Passages à revoir',className:'pv-premium-form',
      body:PV.ui.passageList(rows,'Tu n’as aucun passage à revoir.'),
      footer:retryAction(rows.map(row=>row.passageId))});
  }

  function reportEntries(report,ids) {
    return ids.map(passageId=>({passageId,note:report.review.includes(passageId)?'À revoir':
      report.known.includes(passageId)?'Retrouvé':null}));
  }

  function reportStats(report) {
    const {ids,known,review}=report;
    const stats=h('div',{class:'training-totals','aria-label':'Passages de la séance'});
    function metric(group,title,label,kind) {
      const button=h('button',{type:'button','aria-haspopup':'dialog',disabled:!group.length,
        class:'training-total '+kind,onclick:()=>{
          PV.modal.open({title,body:PV.ui.passageList(reportEntries(report,group)),
            footer:kind==='review'?retryAction(group,report.format):null});
        }},h('strong',null,String(group.length)),h('span',null,label));
      stats.append(button);
    }
    metric(ids,'Passages travaillés','Travaillés','all');
    if(report.format!=='words'||known.length||review.length){
      metric(known,'Passages retrouvés','Retrouvés','known');
      metric(review,'À revoir dans cette séance','À revoir','review');
    }
    const unrated=ids.length-known.length-review.length;
    return h('div',{class:'training-report'},stats,
      report.format!=='words'&&unrated>0?h('p',{class:'explain'},unrated+' '+plural(unrated,'passage','passages')+' sans autoévaluation'):null,
      retryAction(review,report.format));
  }

  function showSummary() {
    const report=PV.study.data().lastTraining;
    if(!report)return;
    PV.modal.open({title:'Dernier bilan d’entraînement',className:'pv-premium-form',
      period:PV.util.fmtDate(report.at)+(report.completed===false?' · Séance interrompue':''),
      body:h('div',{class:'bible-list'},reportStats(report),PV.ui.passageList(reportEntries(report,report.ids)))});
  }

  function finishedView() {
    const report=sessionReport();
    return h('div', { class:'train-wrap tc' },
      h('section', { class:'panel gold-edge training-finish' },
        h('span',{class:'lead-icon'},icon('check')),
        h('h1',null,'Série terminée'),
        state.credited?h('p',null,'Séance ajoutée au bilan de tes engagements.'):null,
        reportStats(report),
        h('p',{class:'explain'},'Entraînement sans note · maîtrise inchangée'),
        h('div', { class:'training-end-actions' },
          h('button', { class:'btn btn-ghost',type:'button',onclick:()=>{
            if (!startSession(state.source,state.idsKey?.split(','),state.format,state.back,state.limit)) return;
            if (state.format === 'words') openWord(); else render();
          } }, 'Recommencer'),
          h('button', { class:report.review.length?'btn btn-ghost':'btn btn-primary',type:'button',onclick:quit }, 'Terminer')
        )
      )
    );
  }

  PV.screens = PV.screens || {};
  PV.screens.reviewEntries = reviewEntries;
  PV.screens.reviewList = reviewList;
  PV.screens.entrainement = render;
  PV.screens.trainingOptions = openOptions;
  PV.screens.resumeTraining = resumeTraining;
  PV.screens.trainingSummary = showSummary;
  PV.screens.trainingWordNext = wordNext;
  PV.screens.trainingStart = openOptions;
  PV.screens.trainingState = state;
})(window.PV = window.PV || {});
