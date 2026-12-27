/* Grille intégrée à Avancer. Une période se termine au début de la suivante. */
(function (PV) {
  'use strict';
  const {h,icon,addDays,fmtDate,daysBetween,capitalize,groupBy}=PV.util;
  const A=PV.agenda,P=PV.studyPlans;
  const {kinds,origins}=PV.agendaView;
  const snapshots=new WeakMap();
  const format=(ts,options)=>new Date(ts).toLocaleDateString('fr-FR',options);
  const short=d=>format(d,{day:'numeric',month:'short'});
  const month=(at,n=0)=>new Date(new Date(at).getFullYear(),new Date(at).getMonth()+n,1).getTime();
  const monday=d=>addDays(d,-((new Date(d).getDay()+6)%7));
  const button=(cls,fn,...parts)=>h('button',{type:'button',class:cls,onclick:fn},...parts);
  const box=(cls,...parts)=>h('div',{class:cls},...parts);
  function cellsFor(anchor,view) {
    const cells=[];
    if(view==='year'){
      const jan=new Date(new Date(anchor).getFullYear(),0,1).getTime();
      for(let i=0;i<12;i++) cells.push({start:month(jan,i),end:month(jan,i+1),
        label:capitalize(format(month(jan,i),{month:'short'}))});
    }else if(view==='week'){
      for(let d=monday(anchor);d<month(anchor,1);d=addDays(d,7)){
        const year=new Date(addDays(d,3)).getFullYear();
        const week=1+Math.round(daysBetween(monday(new Date(year,0,4)),d)/7);
        cells.push({start:d,end:addDays(d,7),label:'S'+week,sub:short(d)+' – '+short(addDays(d,6))});
      }
    }else{
      for(let d=anchor;d<month(anchor,1);d=addDays(d,1))
        cells.push({start:d,end:addDays(d,1),label:String(new Date(d).getDate())});
    }
    return cells;
  }
  const signs={ok:'✓',some:'◐',miss:'×',open:'◷',free:'·',planned:'●',busy:'!',off:''};
  const pastNames={ok:'Tenu',some:'Partiel',miss:'Manqué',open:'En cours',free:'Libre',off:'À venir'};
  const nextNames={ok:'Réaliste',some:'Serré',busy:'Trop chargé',planned:'Prévu',free:'Libre',off:'Passé'};
  const statuses={done:'Réalisé',missed:'Manqué',partial:'Partiel',late:'Rattrapé',pending:'Prévu'};
  function minutes(list,settings) {
    if(!settings?.limit || list.some(r=>r.goal || !settings[r.kind]))return null;
    return list.reduce((total,r)=>total+settings[r.kind],0);
  }
  function mark(list,future,settings){
    if(!list.length)return 'free';
    if(future){
      const days=Array.from(groupBy(list,r=>r.day).values(),items=>minutes(items,settings));
      const max=Math.max(...days);
      if(max>settings?.limit)return 'busy';
      if(days.includes(null))return 'planned';
      return max>settings.limit*.8?'some':'ok';
    }
    const scored=list.filter(r=>r.value!=null);
    if(!scored.length)return list.every(r=>r.status==='done')?'ok':'open';
    if(scored.every(r=>r.value===1))return list.some(r=>r.status==='pending')?'open':'ok';
    return scored.some(r=>r.value>0)?'some':'miss';
  }
  function caption(list,future,settings) {
    if(!list.length)return future?'Rien de prévu':'Aucune activité évaluée';
    if(future){
      const n=minutes(list,settings);
      return list.length+(list.length===1?' activité':' activités')+(n==null?'':' · ≈ '+n+' min');
    }
    const {rate,evaluated}=A.stats(list);
    if(rate==null)return 'En cours';
    return Math.round(100*rate)+' % · '+evaluated.filter(r=>r.value===1).length+'/'+evaluated.length+' à temps';
  }
  function periodLabel(periods){
    const sorted=[...periods].sort((a,b)=>a.start-b.start);
    const first=sorted[0].start,last=addDays(sorted.at(-1).end,-1);
    if(sorted.some((r,i)=>i && r.start!==sorted[i-1].end))return sorted.length+' sélections';
    return first===last?fmtDate(first):short(first)+' – '+short(last);
  }

  function grid(){
    const profile=PV.study.data(),today=A.today();
    const state=snapshots.get(profile)||{anchor:month(today),kind:'all',source:'all',future:false,
      view:'day',selected:new Map(),multi:false};
    snapshots.set(profile,state);
    const panel=h('section',{class:'pv-diary','aria-label':'Mon calendrier'});
    const total=h('strong',{class:'diary-total','aria-live':'polite'});
    const dates=box('diary-grid'),bottom=box('diary-foot');
    let cells=[],visible=[],all=[],suppress=false;
    const summary=button('diary-summary',null);

    function openDay(day,fromSheet=false){
      if(fromSheet)PV.modal.closeAll();
      const q=new URLSearchParams({from:'avancer',date:P.localDate(day),type:state.kind,origine:state.source});
      PV.router.go('/bible/agenda?'+q);
    }
    function clear(){
      state.selected.clear();
      state.multi=false;
    }
    function filter(key,label,items){
      return h('label',null,h('select',{'aria-label':label,onchange:e=>{state[key]=e.target.value;paint();}},
        Object.entries(items).map(([id,name])=>h('option',{value:id,selected:state[key]===id},name))),icon('chevronDown'));
    }
    function budget(){
      const current=profile.calendarTime||{};
      const field=(key,title)=>h('label',null,title,h('input',{class:'input',type:'number',inputmode:'numeric',
        min:1,max:1440,placeholder:'Facultatif',name:key,value:current[key]||''}));
      const form=h('form',{class:'bible-form'},h('p',null,'Indique ton temps disponible et la durée habituelle de tes séances en minutes.'),
        field('limit','Temps disponible par jour'),
        h('details',{open:true},h('summary',null,'Durées estimées par activité'),box('bible-form',
          Object.entries(P.KINDS).map(([k,v])=>field(k,v)))),
        h('p',null,'Jusqu’à 80 % du temps, le programme est réaliste. Au-delà de 100 %, il est trop chargé. Sans durée connue, la séance reste simplement prévue.'));
      const entry=PV.modal.open({title:'Mon temps disponible',className:'bible-sheet',body:form,
        footer:button('btn btn-primary btn-block',()=>form.requestSubmit(),'Enregistrer')});
      form.onsubmit=e=>{
        e.preventDefault();
        profile.calendarTime=Object.fromEntries([...new FormData(form)].filter(([,v])=>v).map(([k,v])=>[k,Number(v)]));
        PV.study.save();PV.modal.close(entry);paint();
      };
    }
    function details(periods,list){
      const items=box('agpanel rows');
      const rows=state.future?list:[...list].reverse();
      PV.ui.appendPages(items,rows,r=>button('',()=>openDay(r.day,true),
        h('span',{class:'time'},format(r.day,{day:'2-digit',month:'2-digit'})),
        h('span',{class:'grow'},h('strong',null,document.createTextNode(r.title||kinds[r.kind])),
          h('span',{class:'sub'},(r.goal?'Échéance':r.time)+' · '+statuses[r.status]+' · '+origins[r.source])),
        icon('chevron')));
      const info=state.future?'Seules les activités à venir sont affichées.':
        'Respect pondéré par activité. À temps 100 %, rattrapé 75 %, manqué 0 %. Les échéances liées à des séances ne comptent pas deux fois.';
      const first=periods.some(r=>r.start<=today&&today<r.end)?today:periods[0].start;
      PV.modal.open({title:periodLabel(periods),className:'bible-sheet',
        body:box('ag-inner pvstack',h('strong',{class:'gold'},caption(list,state.future,profile.calendarTime)),
          h('p',{class:'detail'},info),list.length?items:h('p',null,'Aucune activité pour cette sélection.'),
          button('cta',()=>openDay(first,true),'Ouvrir le planning',icon('chevron')))});
    }
    function applySelection(){
      const chosen=state.selected;
      dates.querySelectorAll('[data-cell]').forEach(el=>el.setAttribute('aria-pressed',String(chosen.has(cells[+el.dataset.cell].start))));
      dates.classList.toggle('multi',state.multi);
      const periods=chosen.size?[...chosen.values()].sort((a,b)=>a.start-b.start):cells;
      const list=chosen.size?all.filter(r=>periods.some(c=>r.day>=c.start&&r.day<c.end)):visible;
      summary.replaceChildren(chosen.size?periodLabel(periods):state.future?'Prévisions':'Respect',total);
      summary.onclick=()=>details(periods,list);
      total.textContent=caption(list,state.future,profile.calendarTime);
      const reset=button('diary-clear',()=>{clear();applySelection();},'Effacer');
      const action=!list.length&&!chosen.size
        ?button('diary-go',()=>openDay(today),'Mon planning',icon('chevron'))
        :button('diary-go',()=>details(periods,list),chosen.size?'Voir la sélection':'Voir la période',icon('chevron'));
      bottom.replaceChildren(chosen.size||state.multi?reset:button('diary-clear',()=>{state.multi=true;applySelection();},'Sélectionner'),action);
    }
    function tap(i){
      const cell=cells[i];
      if(state.multi){
        if(!state.selected.delete(cell.start))state.selected.set(cell.start,cell);
        applySelection();
      }else if(state.view==='day')openDay(cell.start);
      else details([cell],visible.filter(r=>r.day>=cell.start&&r.day<cell.end));
    }
    function paint(){
      cells=cellsFor(state.anchor,state.view);
      const first=cells[0].start,last=cells.at(-1).end;
      const ranges=[...state.selected.values()];
      const from=Math.min(first,...ranges.map(c=>c.start)),to=Math.max(last,...ranges.map(c=>c.end));
      all=[...A.sessions(from,to),...A.objectives(from,to)].filter(r=>
        (state.kind==='all'||state.kind===r.kind)&&(state.source==='all'||r.source===state.source)&&
        (state.future?r.day>=today&&r.status==='pending':r.day<=today)).sort((a,b)=>a.day-b.day||(a.time||'').localeCompare(b.time||''));
      visible=all.filter(r=>r.day>=first&&r.day<last);
      const names=state.future?nextNames:pastNames;
      const title=state.view==='year'?String(new Date(state.anchor).getFullYear()):capitalize(format(state.anchor,{month:'long',year:'numeric'}));
      const nav=delta=>h('button',{type:'button','aria-label':delta<0?'Période précédente':'Période suivante',
        onclick:()=>{state.anchor=month(state.anchor,delta*(state.view==='year'?12:1));paint();}},delta<0?'‹':'›');
      const viewButtons=['Jour','Semaine','Mois'].map((label,i)=>{
        const view=['day','week','year'][i];
        return h('button',{type:'button','aria-pressed':String(state.view===view),onclick:()=>{
          if(state.view===view||view!=='day'&&PV.passes?.allow(1)===false)return;clear();state.view=view;paint();
        }},label);
      });
      dates.dataset.view=state.view;
      dates.replaceChildren();
      if(state.view==='day'){
        dates.append(...['Lu','Ma','Me','Je','Ve','Sa','Di'].map(t=>h('small',null,t)));
        for(let i=0;i<daysBetween(monday(first),first);i++)dates.append(h('span'));
      }
      cells.forEach((c,i)=>{
        const here=c.start<=today&&today<c.end;
        const inactive=state.future?c.end<=today:c.start>today;
        const list=visible.filter(r=>r.day>=c.start&&r.day<c.end);
        const status=inactive?'off':mark(list,state.future,profile.calendarTime);
        const text=state.view==='day'?fmtDate(c.start):periodLabel([c]);
        dates.append(h('button',{type:'button',class:'diary-cell '+status,dataset:{cell:i,date:P.localDate(c.start)},
          'aria-label':text+' · '+names[status],'aria-current':here?'date':null,disabled:inactive,
          onclick:e=>{if(!suppress||e.detail===0)tap(i);}},
          h('span',null,c.label),c.sub?h('small',null,c.sub):null,h('b',{'aria-hidden':'true'},signs[status])));
      });
      const legend=state.future?(profile.calendarTime?.limit?['ok','some','busy']:['planned','free']):['ok','some','miss'];
      const daily=[...A.sessions(today,addDays(today,1)),...A.objectives(today,addDays(today,1))]
        .filter(r=>(state.kind==='all'||r.kind===state.kind)&&(state.source==='all'||r.source===state.source));
      const done=daily.filter(r=>r.status==='done').length;
      const heading=button('diary-head',()=>openDay(today),icon('calendar'),h('span',null,'Mon calendrier'),
        h('small',null,daily.length?done+'/'+daily.length+' ce jour':'Aujourd’hui'),icon('chevron'));
      heading.setAttribute('aria-label','Mon calendrier');
      const period=button('diary-title',()=>{state.anchor=month(today);clear();paint();},title);
      period.setAttribute('aria-label',title+' · Revenir à aujourd’hui');
      panel.replaceChildren(heading,box('diary-filters',filter('kind','Type d’activité',kinds),filter('source','Origine',{...origins,all:'Toutes origines'})),
        box('diary-controls',button('diary-toggle',()=>{if(!state.future&&PV.passes?.allow(1)===false)return;clear();state.future=!state.future;paint();},
          state.future?'À venir ⇄':'Historique ⇄'),...viewButtons),
        box('diary-nav',nav(-1),period,nav(1)),dates,
        box('diary-key',legend.map(s=>h('span',{class:s},signs[s]+' '+names[s])),
          state.future&&!profile.calendarTime?.limit?button('',budget,'Régler mon temps'):null),
        ...(state.future&&profile.calendarTime?.limit?[button('diary-budget',budget,profile.calendarTime.limit+' min disponibles par jour · Modifier')]:[]),
        summary,bottom);
      applySelection();
    }
    // Laisser défiler la page verticalement. Un appui long ou un balayage
    // horizontal démarre la sélection sans ouvrir la fiche sous le doigt.
    let gesture;
    dates.addEventListener('contextmenu',e=>e.preventDefault());
    dates.addEventListener('pointerdown',e=>{
      const el=e.target.closest('[data-cell]');
      if(!el||el.disabled||!e.isPrimary||e.button!==0)return;
      suppress=false;
      const start=+el.dataset.cell,cell=cells[start];
      const g={id:e.pointerId,start,x:e.clientX,y:e.clientY,base:new Map(state.selected),
        remove:state.selected.has(cell.start),wasMulti:state.multi};
      gesture=g;
      g.timer=setTimeout(()=>{
        if(gesture!==g||!panel.isConnected)return;
        suppress=true;
        state.multi=!g.wasMulti;
        if(state.multi)state.selected.set(cell.start,cell);
        applySelection();
      },450);
    });
    dates.addEventListener('pointermove',e=>{
      const g=gesture;
      if(!g||g.id!==e.pointerId)return;
      const dx=Math.abs(e.clientX-g.x),dy=Math.abs(e.clientY-g.y);
      if(!g.drag&&dx+dy<9)return;
      clearTimeout(g.timer);
      if(!g.drag&&!state.multi&&e.pointerType==='touch'&&dy>dx){
        gesture=null;suppress=true;return;
      }
      const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-cell]');
      if(!el||!dates.contains(el)||el.disabled)return;
      const i=+el.dataset.cell;
      if(g.last===i||(!g.drag&&g.start===i))return;
      if(!g.drag&&dates.hasPointerCapture?.(g.id)===false&&e.buttons)dates.setPointerCapture(g.id);
      g.drag=true;g.last=i;suppress=true;state.multi=true;
      state.selected=new Map(g.base);
      for(const c of cells.slice(Math.min(g.start,i),Math.max(g.start,i)+1)){
        if(g.remove)state.selected.delete(c.start);else state.selected.set(c.start,c);
      }
      applySelection();
    });
    const end=e=>{
      if(!gesture||e.pointerId!==gesture.id)return;
      clearTimeout(gesture.timer);
      if(e.type==='pointercancel'&&gesture.drag){
        state.selected=gesture.base;state.multi=gesture.wasMulti;applySelection();
      }
      gesture=null;
    };
    dates.addEventListener('pointerup',end);
    dates.addEventListener('pointercancel',end);
    dates.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!gesture?.drag)end(e);});
    paint();
    return panel;
  }
  PV.agendaGrid=grid;
})(window.PV);
