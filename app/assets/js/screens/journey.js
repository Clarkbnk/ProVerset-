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

  function screen(name, content, { back = go(base), close = false, showHeader = true } = {}) {
    PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);
    view.classList.add('bleed');
    const page = h('article', { class:'pv-route-page '+name }, showHeader ? header(back,close) : null, content);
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
      sectionStep(2,'Comment avancer ?','Gagne 1 étoile dès 40 points, 2 dès 70 et 3 dès 90 sur 100. Au premier accès à un niveau, le bonus d’ouverture est de 5 étoiles (2 à 4), 6 (5 à 8) ou 7 (9 à 12).',
        [relief('etoile'),meter(tribe,state.balance)]),
      sectionStep(3,'Comment conserver son niveau ?','Sous 5 points, tu perds 2 étoiles. De 5 à moins de 20, tu en perds 1. De 20 à moins de 40, ton solde reste stable. Si tu passes sous le seuil de ta tribu, tu redescends avec 3 étoiles de pénalité. Ton solde ne descend jamais sous zéro.',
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
    return h('div',{class:'pv-earned-stars',role:'img','aria-label':label(stars)+' sur 3'},
      Array.from({length:3},(_,i)=>relief('etoile',i<stars?'pv-star-lit':'pv-star-off')));
  }

  async function shareResult(score, tribe, result) {
    const title='Mon résultat de Parcours · Pro Versets+';
    const text=`${title}\n${score} / 100 · Tribu de ${tribe.name} · ${label(result.stars)} sur cette partie.\nSolde : ${result.before} → ${result.balance} étoiles.`;
    if (navigator.share) {
      try { await navigator.share({title,text});return; }
      catch(error) { if(error.name==='AbortError')return; }
    }
    try {
      await navigator.clipboard.writeText(text);
      PV.ui.toast('Résumé copié.');
    } catch {
      const input=h('textarea',{class:'input',rows:5,readonly:true,'aria-label':'Résumé à copier',value:text,
        onfocus:event=>event.target.select()});
      PV.modal.open({title:'Partager le résultat',body:input,initialFocus:input});
    }
  }

  function result(session, result, score, coaching) {
    const tribe=TRIBES[result.tribeIndex];
    const {remaining,next}=PV.tribes.progressToNext(result);
    const change=result.balance-result.before;
    const level=`Niveau ${tribe.level} / ${TRIBES.length}`;
    const formatScore = (value) => value.toLocaleString('fr-FR', { maximumFractionDigits:1 });
    const scoreNumber=h('b',null,formatScore(score));
    const balanceNumber=h('b',null,result.balance);
    const changes=[
      ['Étoiles de la partie',result.stars],
      result.bonus ? ['Bonus d’ouverture',result.bonus] : null,
      result.scoreDelta < 0 ? [result.scorePenalty < -result.scoreDelta
        ? 'Pénalité limitée au solde' : 'Pénalité de résultat',-result.scorePenalty] : null,
      result.demotion.penalty ? ['Pénalité de descente',-result.demotion.penalty] : null
    ].filter(Boolean);
    const continueRun=result.demotion.happened?go(base+'/retour'):
      result.promotion.happened?go(base+'/deblocage'):PV.play.leaveMatch;
    const share=h('button',{type:'button',class:'pv-route-secondary pv-report-share','aria-label':'Partager le résultat',
      onclick:()=>shareResult(formatScore(score),tribe,result)},icon('share'));
    const details=session.recordId?action('Voir le rapport détaillé',go('/defi/rapport/'+session.recordId),true,'list'):null;
    const starsUntil=remaining===0?'Atteint':remaining+' ★';
    const progressMarks=h('ol',{class:'pv-report-levels','aria-label':'Les douze tribus'},TRIBES.map(item=>
      h('li',{title:item.name,'aria-current':item.level===tribe.level?'step':null,class:item.level===tribe.level+1?'is-next':null},
        h('span',{class:'sr-only'},item.name))));
    const ribbon=h('div',{class:'pv-report-ribbon'},h('div',{class:'pv-report-ribbon-shape',html:
      '<svg viewBox="0 0 400 92" preserveAspectRatio="none" aria-hidden="true"><path class="pv-report-ribbon-ends" d="M0 34h60v44H12l16-22z M400 34h-60v44h48l-16-22z"/><path class="pv-report-ribbon-front" d="M40 14Q200 0 360 14V66Q200 52 40 66z"/></svg>'}),
      h('h1',null,'Rapport du jeu'));
    const stage=screen('pv-route-result',[
      h('header',{class:'pv-report-hero'},
        h('div',{class:'pv-report-brand'},h('img',{src:'assets/branding/insigne.webp',alt:''}),'Pro Versets+'),
        relief('coupe','pv-report-cup'),ribbon,
        h('span',{class:'pv-report-status'},icon(session.expired?'clock':'check'),session.expired?'Temps écoulé':'Partie terminée !')),
      h('div',{class:'pv-report-tribe'},badge(tribe),h('div',null,
        h('h2',null,'Tribu de '+tribe.name,' ',h('em',null,'– '+tribe.meaning)),h('p',null,level))),
      h('div',{class:'pv-report-grid pv-report-summary'},
        panel('Mon résultat','target',h('div',{class:'pv-report-score',role:'img','aria-label':formatScore(score)+' points sur 100'},
          scoreNumber,h('small',null,' / 100')),starRow(result.stars),h('p',{class:'pv-report-note'},
          ['Un nouveau départ.','Bon début, continue !','Belle progression !','Excellent résultat !'][result.stars])),
        panel('Variation du solde','chart',
          h('div',{class:'pv-report-balance',role:'img','aria-label':`${result.before} à ${result.balance} étoiles`},
            h('span',null,result.before),icon('arrowRight'),balanceNumber),
          h('strong',{class:'pv-report-delta '+(change>0?'is-positive':change<0?'is-negative':'')},signed(change)),
          h('dl',{class:'pv-report-changes'},changes.map(([text,value])=>h('div',null,h('dt',null,text),h('dd',null,signed(value))))))),
      panel('Bilan de la partie','list',h('div',{class:'pv-route-stats'},
        stat('target','Points',formatScore(score)+' %'),stat('star','Étoiles',result.stars?'+'+result.stars:result.scorePenalty?'−'+result.scorePenalty:'0'),
        stat('route',next?next.name+' dans':'Objectif final',starsUntil))),
      h('div',{class:'pv-report-grid'},
        panel('Mon évolution','chart',h('div',{class:'pv-report-progress'},h('span',{class:'pv-route-chip'},level),
          meter(tribe,result.balance,result.before),h('small',null,Math.min(result.balance,tribe.end)+' / '+tribe.end),progressMarks)),
        panel('Objectif','bulb',h('p',{class:'pv-report-goal'},result.demotion.happened
          ? ['Encore ',h('b',null,label(remaining)),' pour retrouver ',h('b',null,TRIBES[result.fromTribe].name),'.']
          : next ? destination(tribe,result.balance) : remaining
            ? ['Encore ',h('b',null,label(remaining)),' pour terminer le Parcours.'] : 'Les douze tribus sont parcourues.'),
          h('p',{class:'pv-report-tip'},remaining?'Chaque partie te rapproche de ton objectif.':'Continue à entretenir tes connaissances.'))),
      coaching,
      h('div',{class:'pv-report-actions'},action('Continuer mon parcours',continueRun),
        h('div',{class:'pv-report-action-row'},action('Rejouer',replay,true,'refresh'),share),details)
    ],{showHeader:false});
    if (session.resultRevealShown || !PV.experience.animated()) return;
    session.resultRevealShown = true;
    stage.classList.add('pv-reveal');
    PV.experience.countTo(scoreNumber,0,score*10,420,value=>formatScore(value/10));
    PV.experience.countTo(balanceNumber,result.before,result.balance,620);
    if (PV.store.state.prefs.gameParticles!==false && change>0) {
      const sparks=h('div',{class:'pv-report-sparks','aria-hidden':'true'},Array.from({length:6},(_,i)=>
        h('i',{style:{'--left':(31+i*7)+'%','--drift':(i-2.5)*10+'px','--delay':i*55+'ms'}})));
      stage.querySelector('.pv-report-hero').prepend(sparks);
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
        body:h('p',null,'Le résultat de la partie a retiré '+label(result.scorePenalty)+'. Le solde est passé sous le seuil de '+upper.name+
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
