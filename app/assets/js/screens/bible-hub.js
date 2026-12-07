/* Accueil Bible et tableaux de bord issus des quatre références visuelles. */
(function (PV) {
  'use strict';
  const { h, icon, query, fmtDate, uid } = PV.util;
  const S = PV.study;
  const P = PV.studyPlans;
  const paths = { home:'/bible', passages:'/bible/passages', progress:'/bible/progression',
    commitments:'/bible/engagements', agenda:'/bible/engagements?vue=aujourdhui' };
  let books = [], testament = 'NT', openedBook = null, passFilter = 'all', goalsFilter = 'active';
  let currentRoute = '', backRoute = '/focus', agendaFilter='';

  const go = key => PV.router.go(paths[key] || key);
  const action = (label, run, glyph, primary = false) => h('button',
    { type:'button', class:'btn ' + (primary ? 'btn-primary' : 'btn-ghost'), onclick:run }, glyph ? icon(glyph) : null, label);
  const tile = (label, glyph, run) => h('button',{ type:'button', class:'bible-tile', onclick:run },icon(glyph),h('span',null,label));
  const tag = (label, kind = '') => h('span',{class:'bible-tag ' + kind},label);
  const card = (...children) => h('section',{class:'bible-card'},...children);
  const subtitle = (title,text) => h('div',{class:'bible-heading'},h('h1',null,title),text ? h('p',null,text) : null);
  const bar = (done,total,label) => h('div',{class:'bible-meter',role:'progressbar','aria-label':label,
    'aria-valuemin':0,'aria-valuemax':Math.max(1,total),'aria-valuenow':Math.min(done,Math.max(1,total))},
    h('span',{style:{width:Math.min(100,100*done/Math.max(1,total)) + '%'}}));
  const info = (title,value,glyph) => h('div',{class:'bible-number'},glyph ? icon(glyph) : null,
    h('strong',null,value),h('span',null,title));
  const pct = (done,total) => Math.round(100*done/Math.max(1,total));
  const ring = (done,total) => h('div',{class:'bible-ring','aria-label':'Avancement global',
    style:{'--bible-pct':100*done/Math.max(1,total)+'%'}},h('strong',null,pct(done,total)+' %'));
  const bookName = id => books.find(book => book.id === id)?.name || 'Bible';
  const labelFor = row => ({ pending:'pending', weak:'weak', acquired:'acquired', mastered:'mastered' }[row.status] || 'neutral');
  const preferred = () => PV.study.data().preferReadBooks;

  function enter(from) {
    if (from && !/^\/bible(?:[/?]|$)/.test(from)) backRoute = from;
    go('home');
  }

  function refresh() {
    const view = document.getElementById('view');
    if (!view.querySelector('.bible-hub')) return;
    const top = view.scrollTop;
    render(currentRoute,true);
    view.scrollTop = top;
  }

  function chrome(key) {
    const secondary = key !== 'home';
    return h('header',{class:'bible-chrome'},
      h('button',{type:'button',class:'bible-round','aria-label':'Retour',
        onclick:() => secondary ? go('home') : go(backRoute)},icon('arrowRight','flip')),
      h('button',{type:'button',class:'bible-brand','aria-label':'Accueil Bible',onclick:() => go('home')},
        h('img',{src:'assets/branding/logo.webp',alt:'Pro Versets+'})),
      key === 'home'
        ? h('button',{type:'button',class:'bible-round','aria-label':'Mes rappels',onclick:() => go('agenda')},
          icon('bell'),P.reminders().length ? h('i',{class:'bible-notice','aria-hidden':'true'}) : null)
        : h('button',{type:'button',class:'bible-round','aria-label':'Statistiques',onclick:() => key === 'progress' ? readingHistory() : key === 'home' ? go('progress') : stats(key)},
          icon('chart')));
  }

  function readerPosition() {
    const identity = PV.online.account?.id;
    const prefix = 'pv.bible.' + (identity ? identity + '.' : '');
    try {
      const loc = JSON.parse(localStorage.getItem(prefix + 'location'));
      if (!loc?.book) return null;
      const anchor = JSON.parse(localStorage.getItem(prefix + loc.book + '.' + loc.chapter + '.position'));
      const verse = Number(anchor?.block_id?.split('-').at(-1)) || loc.verse || 1;
      return { ...loc, verse };
    } catch { return null; }
  }

  function home() {
    const location = readerPosition();
    const reading = S.summarizeReading();
    const follow = S.data().plans.find(plan => plan.kind === 'reading' && !plan.archived && !P.progress(plan).ended && P.progress(plan).left);
    const latest = location && reading.chapters.find(item => item.book === location.book);
    const repeated = location ? S.data().readings.filter(event=>event.book===location.book&&event.chapter===location.chapter&&event.at).length : 0;
    return [
      subtitle('Bible','Lecture · Suivi · Méditation · Mémorisation'),
      h('button',{type:'button',class:'bible-searchbar',onclick:() => PV.bibleSearch.open()},icon('search'),
        h('span',null,'Rechercher un passage, un mot, un thème…'),icon('mic')),
      h('section',{class:'bible-card bible-resume'},
        h('div',{class:'bible-resume-art','aria-hidden':'true'}),
        h('div',{class:'bible-resume-content'},h('h2',null,location ? 'Ma lecture en cours' : 'Commencer ma lecture'),
          h('div',{class:'bible-resume-heading'},
            h('strong',{class:'bible-resume-title'},location ? bookName(location.book) + ' ' + location.chapter + ' / ' + latest?.total : 'Louis Segond 1910'),
            latest ? tag(pct(latest.done,latest.total)+' %') : null),
          latest ? bar(latest.done,latest.total,'Chapitres terminés dans ce livre') : null,
          location ? h('p',null,'Dernier verset · ' + bookName(location.book) + ' ' + location.chapter + ':' + location.verse) : null,
          h('div',{class:'bible-actions'},action(location ? 'Reprendre la lecture' : 'Ouvrir la Bible',() => PV.bible.open({resume:true}), 'play',true),
            location ? action('Ouvrir la Bible',() => PV.bible.open(),'book') : null))),
      h('div',{class:'bible-tiles'},tile('Lire un passage','book',() => PV.bibleSearch.open()),
        tile('Prendre un engagement','target',() => PV.biblePrograms.edit()),
        tile('Mes passages','book',() => showPassages('reread')),tile('Méditation','edit',() => showPassages('meditate'))),
      card(h('h2',null,'Mon avancement global'),
        h('div',{class:'bible-progress-metrics'},ring(reading.done,reading.total),
          h('div',{class:'bible-numbers two'},info('Chapitres lus',reading.done + ' / ' + reading.total,'chart'),
            info('Livres lus',reading.books + ' / ' + books.length,'book'))),
        action('Voir ma progression',() => go('progress'),'chart')),
      follow ? progressCard(follow,true) : card(h('h2',null,'Mes engagements'),action('Voir mes engagements',() => go('commitments'),'target')),
      repeated>=2 ? card(h('h2',null,'Un passage à retenir ?'),
        h('p',null,'Tu as déjà lu ce chapitre plusieurs fois. Tu peux choisir un verset à mémoriser.'),
        action('Revoir le passage',()=>PV.bible.open({resume:true}),'book')) : null,
      h('div',{class:'bible-tiles'},tile('Livres de la Bible','book',() => PV.bible.open()),
        tile('Suivi et statistiques','chart',() => go('progress')),
        tile('Passages à mémoriser','target',() => showPassages('pending')),
        tile('Plans et rappels','bell',() => go('agenda')))
    ];
  }

  const filterNames = { all:'Tous',pending:'À mémoriser',weak:'À renforcer',acquired:'Acquis',mastered:'Maîtrisés',
    meditate:'À méditer',favorite:'Favoris',reread:'À relire' };
  function passMatches(row, key) {
    if (key === 'all') return row.status || Object.keys(row.uses).length;
    if (['pending','weak','acquired','mastered'].includes(key)) return row.status === key;
    return !!row.uses[key];
  }
  function showPassages(key = 'all') {
    passFilter=key;
    if(PV.router.path===paths.passages)refresh();else go('passages');
  }

  function passCard(row) {
    const title = row.status ? S.STATES[row.status] : row.uses.meditate ? 'À méditer' : row.uses.favorite ? 'Favori' : 'À relire';
    const flagged = Object.values(row.alerts || {}).length;
    const details = flagged ? 'À vérifier' : row.status === 'mastered' ? 'Maîtrisé le ' + fmtDate(row.masteredAt)
      : row.lastTest ? 'Dernière évaluation · ' + fmtDate(row.lastTest) :
        row.meditations.length ? row.meditations.length + ' méditation(s)' : 'Ajouté le ' + fmtDate(row.at);
    const milestone=S.nextMilestone(row);
    return h('button',{type:'button',class:'bible-card bible-passage ' + labelFor(row),onclick:() => passageSheet(row)},
      h('span',{class:'bible-passage-icon'},icon('book')),
      h('span',{class:'bible-passage-text'},h('strong',null,row.ref),h('span',null,row.text),
        h('small',null,milestone?.label||details),row.declaredAt&&row.status==='weak'&&!row.testCount?h('small',null,'Déclaré par moi'):null),
      h('span',{class:'bible-passage-status'},tag(title,labelFor(row)),icon('chevron')));
  }

  function passages() {
    const all = Object.values(S.data().passages).filter(row => passMatches(row,'all')).sort((a,b) => (b.lastTest || b.at) - (a.lastTest || a.at));
    const results = h('div',{class:'bible-list'});
    const field = h('input',{class:'input',type:'search','aria-label':'Chercher dans mes passages',placeholder:'Rechercher dans mes passages…',oninput:draw});
    function draw() {
      const text = S.compact(field.value);
      const rows = all.filter(row => passMatches(row,passFilter) && S.compact(row.ref + ' ' + row.text).includes(text));
      PV.util.clear(results);
      if(rows.length)PV.ui.appendPages(results,rows,passCard);
      else results.append(card(h('p',null,text?'Aucun passage pour cette recherche.':'Cette liste attend son premier passage.'),
        action('Chercher dans la Bible',()=>PV.bibleSearch.open(),'search')));
    }
    draw();
    const count = S.pool().length;
    return [subtitle('Mes passages','Mémorisation · Méditation · Favoris · À relire'),
      h('div',{class:'bible-searchbar bible-input-search'},icon('search'),field),
      h('div',{class:'bible-filters','aria-label':'Filtres de mes passages'},Object.entries(filterNames).map(([key,name]) =>
        h('button',{type:'button','aria-pressed':String(passFilter===key),onclick:() => {
          passFilter=key; draw();
          for (const item of field.closest('.bible-hub').querySelectorAll('.bible-filters button')) item.setAttribute('aria-pressed',String(item.dataset.filter===key));
        },'data-filter':key},icon(({all:'layers',pending:'target',weak:'refresh',acquired:'check',mastered:'star',
          meditate:'edit',favorite:'heart',reread:'book'})[key]),
        h('strong',null,name),h('small',null,'('+all.filter(row => passMatches(row,key)).length+')')))),
      results,action('Ajouter un passage',chooseImport,'plus',true),
      h('div',{class:'bible-tiles'},tile('M’entraîner sur ma liste','puzzle',() => practiceList(passFilter)),
        tile('Tester ma maîtrise · ' + Math.min(count,S.MIN_POOL) + '/' + S.MIN_POOL,'mic',PV.biblePrograms.test),
        tile('Méditer un passage','edit',() => passFilter === 'meditate' ? PV.bibleSearch.open() : showPassages('meditate')),
        tile('Statistiques','chart',() => stats('passages')))];
  }

  function progress() {
    const summary = S.summarizeReading();
    const filtered = summary.chapters.filter(book => (book.book < 40 ? 'AT' : 'NT') === testament);
    const tabs = h('div',{class:'bible-segments'},
      ...[['AT','Ancien Testament (39)'],['NT','Nouveau Testament (27)']].map(([key,label]) =>
        h('button',{type:'button','aria-pressed':String(key===testament),onclick:() => { testament=key; openedBook=null; refresh(); }},label)));
    return [subtitle('Ma progression biblique','Suivi de ma lecture · Livres · Chapitres'),
      card(h('div',{class:'bible-progress-metrics'},ring(summary.done,summary.total),
        h('div',{class:'bible-numbers'},info('Chapitres lus',summary.done + ' / ' + summary.total,'chart'),
          info('Livres lus',summary.books + ' / ' + books.length,'book'),info('Bibles complètes',summary.cycles,'target')))),
      tabs,card(h('div',{class:'bible-list'},filtered.map(book => {
        const active = openedBook===book.book;
        return h('div',{class:'bible-book-wrapper'},h('button',
          {type:'button',class:'bible-book','aria-expanded':String(active),onclick:() => { openedBook=active ? null : book.book; refresh(); }},
          icon('book'),h('strong',null,bookName(book.book)),bar(book.done,book.total,'Progression du livre'),
          h('span',{class:'bible-book-count'},book.done+' / '+book.total),
          h('span',{class:'bible-book-pct'},pct(book.done,book.total)+' %'),
          tag(book.done===book.total?'Terminé':book.done?'En cours':'Non commencé',book.done===book.total?'mastered':book.done?'pending':'neutral'),
          icon('chevron')),
          active ? bookDetail(book) : null);
      }))),
      h('div',{class:'bible-tiles'},tile('Déclarer des lectures','plus',() => declareReading()),
        tile('Statistiques détaillées','chart',() => readingHistory(false)),tile('Historique de lecture','calendar',() => readingHistory()),
        tile('Cycles de lecture','refresh',readingCycles))];
  }

  function bookDetail(book) {
    const done = S.cover(book.book);
    const pending = Array.from({ length:book.total },(_,i) => i+1).find(i => !done.has(i));
    return h('div',{class:'bible-book-detail'},
      h('strong',null,bookName(book.book) + ' · ' + pct(book.done,book.total) + ' %'),
      PV.ui.appendPages(h('div',{class:'bible-chapters'}),Array.from({length:book.total},(_,i)=>i),i=>{
        const n = i+1, isDone=done.has(n);
        return h('button',{type:'button',class:isDone ? 'done' : '',
          'aria-label':'Chapitre ' + n + (isDone ? ' · terminé' : ''),onclick:() => PV.bible.open({ book:book.book,chapter:n })},n);
      }),
      h('div',{class:'bible-actions'},
        pending ? action('Continuer · chap. ' + pending,() => PV.bible.open({book:book.book,chapter:pending}),'play',true) : null,
        action('Déclarer une lecture',() => declareReading(book.book),'edit')),
      pending ? h('p',null,'Il reste ' + (book.total-book.done) + ' chapitre(s) à lire dans ce livre.') : h('p',null,'Tous les chapitres sont terminés.'));
  }

  function progressCard(plan, compact = false) {
    const p = P.progress(plan);
    const urgent = p.delta < 0 && plan.rhythm !== 'free';
    const period = plan.period === 'once' ? '' : ' · ' + p.periodDone + ' sur ' + plan.periodTarget + ' pour la période en cours';
    const advice = p.ended ? 'Engagement terminé à ' + pct(p.done,p.target) + ' %.':
      urgent && p.left && p.remainingDays ? 'Il reste ' + p.left + ' à réaliser, soit environ ' + Math.ceil(p.left/p.remainingDays) + ' par jour.' : '';
    return h('section',{class:'bible-card bible-plan' + (urgent ? ' attention' : '')},
      h('div',{class:'bible-plan-head'},h('h2',null,plan.title),tag(P.RHYTHMS[plan.rhythm],urgent ? 'weak' : 'neutral')),
      h('p',null,fmtDate(plan.start) + ' – ' + fmtDate(plan.end)),
      h('div',{class:'bible-plan-progress'},bar(p.done,p.target,'Avancement de l’engagement'),
        h('span',null,h('strong',null,p.done+' / '+p.target),h('small',null,pct(p.done,p.target)+' %'))),
      h('div',{class:'bible-numbers'},info('Réalisé',p.done + '/' + p.target),info('Reste',p.left),info('Jours restants',p.remainingDays)),
      period ? h('p',null,period.slice(3)) : null,
      advice && !compact ? h('p',{class:'bible-note'},advice) : null,
      h('div',{class:'bible-actions'},!p.ended && !plan.archived && p.left ? action('Continuer',() => PV.biblePrograms.continuePlan(plan),'play',true) : null,
        !compact ? action('Ajuster',() => PV.biblePrograms.edit(plan),'edit') : null,
        action('Détails',() => PV.biblePrograms.detail(plan),'chart')));
  }

  function commitments() {
    const plans = S.data().plans;
    const isActive = plan => { const current=P.progress(plan); return !plan.archived && !current.ended && !!current.left; };
    const active = plans.filter(isActive), finished = plans.filter(plan => !isActive(plan));
    const filtered = goalsFilter === 'active' ? active : goalsFilter === 'finished' ? finished : goalsFilter==='today' ? [] : plans;
    const next = active.slice().sort((a,b) => a.end-b.end)[0];
    const former = PV.store.engagements || [];
    const formerActive = former.filter(item=>item.status==='actif'&&item.end>=PV.util.startOfDay(Date.now()));
    const legacy = goalsFilter==='active'?formerActive : goalsFilter==='finished'?former.filter(item=>!formerActive.includes(item)) : former;
    return [subtitle('Mes engagements','Lecture · Mémorisation · Méditation · Programmes'),
      card(h('div',{class:'bible-numbers'},info('En cours',active.length+formerActive.length,'target'),
        info('Terminés',finished.length+former.length-formerActive.length,'check'),
        info('Prochaine échéance',next ? P.progress(next).remainingDays + ' j' : '—','calendar'))),
      h('div',{class:'bible-segments'},
        ...[['today','Aujourd’hui'],['active','En cours'],['finished','Terminés'],['all','Tous']].map(([key,label]) =>
          h('button',{type:'button','aria-pressed':String(goalsFilter===key),onclick:() => { goalsFilter=key; refresh(); }},label))),
      ...(goalsFilter==='today' ? agenda() : filtered.length||legacy.length
        ? [...filtered.map(plan=>progressCard(plan)),...legacy.map(plan=>{
          const progress=PV.analytics.engagementProgress(plan);
          return card(h('h2',null,plan.title||'Engagement de mémorisation'),bar(progress.mastered,progress.target,'Avancement'),
            h('p',null,progress.mastered+' / '+progress.target+' maîtrisés'),
            action('Voir le suivi',()=>go('/avancer/engagement/'+plan.id),'target'));
        })] : [card(h('p',null,'Aucun engagement dans cette vue.'))]),
      goalsFilter!=='today' ? action('Nouvel engagement',() => PV.biblePrograms.edit(),'plus',true) : null,
      h('div',{class:'bible-tiles'},tile('Saisie intelligente','sparkle',PV.biblePrograms.natural),
        tile('Mes préférences','settings',preferences),tile('Mes rappels','bell',() => {goalsFilter='today';refresh();}),
        tile('Historique','calendar',() => { goalsFilter='finished'; refresh(); }))];
  }

  function agenda() {
    const tasks = S.data().tasks.slice().sort((a,b) => P.dueAt(a)-P.dueAt(b));
    const kinds={reading:'Lecture',meditation:'Méditation',practice:'Entraînement',game:'Jeu'};
    const filter=h('select',{class:'input','aria-label':'Type d’activité',
      onchange:event=>{agendaFilter=event.target.value;refresh();}},
      h('option',{value:'',selected:!agendaFilter},'Toutes les activités'),
      Object.entries(kinds).map(([id,name])=>h('option',{value:id,selected:id===agendaFilter},name)));
    const pending = tasks.filter(task => !task.done&&(!agendaFilter||task.kind===agendaFilter||
      agendaFilter==='game'&&['challenge','journey','test'].includes(task.kind)));
    return [h('h2',null,'Mes plans et rappels'),filter,
      ...(!pending.length ? [card(h('p',null,'Aucune activité programmée.'))] : pending.map(task => {
        const due = P.dueAt(task)<=Date.now();
        return card(h('h2',null,task.title),h('p',null,fmtDate(task.at)+' · '+task.time),
          task.remind && due ? tag('Rappel à traiter','weak') : null,
          h('div',{class:'bible-actions'},action('Ouvrir',() => PV.biblePrograms.openTask(task),'play',true),
            action('Détails',() => PV.biblePrograms.taskDetail(task),'calendar')));
      })),
      action('Programmer une activité',() => PV.biblePrograms.schedule(),'plus',true),
      tasks.some(task => task.done || task.history?.length) ? card(h('h2',null,'Historique'),
        tasks.flatMap(task => (task.history || []).map(event =>
          h('p',null,task.title + ' · terminée le ' + fmtDate(event.completedAt)))).slice(-20)) : null];
  }

  const screens = { home, passages, progress, commitments };
  function render(key = 'home', refreshOnly = false) {
    currentRoute = key;
    const view = document.getElementById('view');
    PV.app.hideHeader();
    const root = h('div',{class:'bible-hub bible-hub-' + key},chrome(key));
    PV.util.clear(view).append(root);
    const q = query();
    if(!refreshOnly&&key==='commitments')goalsFilter=q.vue==='aujourdhui'?'today':'active';
    if (!refreshOnly && key === 'home' && q.b) {
      PV.bible.open({book:q.b,chapter:q.c,verse:q.v,end:q.e});
    }
    if (books.length) { root.append(...screens[key]().filter(Boolean)); return; }
    const status = h('p',{role:'status'},'Ouverture de la Bible…');
    root.append(status);
    PV.library.books().then(list => {
      books=list;
      if (root.isConnected) { status.remove();root.append(...screens[key]().filter(Boolean)); }
    }).catch(error => {
      if (status.isConnected) status.replaceWith(card(h('p',null,error.message),action('Réessayer',() => render(key))));
    });
  }

  function stats(key) {
    if (key === 'commitments') { goalsFilter='finished'; refresh(); return; }
    const rows = Object.values(S.data().passages);
    PV.modal.open({title:'Statistiques de mes passages',body:h('div',{class:'bible-list'},
      ...['pending','weak','acquired','mastered','meditate'].map(k => card(h('strong',null,filterNames[k]),h('p',null,rows.filter(row => passMatches(row,k)).length))),
      card(h('strong',null,'Évaluations enregistrées'),h('p',null,rows.reduce((sum,row) => sum+row.testCount,0))))});
  }

  function readingHistory(showHistory = true) {
    const source = { initial:'Lecture initiale',external:'Lecture extérieure',reader:'Lecture dans l’application' };
    const sorted = S.data().readings.slice().sort((a,b) => (b.at||0)-(a.at||0));
    const byBook = new Map();
    for (const entry of sorted) byBook.set(entry.book,(byBook.get(entry.book)||0)+(entry.repeats||1));
    const summary = S.summarizeReading();
    const rows = showHistory ? sorted.slice(0,100).map(row => h('p',null,bookName(row.book) + ' ' + row.chapter + ' · ' +
      source[row.source] + (row.at ? ' · ' + fmtDate(row.at) : ' · date inconnue') + (row.repeats>1 ? ' · '+row.repeats+' lectures déclarées' : '')))
      : [...byBook].map(([book,total]) => { const state=summary.chapters.find(row=>row.book===book); return h('p',null,
        bookName(book) + ' · ' + state.done + '/' + state.total + ' chapitres couverts · ' + total + ' lectures de chapitres'); });
    PV.modal.open({title:showHistory ? 'Historique de lecture' : 'Statistiques de lecture',body:h('div',{class:'bible-list'},
      rows.length?PV.ui.appendPages(h('div',{class:'bible-list'}),rows,row=>row):h('p',null,'Les lectures validées apparaîtront ici.'))});
  }

  function readingCycles() {
    const summary = S.summarizeReading(), cycle=S.data().cycle;
    const known = new Set(S.data().readings.map(event => event.cycle).filter(value => typeof value === 'number'));
    const body = h('div',{class:'bible-list'},h('strong',null,summary.cycles + ' lecture(s) complète(s) de la Bible'),
      h('p',null,'Cycle actuel · ' + S.cover(undefined,cycle).size + ' / ' + summary.total + ' chapitres'),
      [...known].filter(value=>value!==cycle).map(value => h('p',null,'Cycle '+value+' · '+S.cover(undefined,value).size+' / '+summary.total+' chapitres')));
    const entry = PV.modal.open({title:'Cycles de lecture',body,footer:action('Commencer un nouveau cycle',async () => {
      const yes=await PV.modal.confirm({title:'Nouveau cycle',text:'Les lectures précédentes resteront dans l’historique. Commencer un nouveau cycle ?',confirmLabel:'Commencer'});
      if (!yes) return;
      S.data().cycle++; S.save(); PV.modal.close(entry); refresh();
    },'refresh',true)});
  }

  function declareReading(initialBook) {
    if (!books.length) { PV.library.books().then(list=>{books=list; declareReading(initialBook);}).catch(error=>PV.ui.toast(error.message)); return; }
    const chosen = new Map();
    const book = h('select',{class:'input','aria-label':'Livre'},books.map(item => h('option',{value:item.id},item.name)));
    book.value = initialBook || 40;
    const type = h('select',{class:'input'},h('option',{value:'initial'},'Déjà lu avant l’application'),h('option',{value:'external'},'Lu en dehors de l’application'));
    const date = h('input',{type:'date',class:'input',max:P.localDate()});
    const repeats = h('input',{type:'number',class:'input',value:1,min:1,max:100});
    const grid = h('div',{class:'bible-chapters'});
    const totals = h('p',{role:'status'});
    let allChapters=false;
    const more=action('Voir tous les chapitres',()=>{allChapters=!allChapters;draw();});
    function draw() {
      const id=Number(book.value), max=books.find(item=>item.id===id).chapters;
      const selected=chosen.get(id)||new Set(); chosen.set(id,selected);
      PV.util.clear(grid).append(...Array.from({length:allChapters?max:Math.min(7,max)},(_,i)=>h('button',{type:'button','aria-pressed':String(selected.has(i+1)),
        'aria-label':'Chapitre '+(i+1),onclick:event=>{
          if (selected.has(i+1)) selected.delete(i+1); else selected.add(i+1);
          event.currentTarget.setAttribute('aria-pressed',String(selected.has(i+1))); count();
        }},i+1)));
      more.hidden=max<=7;
      more.textContent=allChapters?'Afficher les 7 premiers':'Voir tous les chapitres';
      more.setAttribute('aria-expanded',String(allChapters));count();
    }
    function count() { totals.textContent=[...chosen.values()].reduce((sum,set)=>sum+set.size,0)+' chapitre(s) sélectionné(s)'; }
    book.onchange=()=>{allChapters=false;draw();};draw();
    const error=h('p',{role:'alert'});
    const recap=h('p',{class:'pv-form-recap'});
    const entry=PV.biblePrograms.twoSteps({title:'Déclarer mes lectures',steps:['Livres et chapitres','Détails de lecture'],
      first:h('section',{class:'bible-form'},h('label',null,'Livre',book),action('Sélectionner le livre entier',()=>{
        const id=Number(book.value);
        chosen.set(id,new Set(Array.from({length:books.find(item=>item.id===id).chapters},(_,i)=>i+1)));draw();
      },'check'),totals,grid,more),
      second:h('section',{class:'bible-form'},recap,h('label',null,'Type de lecture',type),h('label',null,'Date si connue',date),
        h('label',null,'Nombre de lectures',repeats)),
      next:()=>{
        if (![...chosen.values()].some(set=>set.size)) {error.textContent='Choisis au moins un chapitre.';return false;}
        recap.textContent=totals.textContent;return true;
      },error,saveLabel:'Enregistrer',save:()=>{
        const countValue=Number(repeats.value), at=date.value ? P.dateValue(date.value) : null;
        if (!Number.isInteger(countValue)||countValue<1||countValue>100||(date.value&&at===null)||at>Date.now()) {
          error.textContent='Choisis des chapitres, un nombre de lectures et une date valide si tu la connais.'; return;
        }
        for (const [id,selected] of chosen) for (const chapter of selected) S.completeReading(id,chapter,{
          source:type.value,at,repeats:countValue,cycle:type.value==='initial' ? 'initial' : S.data().cycle
        });
        S.save(); PV.modal.close(entry); refresh(); PV.ui.toast('Lectures déclarées enregistrées.');
      }});
  }

  function preferences() {
    const check=h('input',{type:'checkbox',checked:preferred(),onchange:event=>{
      S.data().preferReadBooks=event.target.checked; S.save();
    }});
    PV.modal.open({title:'Mes préférences',body:h('div',{class:'bible-form'},
      h('label',{class:'bible-inline'},check,'Privilégier les passages des livres déjà lus dans l’entraînement libre.'))});
  }

  function practiceList(filter = 'all') {
    const ids=Object.values(S.data().passages).filter(row=>passMatches(row,filter) && row.passageId)
      .map(row=>row.passageId);
    if (!ids.length) { PV.ui.toast('Ajoute un passage à mémoriser pour t’entraîner sur cette liste.'); return; }
    PV.screens.trainingStart(ids,'/bible/passages');
  }

  function passageSheet(value,options) { return PV.passageSheet.open(value,options); }

  function meditation(value) {
    const row=S.add(value,'meditate');
    const previous=row.meditations.at(-1);
    const mode=h('select',{class:'input','aria-label':'Séance de méditation'},
      h('option',{value:'new'},'Nouvelle méditation'),row.meditations.slice().reverse().map(ev=>h('option',{value:ev.id},'Reprendre · '+fmtDate(ev.at))));
    const fields=['Compréhension','Application','Prière'].map(name=>h('textarea',{class:'input',rows:2,maxlength:5000,'aria-label':name}));
    const alert=h('p',{role:'alert'});
    mode.onchange=()=>{
      const session=row.meditations.find(item=>item.id===mode.value);
      ['understanding','application','prayer'].forEach((key,i)=>{ fields[i].value=session?.[key]||''; });
    };
    const entry=PV.modal.open({title:'Méditer · '+row.ref,className:'bible-sheet pv-premium-form',body:h('div',{class:'bible-form'},
      h('details',null,h('summary',null,'Relire le passage'),h('blockquote',{class:'bible-quote'},row.text)),
      previous ? h('details',null,h('summary',null,'Méditations précédentes · '+row.meditations.length),
        h('p',null,'Dernière séance le '+fmtDate(previous.at)),mode) : null,
      h('label',null,'Ce que ce passage m’enseigne',fields[0]),
      h('details',null,h('summary',null,'Une action ou une prière'),h('div',{class:'bible-form'},
        h('label',null,'Une action concrète',fields[1]),h('label',null,'Ma prière',fields[2]))),alert,
      action('Programmer une méditation',()=>PV.biblePrograms.schedule({passage:row,kind:'meditation'}),'calendar')),
      footer:action('Enregistrer ma méditation',()=>{
        const [understanding,application,prayer]=fields.map(field=>field.value.trim());
        if (!understanding && !application && !prayer) { alert.textContent='Écris une réflexion, une action ou une prière.'; return; }
        const previous=row.meditations.find(ev=>ev.id===mode.value);
        if (previous) Object.assign(previous,{understanding,application,prayer,updatedAt:Date.now()});
        else row.meditations.push({id:uid('med'),at:Date.now(),understanding,application,prayer});
        S.save(); PV.modal.close(entry); refresh(); PV.ui.toast('Méditation enregistrée.');
      },'check',true)});
  }

  function chooseImport(destination) {
    const declared=destination==='declared';
    PV.ui.actionSheet(declared?'Déclarer des passages connus':'Ajouter un passage',[
      ['search','Chercher dans la Bible',()=>PV.bibleSearch.open(declared?{multiple:true,destination}:undefined)],
      ['edit','Coller une liste de références',()=>PV.bibleSearch.importRefs(false,declared?destination:undefined)],
      ['image','Importer une photo',()=>PV.bibleSearch.importRefs(true,declared?destination:undefined)]
    ]);
  }

  PV.bibleHub={ enter,render,refresh,showPassages,passageSheet,meditation,declareReading,preferences,chooseImport,
    readerPosition,practiceList,paths,bookName,action,card,bar,tag };
})(window.PV);
