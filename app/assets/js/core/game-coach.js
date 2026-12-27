(function (PV) {
  'use strict';
  const {h,icon}=PV.util;
  const categories=[
    ['success','Réussites'],['stars','Score, étoiles et tribus'],['turns','Tours et classement'],
    ['time','Temps'],['progress','Progression et régularité'],['review','Conseils de révision'],
    ['plan','Plan et feuille de route']
  ];
  const enabled=id=>PV.store.state.prefs['coachCategory.'+id]!==false &&
    (!['plan','progress','review'].includes(id)||!PV.passes||PV.passes.native()||PV.passes.state().tier>0);
  const number=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:1});
  const points=n=>number(n)+' point'+(n===1?'':'s');
  const stars=n=>n+' étoile'+(n===1?'':'s');
  const event=(category,key,priority,...lines)=>({category,key,priority,lines});
  const perMatch=new WeakMap();
  let recent=[];
  let narration=null;
  let caption=null;
  let clearCaption;
  function history(session) {
    if(!perMatch.has(session))perMatch.set(session,{seen:new Set(),live:0,lastAt:-Infinity,cursor:-1});
    return perMatch.get(session);
  }
  function choose(events) {
    const available=events.filter(item=>item && enabled(item.category)).sort((a,b)=>b.priority-a.priority);
    if(!available.length)return null;
    const lead=available[0];
    const close=available.filter(item=>item.priority>=lead.priority-5);
    return Math.random()<.84?lead:close[Math.floor(Math.random()*close.length)];
  }
  function wording(item) {
    const fresh=item.lines.filter(line=>!recent.includes(line));
    const alternatives=item.lines.filter(line=>line!==recent.at(-1));
    const pool=fresh.length?fresh:alternatives.length?alternatives:item.lines;
    const line=pool[Math.floor(Math.random()*pool.length)];
    recent=recent.slice(-19).concat(line);
    return line;
  }
  function afterVoice(done) {
    if(narration)narration.done.push(done);
    else done();
  }
  function speak(line,done=()=>{}) {
    const prefs=PV.store.state.prefs;
    if(!prefs.gameCoach||prefs.quietGame||narration||PV.voice.busy()){done();return false;}
    PV.ui.stopGameSound?.();
    const task={done:[done],startTimer:null};
    narration=task;
    const finish=()=>{
      if(narration!==task)return;
      narration=null;
      clearTimeout(task.startTimer);
      task.done.forEach(callback=>callback());
    };
    const started=PV.voice.speak(line,{volume:Number(prefs.coachVolume??.75),
      rate:prefs.gameVoice==='dynamic'?1.12:prefs.gameVoice==='calm'?.93:1.03,
      onStart:()=>clearTimeout(task.startTimer),onFinish:finish});
    if(!started)finish();
    else if(narration===task)task.startTimer=setTimeout(()=>{
      if(narration===task)PV.voice.stopSpeaking();
    },2800);
    return started;
  }
  function announce(item,target,{live=false,silent=false,done=()=>{}}={}) {
    if(!item||!target?.isConnected){done();return false;}
    const prefs=PV.store.state.prefs;
    if(prefs.gameCaptions===false && (silent||!prefs.gameCoach||prefs.quietGame)){done();return false;}
    const line=wording(item);
    if(prefs.gameCaptions!==false){
      clearTimeout(clearCaption);
      caption?.remove();
      const current=h('p',{class:'coach-line'+(live?' coach-live':''),role:'status'},line);
      caption=current;
      target.append(current);
      clearCaption=setTimeout(()=>current.remove(),live?3100:4900);
    }
    if(silent)done();
    else if(!live&&prefs.gameCaptions!==false&&(!prefs.gameCoach||prefs.quietGame)){
      setTimeout(done,Math.max(1250,Math.min(2300,line.split(/\s+/).length*155)));
    }
    else speak(line,done);
    return true;
  }
  function focusPlan() {
    const study=PV.study.data();
    const alerted=Object.values(study.passages).filter(row=>Object.keys(row.alerts||{}).length)
      .map(row=>PV.store.getPassage(row.passageId)).filter(Boolean);
    const due=[...new Map(alerted.concat(PV.store.dueReviews()).map(item=>[item.id,item])).values()];
    const engagement=PV.store.activeEngagement();
    const plan=study.plans.filter(item=>!item.archived&&item.kind==='memorize')
      .sort((a,b)=>a.end-b.end).find(item=>{
        const progress=PV.studyPlans.progress(item);
        return !progress.ended&&progress.left>0;
      });
    return {due,engagement,plan};
  }
  function intro(session,target,done) {
    if(!session||session.simulated||session.learning||session.studyTest){done();return;}
    const state=history(session);
    const player=PV.sessionEngine.currentPlayer(session);
    const turn=PV.sessionEngine.currentTurn(session);
    const key='start:'+session.cursor;
    if(state.seen.has(key)){done();return;}
    state.seen.add(key);
    if(session.mode==='amis'){
      const rounds=PV.sessionEngine.questionInfo(session);
      announce(choose([
        event('turns',key,80,player.name+', à toi.', 'À '+player.name+' de jouer.',
          rounds.no===1?player.name+' ouvre son jeu.':'À toi, '+player.name+'.')
      ]),target,{done});
      return;
    }
    if(session.cursor!==0){done();return;}
    const candidates=[];
    if(session.parcours){
      const {remaining,next}=PV.tribes.progressToNext(PV.store.tribesState(session.track));
      if(next&&remaining)candidates.push(event('stars','tribe',remaining<=3?90:66,
        'Il te manque '+stars(remaining)+' pour rejoindre '+next.name+'.',
        next.name+' est à '+stars(remaining)+'.', 'Objectif '+next.name+' : encore '+stars(remaining)+'.'));
    }
    const {due,engagement,plan}=focusPlan();
    const ids=new Set(session.turns.map(entry=>entry.question.passageId));
    const dueInGame=due.filter(item=>ids.has(item.id));
    if(dueInGame.length)candidates.push(event('plan','roadmap',67,
      'Des passages de ta feuille de route reviennent dans cette partie.',
      'Cette partie retrouve des passages prévus dans tes révisions.'));
    const planKeys=new Set([...ids].map(id=>PV.store.getPassage(id)).filter(Boolean).map(passage=>PV.study.gameKey(passage)));
    if((engagement&&(engagement.id===session.engagementId||engagement.passageIds?.some(id=>ids.has(id))))||
      plan?.keys?.some(key=>planKeys.has(key)))
      candidates.push(event('plan','commitment',68,'Cette partie reprend des passages de ton engagement.',
        'Retrouve aujourd’hui des passages de ton objectif de mémorisation.'));
    const week=new Set(PV.store.sessions.filter(item=>item.at>=Date.now()-7*86400000)
      .map(item=>PV.studyPlans.localDate(item.at))).size;
    if(week>=2)candidates.push(event('progress','frequency',55,
      week+' jours de pratique sur les sept derniers.', 'Tu t’es entraîné '+week+' jours ces sept derniers jours.'));
    if(!session.parcours)candidates.push(event('turns','solo',60, 'À toi de jouer.', 'Le Défi commence.',
      turn?.question.kind==='passage-choice'?'Place à la reconnaissance des passages.':'Prends tes repères.'));
    const selected=choose(candidates);
    if(selected)state.seen.add(selected.key);
    announce(selected,target,{done});
  }
  const starThresholds=[40,70,90];
  function starOpportunity(score,remaining,partial=0,possible=10) {
    const target=starThresholds.find(value=>value>score);
    const maximum=score+(Math.max(0,remaining-1)*10+Math.max(0,possible-partial))*2;
    if(!target||target>maximum+1e-8)return null;
    return {target,gap:Math.round((target-score)*10)/10,index:starThresholds.indexOf(target)+1};
  }
  function candidatesForPlay(session,left) {
    const events=[];
    const remaining=session.turns.length-session.cursor;
    const player=PV.sessionEngine.currentPlayer(session);
    if(!player||remaining<=0)return events;
    const state=history(session);
    if(Number.isFinite(left)&&left<=10&&left>=5){
      events.push(event('time','time',100,
        left===10?'Dix secondes.':left+' secondes.', 'Encore '+left+' secondes.',
        left===10?'Dernières dix secondes.':'Il reste '+left+' secondes.'));
      return events;
    }
    if(session.parcours){
      const partial=PV.quiz?.partialPoints(session)||{earned:0,possible:10};
      const score=Math.round((player.score+partial.earned)*20)/10;
      const opportunity=starOpportunity(score,remaining,partial.earned,partial.possible);
      if(opportunity&&opportunity.gap<=6){
        const {index,gap,target}=opportunity;
        const stage=['','la première étoile','la deuxième étoile','la troisième étoile'][index];
        events.push(event('stars','near:'+target,86,'Encore '+points(gap)+' pour '+stage+'.',
          stage[0].toUpperCase()+stage.slice(1)+' est à '+points(gap)+'.',points(gap)+' pour passer les '+target+'.'));
      }
      const previous=state.score??0;
      const reached=starThresholds.filter(mark=>previous<mark&&score>=mark).at(-1);
      if(reached)state.pendingStar=reached;
      state.score=score;
      if(state.pendingStar){
        const mark=state.pendingStar;
        events.push(event('stars','met:'+mark,81,'Le seuil des '+mark+' est franchi.',
          'Tu viens de passer les '+mark+' points.', 'Cap des '+mark+' points passé.'));
      }
    } else if(session.players.length>1) {
      const phase=PV.sessionEngine.currentPhase(session);
      const peers=session.players.filter(entry=>phase?.turns.some(turn=>turn.playerId===entry.id));
      const answers=peers.map(entry=>session.results.filter(result=>result.playerId===entry.id&&result.turn.phaseId===phase?.id).length);
      if(peers.length>=2&&answers[0]>0&&answers.every(count=>count===answers[0])&&(!phase.finalists||session.finalStarted)){
        const [first,second]=peers.slice().sort((a,b)=>b.score-a.score);
        const gap=Math.round((first.score-second.score)*10)/10;
        const last=peers.every(entry=>session.turns.slice(session.cursor).filter(turn=>turn.playerId===entry.id).length===1);
        if(gap<=3)events.push(event('turns','rank:'+phase.id+':'+gap,last?88:78,
          gap?points(gap)+' séparent les deux premiers.': 'Égalité en tête.',
          gap?first.name+' mène de '+points(gap)+'.':first.name+' et '+second.name+' sont à égalité.',
          last?(gap?'Une réponse chacun pour décider.':'Égalité avant la dernière question.'):gap?'Le classement se resserre.':'Personne ne se détache.'));
      }
    } else {
      const comparable=PV.store.sessions.filter(item=>item.hub===session.hub&&item.level===session.level&&
        item.mode===session.mode&&item.gameMode===session.gameMode&&item.format===session.format&&item.questions?.length===session.turns.length);
      const best=Math.max(0,...comparable.map(item=>item.players?.[0]?.score||0));
      if(best&&player.score>best)events.push(event('progress','personal-best',85,
        'Tu viens de dépasser ton meilleur score sur ce format.', 'Nouveau meilleur score sur ce format.'));
    }
    const streak=session.combo?.[player.id]||0;
    if(streak>=2&&session.players.length===1)events.push(event('success','streak:'+streak,72,
      streak+' bonnes réponses de suite.', 'Série de '+streak+' réponses à 9 sur 10 ou plus.',
      'Ça s’enchaîne : '+streak+' bonnes réponses.'));
    if(remaining===1&&session.players.length===1)events.push(event('turns','last',65,
      'Une réponse encore.', 'Place à la dernière question.', 'Dernier passage de la partie.'));
    return events;
  }
  function live(session,target,left,{silent=false}={}) {
    if(!session||session.simulated||session.learning||session.studyTest||document.hidden||
      (!silent&&(narration||PV.voice.busy()))||PV.modal.stack.some(entry=>!entry.element.classList.contains('game-choice-sheet')))return;
    const state=history(session);
    const prefs=PV.store.state.prefs;
    const rare=prefs.coachFrequency==='rare';
    const max=rare?1:session.turns.length<=5?2:Math.min(4,Math.ceil(session.turns.length/4));
    const urgent=Number.isFinite(left)&&left<=10;
    const interval=prefs.coachFrequency==='often'?7400:11000;
    if(state.live>=max||(!urgent&&state.live>=max-1&&session.timerMs&&enabled('time')&&!state.seen.has('time'))||
      (!urgent&&(state.cursor===session.cursor||performance.now()-state.lastAt<interval)))return;
    const selected=choose(candidatesForPlay(session,left).filter(item=>!state.seen.has(item.key)));
    if(announce(selected,target,{live:true,silent})){
      state.seen.add(selected.key);
      state.live++;
      state.lastAt=performance.now();
      state.cursor=session.cursor;
    }
  }
  function reaction(session,{score,recovered,streak}) {
    if(session.simulated||session.learning||session.studyTest||!enabled('success')||
      (!recovered&&(score<9||streak<3)))return null;
    const state=history(session);
    if(state.seen.has('voice-reaction')||performance.now()-state.lastAt<8500)return null;
    return (word,done)=>{
      if(!speak(word,done))return false;
      state.seen.add('voice-reaction');
      state.lastAt=performance.now();
      return true;
    };
  }
  function recommendation(questions) {
    const review=questions.filter(q=>q.score<8&&!q.detail?.timedOut);
    const singleSkill=review.filter(q=>q.bySkill?.book&&!q.bySkill.chapter);
    const verse=review.filter(q=>q.bySkill?.chapter&&!q.bySkill.start);
    const order=review.filter(q=>q.detail?.game==='mots'&&q.detail.orderPenalty>0);
    const words=questions.filter(q=>q.detail?.game==='mots'&&q.score>=9);
    const refs=questions.filter(q=>q.detail?.game==='blocs'&&q.score>=9);
    if(enabled('review')){
      const skills=[
        [singleSkill,['Revois le chapitre. Cache la référence et retrouve le livre, puis le chapitre.',
          'Le livre est bien identifié. Relis le texte, puis retrouve le chapitre de mémoire.']],
        [verse,['Associe le numéro du verset à un mot marquant du passage.',
          'Revois le numéro du verset en gardant le chapitre comme repère.']],
        [order,['Relis la phrase, puis redis les mots dans leur ordre.',
          'Récite la phrase entière, puis retrouve ses mots dans l’ordre.']]
      ].sort((a,b)=>b[0].length-a[0].length);
      if(skills[0][0].length)return {item:event('review','skill',90,...skills[0][1]),ids:idsFor(skills[0][0])};
      if(review.length)return {item:event('review','review',80,
        'Relis ces passages, puis essaie de les restituer de mémoire.',
        'Reprends ces passages et refais un essai après avoir caché la réponse.'),ids:idsFor(review)};
      if(words.length&&refs.length)return {item:event('review','voice',76,
        'Essaie maintenant de réciter un des passages réussis en dictée dans Défi.',
        'Pour aller plus loin, choisis un passage réussi et essaie de le réciter en dictée.'),path:'/defi',label:'Ouvrir Défi'};
    }
    if(enabled('plan')){
      const {due,engagement,plan}=focusPlan();
      if(due.length)return {item:event('plan','due',75,
        'Reprends un passage prévu dans ta feuille de route.',
        'Ta prochaine étape : un passage à réviser dans ta feuille de route.'),
        ids:[due[0].id],label:'Revoir le passage prévu'};
      if(engagement||plan)return {item:event('plan','plan',70,
        'Reprends ton objectif de mémorisation dans Mes engagements.',
        'Un prochain passage t’attend dans ton engagement de mémorisation.'),path:'/bible/engagements',label:'Voir mes engagements'};
    }
    return null;
  }
  function idsFor(items) { return [...new Set(items.map(q=>q.passageId).filter(Boolean))].slice(0,2); }
  function showNext(next) {
    const passages=(next.ids||[]).map(id=>PV.store.getPassage(id)).filter(Boolean);
    if(next.path){PV.router.go(next.path);return;}
    if(passages.length===1){PV.passageSheet.open(passages[0],{origin:'rapport'});return;}
    if(!passages.length)return;
    PV.modal.open({title:'Passages à revoir',placement:'bottom',body:h('div',{class:'bible-list'},
      passages.map(p=>h('button',{type:'button',class:'bible-result',onclick:()=>PV.passageSheet.open(p,{origin:'rapport'})},
        h('strong',null,p.ref),h('small',null,p.excerpt||p.text))))});
  }
  function report(record,{result,session}={}) {
    if(!record||session?.simulated)return null;
    const solo=record.players?.length<=1;
    const mine=solo?(record.questions||[]):(record.questions||[]).filter(q=>q.playerId===record.players[0]?.id);
    const next=recommendation(mine);
    const line=next?wording(next.item):null;
    const ranked=record.players?.slice().sort((a,b)=>b.score-a.score)||[];
    const comparison=enabled('progress')&&solo?recentProgress(record,mine):null;
    const ending=result&&enabled('stars')?(result.promotion.happened?result.promotion.tribe+' débloquée !':
      result.stars?stars(result.stars)+' gagnée'+(result.stars===1?'':'s')+'.':
      result.demotion.happened?'Retour chez '+result.demotion.tribe+'.':
      result.scorePenalty?'Le solde baisse de '+stars(result.scorePenalty)+'.':'Solde d’étoiles inchangé.'):
      ranked.length>1&&enabled('turns')?(ranked[0].score>ranked[1].score?ranked[0].name+' remporte le Défi.':'Ce Défi se termine à égalité.'):null;
    const recap=ending||comparison;
    if(!line&&!recap)return null;
    return {node:next?h('section',{class:'panel coach-report'},
      h('h3',null,icon('bulb'),'Ma prochaine action'),h('p',null,line),
      h('button',{type:'button',class:'btn btn-ghost btn-sm',onclick:()=>showNext(next)},
        next.label||(next.ids.length===1?'Revoir le passage':'Revoir ces passages'))):
      recap?h('p',{class:'coach-line'},recap):null,
    read:()=>speak([recap,line].filter(Boolean).join(' '))};
  }
  function recentProgress(record,questions) {
    const baseline=PV.store.sessions.filter(item=>item.id!==record.id&&item.at<record.at&&
      item.hub===record.hub&&item.gameMode===record.gameMode&&item.format===record.format&&
      item.level===record.level&&item.mode===record.mode).sort((a,b)=>b.at-a.at).slice(0,3);
    const current=questions.filter(item=>item.type==='reference');
    const prior=baseline.flatMap(item=>(item.questions||[]).filter(q=>q.type==='reference'));
    if(baseline.length<2||current.length<2||prior.length<4)return null;
    const mean=list=>list.reduce((sum,item)=>sum+item.score,0)/list.length;
    if(mean(current)<mean(prior)+1)return null;
    return wording(event('progress','reference-gain',70,
      'Tes références sont plus précises que dans tes dernières parties comparables.',
      'Tu as marqué davantage de points sur les références que récemment.'));
  }
  PV.gameCoach={categories,enabled,intro,live,reaction,report,afterVoice,starOpportunity};
})(window.PV=window.PV||{});
