/* Les fenêtres du Parcours utilisent le solde du jeu Mots et référence. */
(function (PV) {
  'use strict';
  const { h, icon, clamp, fmtDate, startOfDay, addDays } = PV.util;
  const { TRIBES } = PV.tribes;
  const base = '/parcours';
  const go = path => () => PV.router.go(path);
  const play = () => PV.gameSetup.startParcours();
  const replay = play;
  const training = go('/avancer/entrainement');
  const track = 'motsref';
  const current = state => TRIBES[PV.tribes.tribeForBalance(state.balance)];
  const label = (n) => n + ' étoile' + (n === 1 ? '' : 's');
  const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + label(Math.abs(n));
  const netStars = (entry) => (entry.stars || 0) + (entry.bonus || 0) - (entry.penalty || 0);
  const relief = (asset, cls) => h('img', { class: cls || 'pv-relief-art',
    src: 'assets/img/relief/' + asset + (asset==='coupe'?'.webp':'.svg'), alt: '' });
  const badge = (tribe, cls) => relief('tribu-' + tribe.emblem, 'pv-tribe-badge ' + (cls || ''));
  let filter = 30;

  function action(text, run, secondary = false, glyph = 'play', disabled = false) {
    return h('button', { type: 'button', class: secondary ? 'pv-route-secondary' : 'pv-route-primary', onclick: run, disabled },
      icon(glyph), text);
  }

  function header(back, close = false) {
    const alert = PV.store.dueReviews().length > 0;
    return h('header', { class: 'pv-route-head' },
      h('button', { type:'button', class:'pv-route-orb', 'aria-label': close ? 'Fermer' : 'Retour', onclick: back },
        icon(close ? 'close' : 'chevron', close ? '' : 'flip')),
      h('img', { class:'pv-compact-logo', src:'assets/branding/logo.webp', alt:'Pro Versets+' }),
      h('button', { type:'button', class:'pv-route-orb', 'aria-label':'Notifications', onclick: () => PV.screens.transverse.notifications() },
        icon('bell'), alert ? h('i', {class:'pv-route-alert'}) : null),
      h('button', { type:'button', class:'pv-route-orb', 'aria-label':'Profil', onclick: () => PV.screens.transverse.profil() }, icon('user')));
  }

  function title(text, subtitle) {
    return h('div', { class:'pv-route-title' },
      h('div', null, PV.ui.laurel('left'), h('h1',null,text), PV.ui.laurel('right')),
      subtitle ? h('p',null,subtitle) : null);
  }

  function screen(name, content, { back = go(base), close = false } = {}) {
    PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);
    view.classList.add('bleed');
    const page = h('article', { class:'pv-route-page '+name }, header(back,close), content);
    view.appendChild(page);
    return page;
  }

  function panel(caption, glyph, ...contents) {
    return h('section', {class:'pv-route-panel'}, caption ? h('h2',null,icon(glyph),caption):null,contents);
  }

  function stat(glyph, text, value) {
    return h('div', {class:'pv-route-stat'}, icon(glyph), h('span',null,text), h('strong',null,value));
  }

  function meter(tribe, balance, before = balance) {
    const span = Math.max(1,tribe.end - tribe.entry);
    const pct = stars => clamp((stars - tribe.entry) * 100 / span, 0, 100);
    return h('div', {class:'pv-route-meter', role:'progressbar', 'aria-label':'Étoiles vers la fin du palier',
      'aria-valuemin':tribe.entry, 'aria-valuemax':tribe.end, 'aria-valuenow':clamp(balance,tribe.entry,tribe.end)},
      h('span', {style:{'--pv-from':pct(before)+'%','--pv-to':pct(balance)+'%'}}),
      h('b',null,balance+' / '+tribe.end));
  }

  function destination(tribe, balance) {
    const next = TRIBES[tribe.level];
    return next ? ['Encore ',h('b',null,label(Math.max(0,tribe.end-balance))),' pour atteindre ',h('b',null,next.name),'.']
      : ['Dernier palier · objectif ',h('b',null,label(tribe.end))];
  }

  function info(ctx) {
    const tribe=TRIBES[Number(ctx.params.n)-1];
    if(!tribe) { PV.router.go(base,{replace:true});return; }
    const state=PV.store.tribesState(track);
    const occupied=current(state);
    const locked=tribe.level>occupied.level;
    const best=Math.max(0,...state.history
      .filter(entry=>PV.tribes.tribeForBalance(entry.balance-netStars(entry))===tribe.level-1)
      .map(entry=>entry.stars||0));
    const previous=state.history.find(entry=>entry.promotion===tribe.name);
    screen('pv-tribe-info',[
      title('Fiche de la tribu'),
      panel(null,null,
        h('div',{class:'pv-tribe-banner'},badge(tribe,locked?'pv-locked':''),
          h('div',null,h('strong',{class:'pv-route-ribbon'},'Tribu de '+tribe.name),h('span',{class:'pv-route-chip'},'Niveau '+tribe.level+' / 12'))),
        h('div',{class:'pv-route-split'},stat('chart','Signification',tribe.meaning),stat('target','Encouragement',tribe.message)),
        h('div',{class:'pv-route-paper pv-tribe-story'},h('strong',null,'Ce que représente le niveau'),
          h('p',null,tribe.level===1?'Les premières étoiles ouvrent la route des douze tribus.':tribe.message))),
      panel('Ma progression','chart',meter(tribe,Math.min(state.balance,tribe.end)),
        h('p',null,locked?['Encore ',h('b',null,label(tribe.entry-state.balance)),' pour débloquer ',tribe.name,'.']:
          tribe.level<occupied.level?'Ce palier est franchi.':destination(tribe,state.balance))),
      panel('Mes récompenses à ce niveau','gift',h('div',{class:'pv-route-paper pv-route-stats'},
        stat('star','Meilleur résultat',best+' / 3 étoiles'),stat('gift','Bonus de passage',previous?.bonus ? '+'+previous.bonus : 'Aucun'),
        stat('shield','Emblème',locked?'Verrouillé':'Acquis'))),
      action(locked?'Niveau verrouillé':tribe.level===occupied.level?'Jouer maintenant':'Jouer dans '+occupied.name,play,false,'play',locked),
      action('Découvrir les versets de cette tribu',()=>PV.parcoursModals.discover(tribe.level-1),true,'book')
    ]);
  }

  function sectionStep(number, heading, text, visual) {
    return h('section',{class:'pv-route-panel pv-guide-step'},
      h('h2',null,h('b',null,number),heading),
      h('div',{class:'pv-route-paper'},h('p',null,text),h('div',{class:'pv-guide-visual'},visual)));
  }

  function guide() {
    const state=PV.store.tribesState(track), tribe=current(state);
    screen('pv-route-guide',[
      title('Comprendre mon parcours','Découvre la route des 12 tribus et comment progresser.'),
      sectionStep(1,'Les 12 tribus','De Ruben à Juda, avance sur la route en franchissant les seuils d’étoiles.',
        [badge(TRIBES[0]),icon('chevron'),badge(TRIBES[2]),icon('chevron'),badge(TRIBES[11])]),
      sectionStep(2,'Comment avancer ?','Gagne 1 étoile dès 20 points, 2 dès 60 et 3 dès 90 sur 100. Au premier accès à un niveau, le bonus d’ouverture est de 5 étoiles (2 à 4), 6 (5 à 8) ou 7 (9 à 12).',
        [relief('etoile'),meter(tribe,state.balance)]),
      sectionStep(3,'Comment conserver son niveau ?','Un score de zéro coûte 3 étoiles. Si ton solde passe sous le seuil de ta tribu, tu redescends et perds 3 étoiles de plus. Le solde reste au minimum à zéro.',
        [badge(tribe),icon('chevron'),badge(TRIBES[11])]),
      action('Commencer mon parcours',go(base)),
      action('Voir l’aperçu du retour de niveau',go(base+'/retour'),true,'info')
    ],{close:true});
  }

  function historySeries(state, days) {
    const start=startOfDay(addDays(Date.now(),1-days)), end=Date.now();
    const history=state.history.slice().sort((a,b)=>a.at-b.at);
    const entries=history.filter(entry=>entry.at>=start && entry.at<=end);
    const first=entries[0];
    let balance=history.filter(entry=>entry.at<start).at(-1)?.balance ??
      (first ? Math.max(0,first.balance-netStars(first)) : state.balance);
    const points=Array.from({length:days},(_,index)=>{
      const at=addDays(start,index);
      const latest=entries.filter(entry=>entry.at<addDays(at,1)).at(-1);
      if(latest) balance=latest.balance;
      return {at,value:balance};
    });
    return {points,entries};
  }

  function evolution() {
    const state=PV.store.tribesState(track), tribe=current(state);
    const {points,entries}=historySeries(state,filter);
    const monthStart = new Date();
    monthStart.setDate(1); monthStart.setHours(0,0,0,0);
    const month=state.history.filter(entry=>entry.at>=monthStart.getTime() && entry.at<=Date.now())
      .reduce((sum,entry)=>sum+netStars(entry),0);
    const gains=entries.reduce((sum,entry)=>sum+netStars(entry),0);
    const datedGames=new Set(entries.map(entry=>startOfDay(entry.at))).size;
    const days=gains > 0 && datedGames>=3 ? Math.ceil(Math.max(0,tribe.end-state.balance)*filter/gains):null;
    const chooser=h('select',{class:'pv-route-period','aria-label':'Période',onchange(event){filter=Number(event.target.value);evolution();document.querySelector('.pv-route-period')?.focus();}},
      [7,30,90].map(n=>h('option',{value:n,selected:n===filter},n+' derniers jours')));
    const chart=PV.ui.chart(points,{height:157,onPoint(point){
      PV.modal.open({title:fmtDate(point.at),body:h('p',null,label(point.value)+' cumulées')});
    }});
    chart.setAttribute('aria-label','Historique du solde : '+label(state.balance)+' aujourd’hui');
    screen('pv-route-evolution',[
      title('Mon Évolution','Suis tes progrès dans la route des 12 tribus.'),
      h('div',{class:'pv-route-stats pv-route-kpis'},stat('chart','Niveau actuel',tribe.level+' / 12'),
        stat('star','Étoiles actuelles',String(state.balance)),stat('calendar','Solde ce mois',month > 0 ? '+'+month : String(month))),
      panel(null,null,h('div',{class:'pv-chart-head'},h('h2',null,'Évolution de mes étoiles'),chooser),entries.length?chart:null,
        entries.length?null:h('p',null,'Aucune partie enregistrée sur cette période.')),
      panel('Prochaine tribu','target',h('p',null,destination(tribe,state.balance)),
        tribe.level===12?null:h('p',null,days===null?'L’estimation demande trois jours de jeu et un solde en hausse sur cette période.':
          ['Au rythme mesuré sur '+filter+' jours : environ ',h('b',null,days+' jours'),'.'])),
      action('Voir le détail de ma progression',go('/progression'),false,'chart'),
      h('div',{class:'pv-route-split'},action('Mes performances',()=>PV.parcoursModals.activityOverview(),true,'trophy'),
        action('Mes récompenses',go(base+'/collection'),true,'gift'))
    ]);
  }

  function collection() {
    const state=PV.store.tribesState(track), tribe=current(state);
    const unlocked=state.history.find(entry=>entry.promotion===tribe.name);
    screen('pv-route-collection',[
      h('div',{class:'pv-route-prize'},relief('coffre'),h('h1',{class:'pv-route-ribbon'},'Mon Parcours'),
        h('p',null,'Ma collection des 12 tribus d’Israël')),
      panel(null,null,h('div',{class:'pv-tribe-grid'},TRIBES.map(t=>{
        const status=t.level===tribe.level?'Niveau actuel':t.level<tribe.level?'Débloquée':'Verrouillée';
        return h('button',{type:'button',class:t.level===tribe.level?'is-current':'',onclick:go(base+'/tribu/'+t.level)},
          h('span',{class:'pv-route-chip'},'Niv. '+t.level),badge(t,t.level>tribe.level?'pv-locked':''),
          h('strong',null,t.name),h('small',null,status));
      }))),
      panel('Tribu de '+tribe.name,'shield',h('div',{class:'pv-route-split'},badge(tribe),
        h('div',null,h('strong',null,'Niveau '+tribe.level+' / 12'),
          h('p',null,unlocked?'Débloquée le '+fmtDate(unlocked.at):tribe.level===1?'Tribu de départ':'Date de déblocage indisponible'),
          h('p',null,unlocked?.bonus?'Récompense : +'+label(unlocked.bonus):'Emblème acquis')))),
      action('Voir mon parcours',go(base),false,'gift')
    ]);
  }

  function starRow(stars) {
    return h('div',{class:'pv-earned-stars','aria-label':label(stars)+' gagnées'},
      Array.from({length:3},(_,i)=>relief('etoile',i<stars?'pv-star-lit':'pv-star-off')));
  }

  function result(session, result, score) {
    const tribe=TRIBES[result.tribeIndex], before=result.before;
    const change = netStars(result);
    const total = stat('chart','Variation du solde',signed(change));
    const formatScore = (value) => value.toLocaleString('fr-FR', { maximumFractionDigits:1 });
    const scoreNumber = h('b', { 'aria-hidden':'true' }, formatScore(score));
    const stage=screen('pv-route-result',[
      h('div',{class:'pv-route-prize'},relief('coupe'),h('h1',{class:'pv-route-ribbon'},session.expired?'TEMPS ÉCOULÉ':'PARTIE TERMINÉE !'),
        h('span',null,'Votre résultat'),h('strong',{class:'pv-route-score', role:'img', 'aria-label':formatScore(score)+' sur 100 points'},scoreNumber,' / 100 points')),
      starRow(result.stars),
      panel(null,null,h('div',{class:'pv-route-receipt'},
        stat('target','Étoiles de la partie',signed(result.stars)),
        result.bonus ? stat('gift','Bonus d’ouverture',signed(result.bonus)) : null,
        score === 0 ? stat('target','Pénalité pour score nul',signed(-result.scorePenalty)) : null,
        result.demotion.happened ? stat('arrowDown','Pénalité de descente',signed(-result.demotion.penalty)) : null,
        total)),
      panel('Mon évolution','chart',h('div',{class:'pv-route-split pv-result-progress'},badge(tribe),
        h('div',null,h('h3',null,'Tribu de '+tribe.name),h('span',{class:'pv-route-chip'},'Niveau '+tribe.level+' / 12'),
          meter(tribe,result.balance,before),h('p',null,result.demotion.happened
            ? 'Encore '+label(TRIBES[result.fromTribe].entry-result.balance)+' pour retrouver '+TRIBES[result.fromTribe].name+'.'
            : destination(tribe,result.balance))))),
      result.demotion.happened ? action('Comprendre mon retour de niveau',go(base+'/retour'))
        : action(result.promotion.happened?'Voir ma tribu':'Continuer mon parcours',
          result.promotion.happened?go(base+'/deblocage'):PV.play.leaveMatch),
      action('Rejouer',replay,true,'refresh'),
      session.recordId ? action('Voir le rapport',go('/defi/rapport/'+session.recordId),true,'list') : null
    ],{back:PV.play.leaveMatch});
    if (session.resultRevealShown || !PV.experience.animated()) return;
    session.resultRevealShown = true;
    stage.classList.add('pv-reveal');
    PV.experience.countTo(scoreNumber, 0, score * 10, 420, (value) => formatScore(value / 10));
    if (change > 0) {
      const value = total.querySelector('strong');
      const star = relief('etoile','reward-flight');
      star.setAttribute('aria-hidden','true');
      total.append(star);
      value.setAttribute('aria-label',signed(change));
      value.textContent = label(0);
      const flight = star.animate([{transform:'translate(-45px,-24px) rotateY(-25deg) scale(.5)',opacity:0},
        {transform:'translate(-19px,-31px) rotateY(38deg) scale(1.2)',opacity:1,offset:.45},
        {transform:'translate(0,0) rotateY(0) scale(.48)',opacity:0}], {duration:500, delay:420, fill:'backwards', easing:'ease-out'});
      const finish = () => { star.remove(); value.textContent = signed(change); };
      flight.finished.then(finish, finish);
    }
  }

  function unlock() {
    const session=PV.play.session, result=session?.parcoursResult;
    if(!result?.promotion?.happened){PV.router.go(base,{replace:true});return;}
    const tribe=TRIBES[result.tribeIndex];
    const once=!session.journeyRevealPlayed;
    session.journeyRevealPlayed=true;
    const stage=screen('pv-route-unlock',[
      h('div',{class:'pv-route-prize'},relief('coffre'),h('h1',{class:'pv-route-ribbon'},result.bonus?'NOUVELLE TRIBU !':'TRIBU RETROUVÉE !'),
        h('div',{class:'pv-unlock-model'},badge(tribe),
          once && !PV.ui.motionReduced()?h('iframe',{src:'assets/studio/embleme.html?tribu='+encodeURIComponent(tribe.emblem),
            title:'Emblème en mouvement',tabindex:'-1','aria-hidden':'true'}):null),
        h('strong',{class:'pv-route-ribbon pv-ribbon-small'},'Tribu de '+tribe.name),
        h('span',{class:'pv-route-chip'},'Niveau '+tribe.level+' / 12'),h('strong',{class:'pv-route-unlocked'},icon('check'),result.bonus?'DÉBLOQUÉ !':'DE RETOUR !')),
      panel('Récompense de passage','gift',h('div',{class:'pv-route-paper pv-route-split'},
        result.bonus ? stat('star','Bonus d’ouverture',signed(result.bonus)) : stat('star','Étoiles de la partie',signed(result.stars)),
        stat('shield','Emblème',tribe.name+(result.bonus?' débloqué':' retrouvé')))),
      h('p',{class:'pv-route-encouragement'},tribe.message),
      action('Commencer ce niveau',play),
      action('Voir mon parcours',PV.play.leaveMatch,true,'route')
    ],{back:PV.play.leaveMatch});
    if(once && PV.experience.animated()){
      stage.classList.add('pv-reveal');
      PV.ui.gameSound('unlock');
      if (PV.store.state.prefs.gameParticles !== false) PV.ui.celebrate();
    }
    if (once) PV.experience.cue('TRIBE_UNLOCKED', { target:stage, name:tribe.name });
  }

  function descent() {
    const active=PV.play.session?.parcoursResult;
    const actual=active?.demotion.happened;
    const result=actual ? active : PV.tribes.applyGame({balance:TRIBES[3].entry,maxTribe:3},{score100:0});
    const lower=TRIBES[result.tribeIndex], upper=TRIBES[result.fromTribe];
    screen('pv-route-descent',[
      actual ? null : h('span',{class:'pv-route-chip'},'Aperçu · simulation'),
      h('h1',{class:'pv-route-ribbon'},'VOTRE PARCOURS CONTINUE'),
      title('Retour à la tribu de '+lower.name),
      h('div',{class:'pv-descent-art'},h('div',null,badge(upper,'pv-locked'),upper.name),
        icon('arrowDown'),h('div',null,badge(lower),lower.name)),
      h('div',{class:'pv-route-stats pv-route-kpis'},stat('chart','Nouveau niveau',lower.level+' / 12'),
        stat('star','Étoiles actuelles',String(result.balance)),stat('target','Pour remonter',label(upper.entry-result.balance))),
      h('p',{class:'pv-route-paper pv-route-encouragement'},'Chaque entraînement te rapproche de ton prochain objectif. Continue à progresser !'),
      action(actual?'Continuer mon parcours':'Reprendre l’entraînement',actual?PV.play.leaveMatch:training),
      action('Comprendre ma descente',()=>PV.modal.open({title:'Comprendre la descente',
        body:h('p',null,'Le score de zéro a coûté '+label(result.scorePenalty)+'. Le solde est passé sous le seuil de '+upper.name+
          ', ce qui a retiré '+label(result.demotion.penalty)+' de plus.')}),
        true,'info')
    ],{back:actual?go('/defi/classement'):go(base+'/guide')});
  }

  function context(session) {
    if(session?.hub!=='parcours'||!Number.isInteger(session.tribe)) return null;
    const tribe=TRIBES[session.tribe], next=TRIBES[session.tribe+1];
    const balance=PV.store.tribesState(session.track).balance;
    return h('div',{class:'pv-in-game-route'},icon('route'),h('strong',null,tribe.name+(next?' → '+next.name:'')),
      session.parcours && next?h('span',null,label(Math.max(0,tribe.end-balance))+' à gagner'):null);
  }

  PV.journey = { info, guide, evolution, collection, result, unlock, descent, context };
})(window.PV = window.PV || {});
