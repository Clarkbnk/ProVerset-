/* Création d’objectifs, agenda et test de maîtrise depuis la liste personnelle. */
(function (PV) {
  'use strict';
  const { h, icon, fmtDate, addDays, startOfDay, plural }=PV.util;
  const S=PV.study, P=PV.studyPlans;
  const H=()=>PV.bibleHub;
  const choices=(values,selected)=>h('select',{class:'input'},Object.entries(values)
    .map(([key,label])=>h('option',{value:key,selected:key===selected},label)));
  const input=(type,properties={})=>h('input',{...properties,type,class:'input'});
  const field=(label,node)=>{
    if(node.tagName==='SELECT')node.setAttribute('aria-label',label);
    return h('label',null,label,node);
  };
  const action=(...args)=>H().action(...args);
  const periodNames={once:'Sur toute la durée',day:'Chaque jour',week:'Chaque semaine',month:'Chaque mois'};

  function twoSteps({title,steps,first,second,next,save,saveLabel,error}) {
    const markers=steps.map((label,index)=>h('span',null,h('b',null,index+1),label));
    const stepBar=h('div',{class:'pv-form-steps','aria-label':'Étapes du formulaire'},markers);
    const footer=h('div',{class:'pv-form-footer'});
    const entry=PV.modal.open({title,className:'bible-sheet pv-premium-form',focus:false,
      body:h('div',{class:'bible-form'},stepBar,first,second,error),footer});
    function show(index,focus) {
      first.hidden=index===1;second.hidden=index===0;
      for (const [i,marker] of markers.entries()) {
        if (i===index) marker.setAttribute('aria-current','step'); else marker.removeAttribute('aria-current');
      }
      error.textContent='';
      PV.util.clear(footer).append(...(index===0?[action('Suivant',()=>{if(next()) show(1,true);},'arrowRight',true)]:[
        action('Retour',()=>show(0,true)),action(saveLabel,save,'check',true)
      ]));
      entry.bodyWrap.scrollTop=0;
      if (focus) (index===0?first:second).focus({preventScroll:true});
    }
    for (const panel of [first,second]) panel.tabIndex=-1;
    show(0,false);
    return entry;
  }

  function planDefaults() {
    return { kind:'reading',title:'',start:startOfDay(Date.now()),end:addDays(startOfDay(Date.now()),6),
      rhythm:'guided',periodRhythm:'free',period:'once',periodTarget:1,target:20,ranges:[],keys:[],
      coverage:false,weekdays:[],windowStart:'',windowEnd:'',windowOnly:false };
  }

  // Même priorité sur toutes les pages, sans recopier les anciens engagements.
  function currentGoal() {
    const plan=S.data().plans.filter(p=>p.kind==='memorize'&&!p.archived)
      .sort((a,b)=>a.end-b.end).find(p=>{const state=P.progress(p);return !state.ended&&state.left;});
    const old=PV.store.engagementToFollow();
    if(!plan || (old&&old.end>=startOfDay(Date.now())&&old.end<plan.end))return old;
    return goalById(plan.id);
  }
  function goalById(id){
    const plan=S.data().plans.find(p=>p.id===id);
    if(!plan)return PV.store.engagementById(id);
    const rows=plan.keys.length ? plan.keys.map(S.stored) : Object.values(S.data().passages).filter(row=>row.uses.memorize);
    return {...plan,plan,passageIds:rows.map(row=>row?.passageId).filter(Boolean)};
  }
  function goalProgress(goal) {
    if(!goal.plan)return PV.analytics.engagementProgress(goal);
    const p=P.progress(goal.plan);
    return {...p,mastered:p.done,pct:Math.min(100,Math.round(100*p.done/p.target))};
  }
  function goalDetail(goal) {
    if(goal.plan)detail(goal.plan);
    else PV.router.go('/avancer/engagement/'+goal.id);
  }
  function newMemoryGoal() {edit(null,{kind:'memorize',target:10});}
  function refreshGoal(){
    if(['/focus','/avancer','/progression'].includes(PV.router.path))PV.router.render();
    else H().refresh();
  }

  function edit(plan, draft={}) {
    const current={...planDefaults(),...plan,...draft};
    const kind=choices({reading:'Lire des chapitres',memorize:'Maîtriser des passages',meditation:'Méditer',
      practice:'M’entraîner',test:'Faire des tests',review:'Réviser'},current.kind);
    const title=input('text',{value:current.title,maxlength:100,placeholder:'Ex. Lire 20 chapitres cette semaine'});
    const target=input('number',{value:current.target,min:1,max:10000});
    const start=input('date',{value:P.localDate(current.start)});
    const end=input('date',{value:P.localDate(current.end)});
    const rhythm=choices(P.RHYTHMS,current.rhythm);
    const period=choices(periodNames,current.period);
    const periodTarget=input('number',{value:current.periodTarget,min:1,max:1000});
    const periodRhythm=choices(P.RHYTHMS,current.periodRhythm);
    const readingGoal=choices({amount:'Lire un nombre de chapitres',coverage:'Terminer les livres ou chapitres choisis'},current.coverage?'coverage':'amount');
    const windowStart=input('time',{value:current.windowStart});
    const windowEnd=input('time',{value:current.windowEnd});
    const windowOnly=input('checkbox',{checked:current.windowOnly});
    const weekdays=['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'].map((day,i)=>{
      const check=input('checkbox',{checked:current.weekdays.includes(i)});
      return {check,label:h('label',{class:'bible-inline'},check,day)};
    });
    const ranges=current.ranges.slice(), keys=current.keys.slice();
    const selectedPassages=new Map((current.passages||[]).map(value=>[value.key,value]));
    const filter=h('div',{class:'bible-form'});
    const error=h('p',{role:'alert'});
    const filterToggle=h('summary',null,'Choisir les livres ou passages');
    const filterField=h('details',{open:!!(current.ranges.length||current.keys.length)},filterToggle,filter);
    const readingGoalField=field('Comment veux-tu avancer ?',readingGoal);
    const quantityField=field('Objectif total',target);
    const presets=h('div',{class:'bible-segments'},[5,10,20,30].map(n=>h('button',{type:'button',onclick:()=>{target.value=n;target.oninput();}},String(n))));
    const goalPreview=h('output',{class:'pv-form-recap',role:'status'});
    const detailPreview=h('p',{class:'pv-form-recap'});
    const covers=()=>kind.value==='reading'&&readingGoal.value==='coverage';
    const coverageCount=()=>mergeRanges(ranges).reduce((sum,range)=>sum+range.end-range.start+1,0);
    function summary() {
      const deadline=P.dateValue(end.value);
      const count=covers()?coverageCount():Number(target.value);
      const chapters=count+' '+plural(count,'chapitre','chapitres');
      const quantity=(one,many)=>count+' '+plural(count,one,many);
      const labels={reading:covers()?'Terminer '+chapters+' '+plural(count,'choisi','choisis'):'Lire '+chapters,
        memorize:'Maîtriser '+quantity('passage','passages'),meditation:'Méditer '+count+' fois',
        practice:'Faire '+quantity('entraînement','entraînements'),test:'Faire '+quantity('évaluation','évaluations'),
        review:'Faire '+quantity('révision','révisions')};
      return labels[kind.value]+(deadline===null?'':' · Échéance le '+fmtDate(deadline));
    }
    kind.onchange=drawFilter;readingGoal.onchange=drawFilter;
    end.oninput=target.oninput=()=>{goalPreview.textContent=summary();};
    const category=choices(Object.fromEntries([['all','Tous les thèmes'],...PV.CATEGORIES.map(c=>[c,c])]),'all');
    function autoSelect(){
      if(!target.reportValidity())return;
      const pool=PV.store.allPassages().filter(p=>category.value==='all'||p.category===category.value)
        .sort((a,b)=>a.rank-b.rank);
      for(const p of pool){
        if(keys.length>=Number(target.value))break;
        const key=S.gameKey(p);
        if(!key||keys.includes(key))continue;
        selectedPassages.set(key,{...p,key,passageId:p.id});keys.push(key);
      }
      drawFilter();
      error.textContent=keys.length<Number(target.value)?'Choisis un autre thème pour compléter ta sélection.':'';
    }
    function drawFilter() {
      const reading=kind.value==='reading';
      readingGoalField.hidden=!reading;
      quantityField.hidden=covers();
      const items=reading?ranges:keys;
      presets.hidden=kind.value!=='memorize';
      filterToggle.textContent=reading?'Choisir les livres ou chapitres':'Choisir les passages';
      if (items.length) filterToggle.textContent+=' · '+items.length;
      if(covers())filterField.open=true;
      goalPreview.textContent=summary();
      const rows=items.map((item,i)=>h('div',{class:'bible-between'},
        h('span',null,reading?((item.name || H().bookName(item.book))+' '+item.start+'–'+item.end):(S.stored(item)||selectedPassages.get(item))?.ref||'Passage sélectionné'),
        action('Retirer',()=>{items.splice(i,1);drawFilter();})));
      PV.util.clear(filter).append(...rows.slice(0,7));
      if(rows.length>7)filter.append(h('details',null,h('summary',null,'Voir plus'),rows.slice(7)));
      if(kind.value==='memorize')filter.append(field('Thème',category),action('Compléter automatiquement',autoSelect,'sparkle'));
      filter.append(
        action(reading?'Ajouter un livre ou des chapitres':'Ajouter un passage',()=>{
          if(reading) chooseRange(value=>{ if(!ranges.some(item=>item.book===value.book&&item.start===value.start&&item.end===value.end))ranges.push(value);drawFilter(); });
          else PV.bibleSearch.open({onSelect:value=>{selectedPassages.set(value.key,value);if(!keys.includes(value.key))keys.push(value.key);drawFilter();}});
        },'plus'));
    }
    drawFilter();
    const entry=twoSteps({title:plan?'Ajuster mon engagement':'Nouvel engagement',steps:['Mon objectif','Mon suivi'],
      first:h('section',{class:'bible-form'},field('Mon objectif',kind),readingGoalField,quantityField,presets,field('Échéance',end),filterField,goalPreview),
      second:h('section',{class:'bible-form'},detailPreview,field('Mode de suivi',rhythm),
        h('details',null,h('summary',null,'Personnaliser le suivi'),h('div',{class:'bible-form'},
          field('Intitulé',title),field('Date de début',start),field('Fréquence',period),field('Quantité par période',periodTarget),
          field('Suivi intermédiaire',periodRhythm),
          h('fieldset',null,h('legend',null,'Jours autorisés'),h('div',{class:'bible-days'},weekdays.map(item=>item.label))),
          h('div',{class:'bible-split'},field('Heure de début',windowStart),field('Heure de fin',windowEnd)),
          h('label',{class:'bible-inline'},windowOnly,'Compter uniquement les activités de ce créneau')))),
      next:()=>{
        if (P.dateValue(end.value)===null || (!covers() && (!target.checkValidity() || Number(target.value)<1)) || (covers()&&!ranges.length)) {
          error.textContent='Vérifie l’échéance et indique une quantité ou des chapitres.';return false;
        }
        detailPreview.textContent=summary();return true;
      },save,saveLabel:'Enregistrer',error});
    function save() {
      const isCoverage=covers();
      const from=P.dateValue(start.value), until=P.dateValue(end.value), amount=isCoverage?coverageCount():Number(target.value), perPeriod=Number(periodTarget.value);
      if (from===null||until===null||until<from||until-from>3660*S.DAY||(!isCoverage&&!target.checkValidity())||!periodTarget.checkValidity()||
        amount<1||perPeriod<1||isCoverage&&!ranges.length||windowOnly.checked&&(!windowStart.value||!windowEnd.value)) {
        error.textContent='Vérifie les quantités, les dates et la sélection des chapitres ou du créneau.';return;
      }
      if(kind.value==='reading'&&plan?.kind!=='reading'&&S.data().plans.some(p=>p.id!==plan?.id&&p.kind==='reading'&&!p.archived&&!P.progress(p).ended)&&PV.passes?.allow(1)===false)return;
      const autoTitle=(!plan || plan.autoTitle) && title.value.trim()===(plan?.title||'');
      const label=(!autoTitle && title.value.trim())||({reading:isCoverage?'Terminer les chapitres sélectionnés':'Lire '+amount+' chapitres',
        memorize:'Maîtriser '+amount+' passages',meditation:'Méditer '+amount+' fois',practice:'Faire '+amount+' entraînements',
        test:'Faire '+amount+' évaluations',review:'Faire '+amount+' révisions'})[kind.value];
      const merged=mergeRanges(ranges);
      if(kind.value==='memorize'&&keys.length&&keys.length<amount){error.textContent='Ajoute des passages ou réduis ton objectif à '+keys.length+' au maximum.';return;}
      if(kind.value!=='reading') for(const key of keys) {
        const value=selectedPassages.get(key);
        if(value) S.add(value,kind.value==='memorize'?'memorize':undefined);
      }
      const saved=P.put('plans',{id:plan?.id,kind:kind.value,title:label,autoTitle,start:from,end:until,target:amount,
        rhythm:rhythm.value,period:period.value,periodTarget:perPeriod,periodRhythm:periodRhythm.value,
        coverage:isCoverage,ranges:kind.value==='reading'?merged:[],keys:kind.value!=='reading'?keys:[],
        weekdays:weekdays.flatMap((item,i)=>item.check.checked?[i]:[]),windowStart:windowStart.value,
        windowEnd:windowEnd.value,windowOnly:windowOnly.checked,seriesId:current.seriesId||null});
      PV.modal.close(entry);refreshGoal();PV.ui.toast('Engagement enregistré.');
      if(draft.afterSave)draft.afterSave(saved);
    }
  }

  function mergeRanges(values) {
    const ordered=values.slice().sort((a,b)=>a.book-b.book||a.start-b.start);
    const merged=[];
    for (const value of ordered) {
      const current=merged.at(-1);
      if(current && current.book===value.book && value.start<=current.end+1) current.end=Math.max(current.end,value.end);
      else merged.push({...value});
    }
    return merged;
  }

  async function chooseRange(onSelect) {
    try {
      const books=await PV.library.books();
      const book=h('select',{class:'input'},books.map(item=>h('option',{value:item.id},item.name)));
      const first=input('number',{value:1,min:1}),last=input('number',{value:50,min:1});
      const alert=h('p',{role:'alert'});
      book.onchange=()=>{first.value=1;last.value=books.find(item=>item.id===Number(book.value)).chapters;alert.textContent='';};
      const entry=PV.modal.open({title:'Livres et chapitres',className:'bible-sheet',
        body:h('div',{class:'bible-form'},field('Livre',book),h('div',{class:'bible-split'},field('Premier chapitre',first),field('Dernier chapitre',last)),alert),
        footer:action('Ajouter à l’engagement',()=>{
          const selected=books.find(item=>item.id===Number(book.value)),start=Number(first.value),end=Number(last.value);
          if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<start||end>selected.chapters){
            alert.textContent=selected.name+' compte '+selected.chapters+' chapitres.';return;
          }
          PV.modal.close(entry);onSelect({book:selected.id,name:selected.name,start,end});
        },'plus',true)});
    } catch(error){PV.ui.toast(error.message);}
  }

  function attach(row) {
    if(row)attachPassages([row]);
  }

  function attachPassages(rows) {
    if(!rows.length)return;
    const keys=[...new Set(rows.map(row=>row.key))];
    const plans=S.data().plans.filter(plan=>!plan.archived&&!P.progress(plan).ended&&
      (plan.kind==='reading'? rows.some(row=>!plan.ranges.some(r=>r.book===row.book&&r.start<=row.chapter&&r.end>=row.chapter))
        : keys.some(key=>!plan.keys.includes(key))));
    PV.ui.actionSheet(rows.length===1?'Ajouter '+rows[0].ref+' à un engagement':'Ajouter les passages à un engagement',[
      ...plans.map(plan=>['target',plan.title,()=>{
        if(plan.kind==='memorize')for(const row of rows)S.add(row,'memorize');
        if(plan.kind==='reading')P.put('plans',{...plan,ranges:mergeRanges([...plan.ranges,...rows.map(row=>({book:row.book,start:row.chapter,end:row.chapter}))])});
        else P.put('plans',{...plan,keys:[...new Set([...plan.keys,...keys])]});
        H().refresh();PV.ui.toast('Engagement mis à jour.');
      }]),
      ['plus','Nouvel engagement',()=>edit(null,{kind:'memorize',keys,passages:rows,target:keys.length})]
    ]);
  }

  function detail(plan) {
    const { target,done,remainingDays,left,delta,daysMet,daysMissed,streak,inside,outside,
      periodDone,periodDelta,periodsMet,periodsMissed }=P.progress(plan);
    const note=plan.rhythm==='free'?'Suivi libre · progression et bilan à l’échéance':
      delta<0?'Il manque '+Math.abs(delta)+' pour suivre le rythme prévu.':delta>0?'Avance sur le rythme prévu · '+delta:'Tu avances au rythme prévu.';
    const body=h('div',{class:'bible-list'},h('p',null,P.KINDS[plan.kind]+' · '+P.RHYTHMS[plan.rhythm]),
      H().bar(done,target,'Engagement'),h('strong',null,done+' / '+target+' · '+remainingDays+' jour(s) restant(s)'),
      h('p',null,note),left&&remainingDays&&plan.rhythm!=='free'?h('p',null,'Objectif restant · environ '+Math.ceil(left/remainingDays)+' par jour.'):null,
      plan.period!=='once'?h('p',null,'Période en cours · '+periodDone+'/'+plan.periodTarget+' · '+P.RHYTHMS[plan.periodRhythm]):null,
      plan.period!=='once'&&plan.periodRhythm!=='free'&&periodDelta<0
        ?h('p',null,'Cette période demande encore '+Math.abs(periodDelta)+' réalisation(s) pour rejoindre le rythme prévu.'):null,
      plan.period!=='once'&&periodsMet+periodsMissed>0
        ?h('p',null,periodsMet+' période(s) réussie(s) · '+periodsMissed+' non atteinte(s).'):null,
      plan.period==='day'?h('p',null,daysMet+' jour(s) réussi(s) · '+daysMissed+' jour(s) manqué(s) · série de '+streak):null,
      plan.windowStart&&plan.windowEnd?h('p',null,'Créneau · '+inside+' dedans et '+outside+' en dehors.'):null,
      plan.ranges.map(range=>h('p',null,(range.name||H().bookName(range.book))+' '+range.start+'–'+range.end)),
      plan.keys.length?PV.ui.passageList(plan.keys.map(key=>({key}))):null,
      !plan.archived&&left&&remainingDays?action('Continuer',()=>continuePlan(plan,null,PV.router.path),'play',true):null,
      plan.kind==='memorize'&&goalById(plan.id)?.passageIds.length?action('Évaluer cet engagement',()=>{
        PV.modal.closeAll();PV.router.go('/defi/modes?engagement='+plan.id);
      },'target'):null,
      !plan.archived&&plan.end>=startOfDay(Date.now()) ? action('Programmer une séance',()=>schedule({kind:plan.kind,title:plan.title,planId:plan.id,at:Math.max(plan.start,Date.now())}),'calendar') : null,
      ...(!plan.archived?[action('Clore cet engagement',async()=>{
        const yes=await PV.modal.confirm({title:'Clore l’engagement',text:'Son historique sera conservé.',confirmLabel:'Clore'});
        if(yes){P.put('plans',{...plan,archived:true});PV.modal.close(entry);refreshGoal();}
      })]:[]));
    const entry=PV.modal.open({title:plan.title,className:'bible-sheet',body,footer:action('Ajuster',()=>{PV.modal.close(entry);edit(plan);},'edit',true)});
  }

  function continuePlan(plan,appointment,back='/bible/engagements') {
    PV.modal.closeAll();
    if (plan.kind==='reading') {
      for(const range of plan.ranges) {
        const covered=new Set(S.data().readings.filter(event=>event.book===range.book&&event.at>=plan.start).map(ev=>ev.chapter));
        const chapter=Array.from({length:range.end-range.start+1},(_,i)=>range.start+i).find(value=>!covered.has(value));
        if(chapter){PV.bible.open({book:range.book,chapter});return;}
      }
      PV.bible.open({resume:true});return;
    }
    const rows=plan.keys.map(S.stored).filter(Boolean);
    if(plan.kind==='meditation'){ if(rows.length)H().meditation(rows[0]);else PV.bibleSearch.open({onSelect:H().meditation});return;}
    if(plan.kind==='test'){test({plan});return;}
    const ids=rows.map(row=>row.passageId).filter(Boolean);
    if(ids.length || appointment) PV.screens.trainingStart(ids,back,{appointment,source:plan.kind==='review'?'weak':plan.kind==='memorize'?'personal':'tous'});
    else if(plan.kind==='memorize'){
      const personal=Object.values(S.data().passages).some(row=>row.uses.memorize&&row.passageId);
      if(personal)PV.screens.trainingOptions(null,back,{source:'personal'});
      else H().chooseImport();
    }else PV.router.go('/avancer');
  }

  function natural() {
    const source=h('textarea',{class:'input',rows:3,maxlength:400,placeholder:'Lire Matthieu et Marc avant le 1er janvier',
      'aria-label':'Décrire mon engagement'});
    const result=h('div',{class:'bible-list','aria-live':'polite'});
    PV.modal.open({title:'Décrire un engagement',className:'bible-sheet',
      body:h('div',{class:'bible-form'},source,result),
      footer:action('Interpréter la demande',async()=>{
        const text=source.value.trim();
        if(!text){result.textContent='Décris ton objectif et sa période.';return;}
        const clauses=text.split(/\s+et\s+(?=lire|mémoriser|méditer|tester|réviser|s’entraîner)/i);
        PV.util.clear(result);
        let list;
        try { list=await PV.library.books(); } catch(error){result.textContent=error.message;return;}
        const seriesId=clauses.length>1?PV.util.uid('programme'):null;
        for(const clause of clauses){
          const interpretation=await interpret(clause,list,seriesId);
          result.append(H().card(h('strong',null,interpretation.title),
            h('p',null,'Échéance '+P.localDate(interpretation.end)+' · '+P.RHYTHMS[interpretation.rhythm]),
            interpretation.ambiguous?h('p',null,'Confirme la date et la quantité avant d’enregistrer.'):null,
            action('Vérifier et confirmer',()=>edit(null,interpretation),'check',true)));
        }
      },'sparkle',true)});
  }

  async function interpret(clause,books,seriesId) {
    const plain=S.compact(clause);
    const kinds=[['medit','meditation'],['memor|maitris','memorize'],['test','test'],['revis','review'],['entrain','practice']];
    const kind=kinds.find(([pattern])=>new RegExp('^'+pattern).test(plain))?.[1]||'reading';
    const schedule=P.scheduleText(clause);
    const period=['day','week','month'].includes(schedule.cadence)?schedule.cadence:'once';
    const sourceWords=plain.replace(/\b(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\s+(?=chapitres?|livres?|passages?|fois)/g,
      (_,name)=>({un:1,une:1,deux:2,trois:3,quatre:4,cinq:5,six:6,sept:7,huit:8,neuf:9,dix:10})[name]+' ');
    const quantity=Number(/\b(\d+)\s+(chapitres?|livres?|passages?|fois)\b/.exec(sourceWords)?.[1])||1;
    let ranges=[],keys=[],passages=[];
    if(kind==='reading'){
      ranges=books.filter(book=>{
        const name=S.compact(book.name);return new RegExp('(?:^| )'+name+'(?: |$)').test(plain);
      }).map(book=>({book:book.id,name:book.name,start:1,end:book.chapters}));
      const bounds=clause.match(/\s(\d+)\s+(?:à|a)\s+(\d+)(?!\s*h)/u);
      if(ranges.length===1&&bounds&&Number(bounds[1])>=1&&Number(bounds[2])<=ranges[0].end&&Number(bounds[1])<=Number(bounds[2]))
        Object.assign(ranges[0],{start:Number(bounds[1]),end:Number(bounds[2])});
    } else {
      const raw=clause.match(/(?:[1-3]\s+)?[A-Za-zÀ-ÿ]+\s+\d+\s*[:.]\s*\d+(?:\s*[-–]\s*\d+)?/u)?.[0];
      const parsed=raw&&PV.library.parse(raw,books);
      if(parsed?.chapter&&!parsed.error){
        try{
          const selected=await PV.library.passage({...parsed,book:parsed.book.id});
          keys=[selected.key];passages=[selected];
        }catch{}
      }
    }
    const explicitDuration=plain.match(/\bpendant\s+(\d+)\s+(jours?|semaines?|mois)/);
    const start=startOfDay(Date.now());
    const duration=explicitDuration ? Number(explicitDuration[1])*(explicitDuration[2].startsWith('jour')?1:explicitDuration[2].startsWith('semaine')?7:30) : null;
    const end=schedule.at??addDays(start,(duration||7)-1);
    const units=period==='day'?1:period==='week'?7:30;
    return {title:clause.slice(0,100),kind,period,periodTarget:quantity,start,end,seriesId,ranges,keys,passages,
      target:period==='once'?quantity:quantity*Math.max(1,Math.ceil((end-start+S.DAY)/(units*S.DAY))),
      coverage:kind==='reading'&&ranges.length>0&&(/terminer|lire/.test(plain)&&!/chapitres? (par|chaque)|\d+ chapitres?/.test(sourceWords)),
      rhythm:/libre/.test(plain)?'free':/engage|rigoureux/.test(plain)?'strict':'guided',
      ambiguous:!schedule.at&&!duration||!ranges.length&&kind==='reading',windowStart:schedule.windowEnd?schedule.time:'',windowEnd:schedule.windowEnd};
  }

  function schedule({ passage,kind='reading',title='',planId,at:initial=Date.now(),source='personal',move,onSaved }={}) {
    const item={ title,kind,
      time:move?.task.time||'18:00',cadence:'once',slots:1,at:initial,remind:move?.task.remind??true,planId,passage,source };
    const name=input('text',{value:item.title,maxlength:100,placeholder:'Ex. Méditer Jean 3:16'});
    const type=choices(P.KINDS,item.kind);
    type.disabled=!!(item.planId || item.source==='coach' || move);
    let selected=item.passage;
    const choose=action(selected?.ref||'Choisir un passage',()=>PV.bibleSearch.open({onSelect:value=>{
      selected=value;
      choose.textContent=value.ref;
    }}),'book');
    const goalChoice=h('select',{class:'input'});
    const goalField=field('Objectif associé',goalChoice);
    function updateGoals() {
      // Ne proposer que les objectifs sur lesquels cette activité peut compter.
      const eligible=S.data().plans.filter(g=>g.kind===type.value && !g.archived && g.end>=startOfDay(Date.now()));
      goalField.hidden=!!(move || item.planId || item.source==='coach' || item.passage || !eligible.length);
      goalChoice.replaceChildren(h('option',{value:''},'Séance indépendante'),
        ...eligible.map(g=>h('option',{value:g.id},document.createTextNode(g.title))));
      updatePassage();
    }
    function selectedGoal() {return item.planId || goalChoice.value || undefined;}
    function updatePassage() {
      choose.hidden=!!selectedGoal() || !['memorize','practice','reading','meditation','review'].includes(type.value);
      choose.disabled=!!move || item.source==='coach';
      if(choose.disabled && !selected) choose.hidden=true;
    }
    type.onchange=updateGoals;
    goalChoice.onchange=updatePassage;
    updateGoals();
    const date=input('date',{value:P.localDate(item.at),min:P.localDate()});
    const time=input('time',{value:item.time});
    const cadence=choices({...periodNames,once:'Une fois',monthEnd:'Chaque fin de mois',monthFirstWeekday:'Le premier jour choisi du mois'},item.cadence);
    const slots=input('number',{value:item.slots||1,min:1,max:30});
    const remind=input('checkbox',{checked:item.remind});
    const natural=input('text',{placeholder:'Chaque mercredi, tous les matins…'});
    const weekday=choices({0:'Dimanche',1:'Lundi',2:'Mardi',3:'Mercredi',4:'Jeudi',5:'Vendredi',6:'Samedi'},String(item.weekday??new Date(item.at).getDay()));
    const feedback=h('p',{role:'status'});
    const weekdayField=field('Jour de la semaine',weekday), slotsField=field('Occurrences par période',slots);
    date.onchange=()=>{if(date.value)weekday.value=String(new Date(P.dateValue(date.value)).getDay());};
    function repeatFields(){weekdayField.hidden=!['week','monthFirstWeekday'].includes(cadence.value);slotsField.hidden=cadence.value==='once';}
    cadence.onchange=repeatFields;repeatFields();
    const entry=PV.modal.open({title:move?'Déplacer la séance':'Programmer une activité',className:'bible-sheet pv-premium-form',body:h('div',{class:'bible-form'},
      field('Activité',type),goalField,choose,
      item.source==='coach'?h('p',null,'Suggestion du coach · Elle comptera dans ton bilan une fois programmée.'):null,
      h('div',{class:'bible-split'},field('Date',date),field('Heure',time)),
      h('label',{class:'bible-inline'},remind,'Activer le rappel'),
      move?null:h('details',null,h('summary',null,'Répéter l’activité ou personnaliser'),h('div',{class:'bible-form'},field('Intitulé',name),field('Expliquer mon horaire',natural),
        action('Interpréter',()=>{
          const S=P.scheduleText(natural.value);
          cadence.value=S.cadence; if(S.at!==null)date.value=P.localDate(S.at);slots.value=S.slots;
          if(S.weekday!==null)weekday.value=S.weekday;time.value=S.time;
          repeatFields();feedback.textContent='Vérifie la date et la fréquence proposées.';
        },'sparkle'),field('Répétition',cadence),weekdayField,slotsField,
        h('p',null,'Le rappel s’affiche dans l’application. Tu peux aussi l’ajouter à ton calendrier.'))),
      feedback),footer:action('Enregistrer l’activité',()=>{
      const at=P.dateValue(date.value);
      if(at===null||at<startOfDay(Date.now())||!time.value||!slots.checkValidity()){feedback.textContent='Vérifie la date, l’heure et la fréquence.';return;}
      let first=P.firstOccurrence(at,cadence.value,Number(weekday.value));
      if(cadence.value==='week' && Number(slots.value)===1)
        first=addDays(first,(Number(weekday.value)-new Date(first).getDay()+7)%7);
      const target=choose.hidden?null:selected;
      const address=S.address(target);
      const linked=address && { ...address,key:target.key||S.gameKey(target),ref:target.ref,
        passageId:target.passageId||target.id,text:target.excerpt||target.text };
      const planId=selectedGoal();
      const goal=S.data().plans.find(g=>g.id===planId);
      const title=name.value.trim()||goal?.title||P.KINDS[type.value]+(linked?' · '+linked.ref:'');
      if(goal && (first<goal.start || first>goal.end || goal.archived || goal.kind!==type.value)){
        feedback.textContent='Choisis une date dans la période de ton engagement.';return;
      }
      const duplicate=PV.agenda.sessions(first,addDays(first,1)).some(r=>
        !(move && move.task===r.task && move.day===r.day) && r.kind===type.value &&
        r.task.planId===planId && r.task.passage?.key===linked?.key &&
        S.compact(r.title)===S.compact(title) && r.time===time.value);
      if(duplicate){feedback.textContent='Cette activité est déjà programmée à la même heure.';return;}
      if(move && first===move.day && time.value===move.time && remind.checked===move.task.remind){
        PV.modal.close(entry);return;
      }
      if(move && !P.skipDates([move])) {feedback.textContent='Cette séance ne peut plus être déplacée.';return;}
      const saved=P.put('tasks',{...item,title,kind:type.value,planId,passage:linked,until:goal?.end,
        at:first,time:time.value,cadence:cadence.value,weekday:Number(weekday.value),monthDay:new Date(at).getDate(),slots:Number(slots.value)||1,
        remind:remind.checked,done:false,snoozeTo:null});
      PV.modal.close(entry);onSaved?.(saved);H().refresh();if(!onSaved) PV.ui.toast('Activité programmée.');
    },'check',true)});
  }

  function openTask(task,day=startOfDay(task.at)) {
    const appointment={taskId:task.id,kind:task.kind,day};
    const back=document.getElementById('pvjours')?PV.router.path+'?'+PV.agendaView.params():'/bible/agenda';
    const plan=S.data().plans.find(item=>item.id===task.planId);
    if(plan){continuePlan(plan,appointment,back);return;}
    if(task.kind==='meditation'){if(task.passage)H().meditation(task.passage);else PV.bibleSearch.open({onSelect:H().meditation});return;}
    if(task.kind==='reading'){PV.modal.closeAll();PV.bible.open(task.passage||{resume:true});return;}
    if(task.kind==='test'){test();return;}
    if(task.kind==='challenge'||task.kind==='journey'){
      PV.modal.closeAll();PV.router.go(task.kind==='challenge'?'/defi':'/parcours');return;
    }
    if(task.passage){
      let id=task.passage.passageId||S.stored(task.passage.key)?.passageId;
      if(!id && task.kind==='memorize') id=S.add(task.passage,'memorize')?.passageId;
      if(!id && task.passage.text) {
        const row=S.add(task.passage);
        if(row) id='bible:'+row.key;
      }
      if(id && PV.store.getPassage(id)){
        PV.screens.trainingOptions([id],back,{appointment});return;
      }
      H().passageSheet(task.passage);return;
    }
    PV.screens.trainingOptions(null,back,{appointment,source:task.kind==='review'?'weak':task.kind==='memorize'?'personal':'tous'});
  }

  function taskDetail(task) {
    PV.agendaView.taskDetail(task);
  }

  function test({plan}={}) {
    const pool=S.pool();
    const ready=pool.length>=S.MIN_POOL;
    const legacyPlans=PV.store.engagements.filter(item=>item.status==='actif'&&item.end>=PV.util.startOfDay(Date.now()))
      .map(item=>({id:item.id,title:item.title||'Engagement de mémorisation',
        keys:pool.filter(row=>item.passageIds?.includes(row.passageId)).map(row=>row.key)}));
    const activePlans=[...legacyPlans,...S.data().plans.filter(item=>!item.archived&&!P.progress(item).ended)]
      .filter(item=>item.keys?.length);
    const allPlans=[...new Map([...activePlans,...(plan?[plan]:[])].map(item=>[item.id,item])).values()];
    const categories=[...new Set(pool.map(row=>PV.store.getPassage(row.passageId)?.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
    const scope=choices({all:'Toute la liste À renforcer',priority:'Mes passages prioritaires',
      ...(categories.length?{theme:'Un thème'}:{}),...(allPlans.length?{program:'Un engagement'}:{})},plan?'program':'all');
    const selectedTheme=choices(Object.fromEntries(categories.map(item=>[item,item])),categories[0]);
    const selectedPlan=choices(Object.fromEntries(allPlans.map(item=>[item.id,item.title])),plan?.id||allPlans[0]?.id);
    const themeField=field('Thème',selectedTheme),programField=field('Engagement',selectedPlan);
    const note=h('p',{role:'status'});
    function eligible(track) {
      const plan=allPlans.find(item=>item.id===selectedPlan.value);
      const rows=pool.filter(row=>{
        const passage=PV.store.getPassage(row.passageId), modes=passage?.modes;
        if(scope.value==='program'&&!plan?.keys?.includes(row.key))return false;
        if(scope.value==='theme'&&passage?.category!==selectedTheme.value)return false;
        return track==='motsref'?modes?.mots||modes?.reference:modes?.dictee||modes?.reference;
      });
      if(scope.value==='priority'){
        rows.sort((a,b)=>(PV.store.spacingFor(a.passageId)?.next||a.lastTest||a.at)-(PV.store.spacingFor(b.passageId)?.next||b.lastTest||b.at));
        return rows.slice(0,S.MIN_POOL);
      }
      return rows;
    }
    function launch(track) {
      const ids=eligible(track).map(row=>row.passageId);
      if(!ready||ids.length<S.MIN_POOL)return;
      const session=PV.sessionEngine.build({mode:'solo',level:'facile',hub:'avancer',studyTest:true,
        passageIds:ids,questionsPerPlayer:S.MIN_POOL,track,gameMode:track==='motsref'?'text':'voice'});
      if(session.turns.length<S.MIN_POOL){PV.ui.toast('Choisis une famille avec dix passages compatibles.');return;}
      PV.modal.closeAll();PV.play.start(session,{immediate:true});
    }
    const format=choices({motsref:'Mots et références',dictee:'Dictée et référence orale'},'motsref');
    const start=action('Lancer le test',()=>launch(format.value),'play',true);
    const missing=S.MIN_POOL-pool.length;
    const prepare=action('Préparer '+missing+' '+plural(missing,'passage','passages'),()=>{
      PV.modal.closeAll();
      PV.ui.actionSheet('Préparer mon test',[
        ['play','M’entraîner sur mes passages à mémoriser',()=>PV.screens.trainingOptions(undefined,PV.router.path,{source:'personal',format:'words'})],
        ['book','Déclarer des passages que je connais',()=>H().chooseImport('declared')],
        ['plus','Ajouter des passages à mémoriser',()=>H().chooseImport()]
      ]);
    },'play',true);
    function update(){
      themeField.hidden=scope.value!=='theme';programField.hidden=scope.value!=='program';
      const count=eligible(format.value).length;
      start.disabled=!ready||count<S.MIN_POOL;
      note.textContent=count>=S.MIN_POOL?'10 passages tirés au sort dans cette sélection.':
        count+' / '+S.MIN_POOL+' passages compatibles. Essaie une sélection plus large ou un autre exercice.';
    }
    for(const select of [format,scope,selectedTheme,selectedPlan])select.onchange=update;
    update();
    PV.modal.open({title:'Tester ma maîtrise',className:'bible-sheet pv-premium-form',focus:false,body:h('div',{class:'bible-list bible-form'},
      h('strong',null,Math.min(pool.length,S.MIN_POOL)+' / '+S.MIN_POOL+' passages dans « À renforcer »'),
      H().bar(Math.min(pool.length,S.MIN_POOL),S.MIN_POOL,'Passages éligibles'),
      h('p',null,'Vérifie ce que tu sais sur 10 passages. Le bilan te montre ceux à consolider.'),
      ready?h('div',{class:'bible-form'},field('Exercice',format),field('Passages',scope),themeField,programField,note):
        h('p',null,'Encore '+missing+' '+plural(missing,'passage à préparer','passages à préparer')+'.'),
      action('Voir À renforcer',()=>{PV.modal.closeAll();H().showPassages('weak');},'target')),footer:ready?start:prepare});
  }

  PV.biblePrograms={goalById,currentGoal,goalProgress,goalDetail,newMemoryGoal,edit,detail,continuePlan,natural,schedule,openTask,taskDetail,attach,attachPassages,test,twoSteps};
})(window.PV);
