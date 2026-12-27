/* Une séance est rattachée à sa date prévue, y compris après un rattrapage. */
(function (PV) {
  'use strict';
  const {startOfDay,addDays}=PV.util;
  const P=PV.studyPlans, S=PV.study;
  const weights={memorize:25,reading:20,practice:15,meditation:15,review:15,test:5,challenge:5,journey:5};
  const games=['challenge','journey'];
  const today=()=>startOfDay(Date.now());
  function sessions(from,to,now=today()) {
    const rows=[];
    for(const task of S.data().tasks) {
      const excluded=new Set(task.skipped);
      function record(day,event) {
        const {title,kind,time,source}={...task,...event};
        const status=event ? (startOfDay(event.completedAt)>day?'late':'done') : day<now?'missed':'pending';
        rows.push({task,day,title,kind,time,source:source||'personal',status,event,
          value:({done:1,late:0.75,missed:0,pending:null})[status]});
      }
      for(const event of task.history||[]) {
        const day=startOfDay(event.dueAt);
        excluded.add(P.localDate(day));
        if(day>=from && day<to) record(day,event);
      }
      if(task.done) continue;
      let day=startOfDay(task.at);
      while(day<to) {
        if(day>=from && !excluded.has(P.localDate(day))) record(day);
        const next=P.nextOccurrence(task,day);
        if(next==null || next<=day) break;
        day=next;
      }
    }
    return rows.sort((a,b)=>a.day-b.day || a.time.localeCompare(b.time));
  }

  function objectives(from,to,ongoing=false) {
    const data=S.data(), rows=[];
    for(const goal of [...data.plans,...PV.store.engagements]) {
      const day=startOfDay(goal.end);
      if(!Number.isFinite(day) || day<from || (day>=to && (!ongoing || goal.start>=to))) continue;
      if((goal.archived || goal.status==='termine') && day>=today()) continue;
      const legacy=!!goal.passageIds;
      const p=legacy?PV.analytics.engagementProgress(goal):P.progress(goal);
      let done=legacy?p.mastered:p.done;
      if(legacy && day<today()) {
        const ids=new Set(goal.passageIds), mastered=new Set();
        for(const e of data.events.filter(e=>e.at<addDays(day,1)).sort((a,b)=>a.at-b.at)) {
          const id=e.passageId || data.passages[e.key]?.passageId;
          if(ids.has(id)) {
            if(e.type==='mastery_gain') mastered.add(id);
            if(e.type==='mastery_loss') mastered.delete(id);
          }
        }
        done=mastered.size;
      }
      const fraction=Math.min(1,done/Math.max(1,p.target));
      // Une échéance liée à des séances se consulte sans doubler leur poids.
      const linked=data.tasks.some(task=>task.planId===goal.id &&
        ((!task.done && task.at<addDays(day,1)) || task.history?.some(e=>e.dueAt<addDays(day,1))));
      const status=fraction===1?'done':day>=today()?'pending':done?'partial':'missed';
      rows.push({goal,legacy,day,done,target:p.target,kind:goal.kind||'memorize',
        title:goal.title||'Objectif de mémorisation',source:'personal',status,linked,
        value:linked || day>=today()?null:fraction});
    }
    return rows.sort((a,b)=>a.day-b.day);
  }

  function stats(rows) {
    const evaluated=rows.filter(r=>r.value!=null);
    const groups=Object.keys(weights).map(kind=>{
      const items=evaluated.filter(r=>r.kind===kind);
      return {kind,items,rate:items.reduce((sum,r)=>sum+r.value,0)/Math.max(1,items.length)};
    }).filter(g=>g.items.length);
    const gameCount=groups.filter(g=>games.includes(g.kind)).length;
    let total=0;
    for(const group of groups) {
      group.weight=weights[group.kind]/(games.includes(group.kind)?gameCount:1);
      total+=group.weight;
    }
    for(const group of groups) group.weight/=total;
    return {evaluated,groups,rate:total?groups.reduce((sum,g)=>sum+g.weight*g.rate,0):null};
  }

  function suggestions(day) {
    if(day<today()) return [];
    const occupied=sessions(day,addDays(day,1));
    const rows=Object.values(S.data().passages);
    const passage=PV.store.dueReviews()[0] || rows.find(r=>r.status==='weak');
    const pending=rows.find(r=>r.status==='pending');
    const candidates=[
      passage && {kind:'review',passage,title:'Réviser '+passage.ref},
      pending && {kind:'memorize',passage:pending,title:'Mémoriser '+pending.ref},
      {kind:'practice',title:'Faire une courte séance'},
      {kind:'reading',title:'Reprendre ma lecture'}
    ];
    return candidates.filter(c=>c && !occupied.some(r=>r.kind===c.kind));
  }

  // Une preuve datée ne valide qu’une séance du jour et du profil actif.
  function credit({id,at,kinds,keys=[],book,chapter,appointment}) {
    if(!id || !at || PV.sim || PV.store.isDemo() || !S.data().tasks.length) return;
    const day=startOfDay(at);
    if(day!==today() || S.data().tasks.some(t=>t.history?.some(e=>e.proof===id))) return;
    const due=appointment?.day??day;
    if(due>day) return;
    const rows=sessions(due,addDays(due,1));
    const match=rows.filter(({kind,task,event})=>{
      if(event || !kinds.includes(kind) || task.createdAt>at) return false;
      if(appointment && task.id!==appointment.taskId) return false;
      const goal=S.data().plans.find(p=>p.id===task.planId);
      if(goal && (goal.archived || due<goal.start || due>goal.end)) return false;
      if(goal?.keys?.length && !goal.keys.some(key=>keys.includes(key))) return false;
      if(goal?.ranges?.length && !goal.ranges.some(r=>book===r.book && chapter>=r.start && chapter<=r.end)) return false;
      if(goal?.weekdays?.length && !goal.weekdays.includes(new Date(at).getDay())) return false;
      if(goal?.windowOnly && goal.windowStart && goal.windowEnd) {
        const time=new Date(at).toTimeString().slice(0,5);
        if(goal.windowStart<=goal.windowEnd ? time<goal.windowStart || time>goal.windowEnd :
            time<goal.windowStart && time>goal.windowEnd) return false;
      }
      const p=task.passage;
      if(!p) return true;
      return kind==='reading'?Number(p.bookIndex||p.book)===book && Number(p.chapter)===chapter :
        keys.includes(p.key||S.gameKey(p));
    }).sort((a,b)=>Number(!!b.task.passage)-Number(!!a.task.passage))[0];
    if(match) return P.finishTask(match.task,at,due,id);
  }
  PV.store.subscribe((state,reason)=>{
    if(reason!=='session' || !state.bibleStudy) return;
    const s=state.sessions.at(-1);
    if(!s?.questions?.length || (!s.studyTest && !['defi','parcours'].includes(s.hub))) return;
    credit({id:s.id,at:s.at+(s.durationMs||0),kinds:[s.studyTest?'test':s.hub==='parcours'?'journey':'challenge'],
      keys:s.questions.map(q=>S.gameKey(PV.store.getPassage(q.passageId))).filter(Boolean)});
  });
  PV.agenda={sessions,objectives,stats,suggestions,credit,today};
})(window.PV);
