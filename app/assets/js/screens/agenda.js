/* Calendrier, engagements et bilan partagent la date et le type d’activité. */
(function (PV) {
  'use strict';
  const {h,icon,addDays,fmtDate,query}=PV.util;
  const A=PV.agenda,P=PV.studyPlans,B=PV.biblePrograms;
  const kinds={all:'Toutes les activités',...P.KINDS};
  const glyph={all:'layers',memorize:'target',reading:'book',practice:'playCircle',meditation:'heart',
    review:'refresh',test:'mic',challenge:'trophy',journey:'route'};
  const status={done:'Réalisée',late:'Rattrapée',missed:'Manquée',pending:'Prévue',partial:'En partie'};
  const origins={all:'Toutes les origines',personal:'Mes choix',coach:'Coach accepté'};
  const tabs=['Calendrier','Engagements','Bilan'];
  let day,tab,kind,origin,week,root;
  const text=value=>document.createTextNode(value||'');
  const box=(cls,...args)=>h('div',{class:cls},...args);
  const span=(cls,...args)=>h('span',{class:cls},...args);
  const btn=(cls,fn,...args)=>h('button',{type:'button',class:cls,onclick:fn},...args);
  function pressed(button,active) {button.setAttribute('aria-pressed',String(active));return button;}
  function labelled(button,label) {button.setAttribute('aria-label',label);return button;}
  const info=(title,sub)=>span('grow',span('name',text(title)),sub?span('sub',text(sub)):null);
  const badge=(k,ok)=>span('ico'+(ok?' icodone':''),icon(glyph[k]||k));
  const line=(...args)=>box('line',...args);
  const head=(title,sub)=>box('line sectionhead',h('h3',null,title),h('small',null,sub));
  const rows=(list,render)=>PV.ui.appendPages(box('agpanel rows'),list,render);
  const more=()=>icon('chevron');
  const pct=value=>Math.round(value*100)+' %';
  const bar=value=>span('ag-track',h('i',{class:value===1?'met':'',style:{width:value*100+'%'}}));
  const detail=value=>h('p',{class:'detail'},text(value));
  const empty=value=>box('agpanel empty',value);
  const done=r=>r.status==='done'||r.status==='late';
  const count=items=>items.filter(done).length;
  const matches=r=>(kind==='all'||r.kind===kind) && (origin==='all'||r.source===origin);
  const views=['calendrier','engagements','bilan'];
  function params(view=views[tab]) {
    const from=query().from;
    const args=new URLSearchParams({vue:view,date:P.localDate(day),type:kind});
    if(['focus','progression','avancer'].includes(from)) args.set('from',from);
    if(origin!=='all') args.set('origine',origin);
    if(!week) args.set('periode','mois');
    return args;
  }
  const fmt=(ts,opts)=>new Date(ts).toLocaleDateString('fr-FR',opts);
  const short=ts=>fmt(ts,{day:'numeric',month:'short'});
  const monthName=ts=>fmt(ts,{month:'long',year:'numeric'});
  const monthStart=(ts,offset=0)=>new Date(new Date(ts).getFullYear(),new Date(ts).getMonth()+offset,1).getTime();
  const monday=ts=>addDays(ts,-((new Date(ts).getDay()+6)%7));
  const range=(from,to)=>[...A.sessions(from,to),...A.objectives(from,to)].filter(matches).sort((a,b)=>a.day-b.day);
  function modal(title,...nodes) {
    return PV.modal.open({title,body:box('ag-inner pvstack',...nodes),className:'bible-sheet',focus:false});
  }
  function summary(rate,title,sub,fn) {
    return btn('pvsummary',fn,h('span',{class:'ag-ring',style:{'--amount':rate*100+'%'}},h('b',null,pct(rate))),
      span('grow',span('big',title),span('sub',sub)),more());
  }
  function select(title,values,current,apply) {
    const entry=modal(title,box('options',Object.entries(values).map(([id,label])=>pressed(
      btn('',()=>{PV.modal.close(entry);apply(id);refresh();},glyph[id]?icon(glyph[id]):null,label),current===id))));
  }
  function chooseDate() {
    let first=monthStart(day);
    const body=box('pvstack');
    const entry=modal('Choisir une date',body);
    function go(ts) {day=ts;PV.modal.close(entry);refresh();}
    function paint() {
      const to=monthStart(first,1);
      const dates=new Set(range(first,to).map(r=>r.day));
      const grid=box('months',...['Lu','Ma','Me','Je','Ve','Sa','Di'].map(label=>span('',label)));
      for(let d=monday(first);d<first;d=addDays(d,1))grid.append(span(''));
      for(let d=first;d<to;d=addDays(d,1))grid.append(dayButton(d,dates.has(d),go));
      const arrow=n=>labelled(btn(n<0?'reverse':'',()=>{first=monthStart(first,n);paint();},more()),n<0?'Mois précédent':'Mois suivant');
      body.replaceChildren(box('line monthnav',arrow(-1),h('strong',null,monthName(first)),arrow(1)),
        grid,btn('alt',()=>go(A.today()),'Aujourd’hui'));
    }
    paint();
  }
  function dayButton(d,busy,select,strip=false) {
    return labelled(pressed(btn((d===day?'chosen ':'')+(busy?'':'free'),()=>select(d),
      strip?h('small',null,fmt(d,{weekday:'short'}).slice(0,3)):null,new Date(d).getDate()),day===d),
      fmtDate(d)+(busy?', activité prévue':''));
  }
  function item(r,history=false,next=false) {
    const label=r.goal?'Échéance · '+r.done+' / '+r.target:history?status[r.status]+' · '+r.time:kinds[r.kind];
    const name=r.task?.passage?.ref && r.title===kinds[r.kind]+' · '+r.task.passage.ref?r.task.passage.ref:r.title;
    return btn(next?'nextline':'',()=>show(r),
      span('time',history?fmt(r.day,{day:'2-digit',month:'2-digit'}):r.goal?icon('target'):r.time.replace(':','h')),
      badge(r.kind,done(r)),info(name,label+(r.source==='coach'?' · Coach accepté':'')+
        (!history && ['missed','late','partial'].includes(r.status)?' · '+status[r.status]:'')+
        (history && r.goal && r.value!=null?' · '+pct(r.value):'')),
      span(done(r)?'green':r.status==='missed'?'warm':'mut',icon(done(r)?'check':'chevron')));
  }
  function plan(options={}) {
    B.schedule({kind:kind==='all'?'reading':kind,at:Math.max(day,A.today()),...options,
      onSaved:task=>{day=PV.util.startOfDay(task.at);if(kind!=='all')kind=task.kind;
        if(origin!==(task.source||'personal'))origin='all';tab=0;}});
  }
  const add=()=>btn('cta wide',()=>plan(),icon('plus'),'Planifier une activité');
  function calendar(main) {
    const start=monday(day), list=range(start,addDays(start,7));
    main.append(box('days',Array.from({length:7},(_,i)=>{
      const date=addDays(start,i);
      return dayButton(date,list.some(r=>r.day===date),d=>{day=d;refresh();},true);
    })));
    const items=list.filter(r=>r.day===day),n=count(items),next=items.find(r=>r.status==='pending');
    const title=day===A.today()?'Aujourd’hui':short(day);
    if(items.length) {
      main.append(summary(n/items.length,n+' / '+items.length+' '+(n===1?'activité réalisée':'activités réalisées'),
        title+' · '+(next?(next.goal?'Échéance à suivre':'Prochaine à '+next.time.replace(':','h')):n===items.length?'Tout est fait':'Journée passée'),
        ()=>modal(fmtDate(day),detail('Ce cercle indique les activités réalisées et les objectifs atteints parmi ceux prévus ce jour. Le bilan tient aussi compte des retards.'),
          btn('cta',()=>{PV.modal.closeAll();tab=2;refresh();},'Voir mon bilan'))),
        rows(items,r=>item(r,false,r===next)));
    } else main.append(empty(title+' · Aucune activité prévue.'));
    const tips=A.suggestions(day).filter(r=>kind==='all'||r.kind===kind).slice(0,2);
    if(tips.length) main.append(btn('sugg',()=>{
      const entry=modal('Suggestions du coach',detail('Ces propositions sont facultatives. Seules celles que tu programmes entrent dans ton bilan.'),
        rows(tips,t=>btn('',()=>{PV.modal.close(entry);plan({...t,source:'coach'});},badge(t.kind),info(t.title,'Planifier'),icon('plus'))));
    },badge('sparkle'),info('Suggestions du coach','Facultatives · hors bilan'),span('ag-chip',tips.length),more()));
    main.append(add());
  }

  function show(r) {
    if(r.goal) {
      if(r.legacy) {PV.modal.closeAll();PV.router.go('/avancer/engagement/'+r.goal.id);}
      else B.detail(r.goal);
      return;
    }
    const t=r.task;
    const entry=modal(kinds[r.kind],
      line(span('ag-chip',icon(glyph[r.kind]),origins[r.source]),span(done(r)?'green':'gold',status[r.status])),
      h('strong',{class:'big'},text(r.title)),detail(fmtDate(r.day)+' · '+r.time),
      t.passage?btn('alt',()=>PV.bibleHub.passageSheet(t.passage),icon('book'),t.passage.ref,more()):null,
      r.event?detail((r.event.proof?'Activité enregistrée':'Validation manuelle')+' le '+fmtDate(r.event.completedAt)+' · '+pct(r.value)):null,
      !r.event?btn('cta',()=>{PV.modal.close(entry);B.openTask(t,r.day);},icon('play'),'Ouvrir l’activité'):null,
      !r.event&&r.day<=A.today()?btn('alt',()=>{
        P.finishTask(t,Date.now(),r.day);PV.modal.closeAll();PV.bibleHub.refresh();
      },icon('check'),'Marquer comme réalisé'):null,
      r.status==='pending'?btn('alt',()=>{
        PV.modal.close(entry);
        B.schedule({move:r,at:r.day,kind:r.kind,title:r.title,passage:t.passage,planId:t.planId,source:r.source,
          onSaved:saved=>{day=PV.util.startOfDay(saved.at);PV.modal.closeAll();}});
      },icon('calendar'),'Déplacer la séance'):null,
      !r.event?btn('alt',()=>reminder(t),icon('bell'),'Rappel et calendrier'):null,
      btn('alt',()=>{
        PV.modal.closeAll();
        if(!root?.isConnected) {PV.router.go('/bible/agenda?vue=engagements');return;}
        day=r.day;tab=1;kind=r.kind;refresh();
      },'Voir mes engagements',more()));
  }
  function taskDetail(task) {
    const from=PV.util.startOfDay(task.at);
    const r=A.sessions(from,addDays(from,1)).find(r=>r.task===task);
    if(r) show(r);
  }
  function reminder(task) {
    function change(values) {
      P.put('tasks',{...task,...values});PV.modal.close(entry);PV.bibleHub.refresh();
    }
    const entry=modal('Rappel et calendrier',detail((task.cadence==='once'?'Séance du ':'Série à partir du ')+fmtDate(task.at)+'.'),
      btn('alt',()=>change({remind:!task.remind}),icon('bell'),task.remind?'Désactiver le rappel':'Activer le rappel'),
      task.remind?btn('alt',()=>change({snoozeTo:Math.max(P.dueAt(task),Date.now())+3600000}),'Reporter le prochain rappel d’une heure'):null,
      btn('alt',()=>{
        const url=URL.createObjectURL(P.calendar(task)), link=h('a',{href:url,download:'proversets-rappel.ics'});
        document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      },icon('calendar'),'Ajouter au calendrier'));
  }

  function adjust(k,list) {
    const left=list.filter(r=>r.status==='pending');
    let n=left.length;
    const body=box('pvstack');
    const entry=modal('Ajuster mon engagement',body);
    function paint() {
      const removed=left.slice(n);
      const less=labelled(btn('alt',()=>{n--;paint();},'−'),'Diminuer');
      const plus=labelled(btn('alt',()=>{n++;paint();},icon('plus')),'Augmenter');
      less.disabled=!n;plus.disabled=!removed.length;
      const confirm=btn('cta',()=>{
        const success=P.skipDates(removed);
        PV.modal.closeAll();refresh();
        if(!success) PV.ui.toast('Le planning a changé. Vérifie les dates.');
      },'Confirmer la réduction');
      confirm.disabled=!removed.length;
      body.replaceChildren(line(h('strong',null,kinds[k]),span('ag-chip',monthName(day))),
        box('agpanel pad pvstack',detail('Séances restantes'),box('stepper',less,span('big',n),plus),
          line('Total du mois',span('gold',list.length+' → '+(list.length-removed.length)))),
        detail('La réduction retire les dernières séances prévues ce mois-ci. Les séances passées et les mois suivants restent inchangés.'),
        removed.length?h('details',null,h('summary',null,'Séances retirées · '+removed.length),
          rows(removed,r=>box('plainrow',info(r.title,short(r.day)+' · '+r.time)))):span(''),confirm);
    }
    paint();
  }
  function byKind(k,list) {
    const left=list.filter(r=>r.status==='pending');
    const entry=modal(kinds[k],box('agpanel pad',line(monthName(day),span('gold',count(list)+' / '+list.length)),bar(count(list)/list.length)),
      left.length?head('Prochaines séances',left.length):null,
      left.length?rows(left,r=>item(r,true)):empty('Aucune séance à venir.'),
      line(btn('alt',()=>{PV.modal.close(entry);kind=k;tab=2;week=false;refresh();},'Voir le bilan'),
        left.length?btn('cta',()=>adjust(k,list),'Ajuster'):btn('cta',()=>{PV.modal.close(entry);plan({kind:k});},'Planifier')));
  }
  function commitments(main) {
    const from=monthStart(day),to=monthStart(day,1);
    const list=A.sessions(from,to).filter(matches);
    const groups=Object.keys(P.KINDS).filter(k=>list.some(r=>r.kind===k));
    main.append(head(monthName(day),'Séances réalisées'));
    if(groups.length) main.append(rows(groups,k=>{
      const all=list.filter(r=>r.kind===k),n=count(all);
      return btn('',()=>byKind(k,all),badge(k),span('grow',line(span('name',kinds[k]),span('gold',n+' / '+all.length)),bar(n/all.length)),more());
    }));
    else main.append(empty('Aucune séance ce mois-ci.'));
    const goals=A.objectives(from,to,true).filter(matches);
    if(goals.length) main.append(head('Mes objectifs',goals.length), rows(goals,r=>item(r,true)));
    main.append(btn('cta wide',()=>B.edit(null,{kind:kind==='all'?'memorize':kind,start:Math.max(A.today(),day),
      end:addDays(Math.max(A.today(),day),6)}),icon('plus'),'Nouvel engagement'),add(),btn('alt',()=>PV.router.go('/bible/engagements?'+params('objectifs')),icon('target'),'Gérer mes objectifs',more()));
  }

  function report(main) {
    const start=week?monday(day):monthStart(day),end=week?addDays(start,7):monthStart(day,1);
    const {evaluated,groups,rate}=A.stats(range(start,end));
    const exact=evaluated.filter(r=>r.value===1).length;
    const label=week?short(start)+' – '+short(addDays(end,-1)):monthName(day);
    main.append(box('pvswitch',[true,false].map(v=>pressed(btn('',()=>{week=v;refresh();},v?'Semaine':'Mois'),v===week))));
    if(rate==null) main.append(empty(label+' · Aucune activité à évaluer.'));
    else {
      main.append(summary(rate,kind==='all'?'Respect global':'Respect du planning',exact+' sur '+evaluated.length+' à temps · '+label,
        ()=>modal('Calcul du bilan',detail('Une séance réalisée le jour prévu vaut 100 %, une séance rattrapée 75 %, une séance manquée 0 %. La journée en cours reste ouverte.'),
          detail('Les objectifs sans séance associée comptent à leur échéance selon la part réalisée. Les suggestions non programmées sont exclues.'),
          detail('Chaque activité a un poids. Seules les activités évaluées se partagent le total. Ce bilan mesure la régularité, sans modifier la maîtrise.'),
          rows(groups,g=>box('plainrow line',info(kinds[g.kind],'Respect · '+pct(g.rate)),span('gold',pct(g.weight)))))));
      if(kind==='all')main.append(head('Par activité','À temps / prévues'),rows(groups,g=>{
        const exact=g.items.filter(r=>r.value===1).length;
        return btn('compact',()=>{kind=g.kind;refresh();},badge(g.kind),span('grow',
          line(span('name',kinds[g.kind]),span('mut',exact+'/'+g.items.length)),bar(g.rate)),span('score',pct(g.rate)),more());
      }));
      else main.append(head('Activités évaluées',evaluated.length),rows(evaluated.slice().reverse(),r=>item(r,true)),
        btn('alt',()=>{kind='all';refresh();},'Toutes les activités'));
    }
    main.append(btn('alt',()=>select('Origine',origins,origin,id=>{origin=id;}),icon('filter'),origins[origin],icon('chevronDown')));
  }

  function refresh() {
    if(tab===2&&PV.passes?.allow(1)===false)tab=0;
    if(!root?.isConnected)return;
    const main=box('pvmain');
    const filter=btn(kind==='all'?'':'filtered',()=>select('Type d’activité',kinds,kind,id=>{kind=id;}),icon('filter'),kinds[kind],icon('chevronDown'));
    const tools=box('pvtools',filter,labelled(btn('',chooseDate,icon('calendar'),short(day)),'Choisir une date'));
    if(tab!==2 && origin!=='all') main.append(btn('alt',()=>{origin='all';refresh();},
      origins[origin]+' · Retirer le filtre',icon('close')));
    const nav=h('nav',{class:'pvnav','aria-label':'Mon programme'},tabs.map((label,i)=>
      pressed(btn('',()=>{tab=i;refresh();document.getElementById('view').scrollTop=0;},label),i===tab)));
    const back=query().from;
    const header=h('header',{class:'pvpaysage'},
      box('pvmark',icon('book'),'Pro Versets',span('gold','+')),
      h('h2',null,['Mon calendrier','Mes engagements','Mon bilan'][tab]),
      labelled(btn('pvback reverse',()=>PV.router.go('/'+(['focus','progression','avancer'].includes(back)?back:'bible')),more()),'Retour'));
    [calendar,commitments,report][tab](main);
    root.replaceChildren(header,box('pvbody',nav,tools,main));
    history.replaceState(history.state,'','#'+PV.router.path+'?'+params());
  }

  function render() {
    PV.app.hideHeader();
    const q=query();
    tab=views.includes(q.vue)?views.indexOf(q.vue):PV.router.path==='/bible/engagements'&&q.vue!=='aujourdhui'?1:0;
    day=P.dateValue(q.date)??A.today();
    week=q.periode!=='mois';
    kind=Object.hasOwn(kinds,q.type)?q.type:'all';
    origin=Object.hasOwn(origins,q.origine)?q.origine:'all';
    root=h('section',{class:'pvphone','aria-label':'Mon programme'});
    PV.util.clear(document.getElementById('view')).append(h('div',{id:'pvjours'},root));
    refresh();
  }
  function shortcut(from) {
    const report=from==='progression';
    const today=A.today(), tomorrow=addDays(today,1);
    const list=from==='focus'?[...A.sessions(today,tomorrow),...A.objectives(today,tomorrow)]:[];
    return btn('hub-action',()=>PV.router.go('/bible/agenda?from='+from+(report?'&vue=bilan':'')),
      icon(report?'chart':'calendar'),h('strong',null,report?'Bilan de mes engagements':'Mon calendrier'+
        (list.length?' · '+count(list)+'/'+list.length+' aujourd’hui':'')),more());
  }
  PV.agendaView={render,refresh,shortcut,taskDetail,params,kinds,origins};
})(window.PV);
