/* Défi Bonus Kids · Tirage, validation, score et profils de l’appareil. */
(function(PV){
  'use strict';
  const levels=['Découverte','Explorateur','Connaissance','Compréhension','Champion','Expert','Pro'];
  const bands=[['5–6 ans',1],['6–7 ans',2],['7–9 ans',3],['9–11 ans',4],['11–12 ans',5],['12–14 ans',6],['14–15 ans',7]];
  const phases=['Qualification','Demi-finale','Finale'];
  const formats={
    fast:{label:'Rapide',rounds:[5,3,2],thresholds:[3,2]},
    grand:{label:'Grand défi',rounds:[10,7,5],thresholds:[6,4]}
  };
  const labels={quiz:'Quiz express',tf:'Vrai ou faux',cloze:'Mot manquant',picture:'Image mystère',letters:'Anagramme',pairs:'Association'};
  const images={
    light:'Une lueur dorée éclaire un ciel sombre.', garden:'Des arbres et des fleurs entourent une rivière.',
    shepherd:'Un bâton recourbé près de deux moutons.', ark:'Un grand bateau en bois flotte sur l’eau.',
    dove:'Un petit oiseau blanc ouvre ses ailes.', rainbow:'Sept bandes de couleurs forment une courbe dans le ciel.',
    tower:'Une haute construction de briques monte au-dessus des collines.', coat:'Un vêtement à manches de plusieurs couleurs.',
    bush:'Des branches et des feuilles entourent une flamme.', sling:'Deux cordes retiennent une petite poche et un galet.',
    lion:'Un grand félin avec une crinière dorée.', fish:'Un animal à écailles, avec des nageoires.',
    star:'Une lumière brillante à cinq pointes dans le ciel.', manger:'Un bac en bois rempli de paille.',
    bread:'Des aliments dorés et ronds posés côte à côte.', olive:'Une branche aux feuilles fines avec de petits fruits.',
    ladder:'Deux montants reliés par des barreaux.', cup:'Un récipient doré avec une tige et un pied.',
    stones:'Trois galets posés au bord de l’eau.', well:'Un cercle de pierres avec un seau suspendu.',
    rock:'Un bloc gris posé sur le sol.', scepter:'Un bâton doré surmonté d’un ornement.',
    dog:'Un animal à longues oreilles tire la langue.'
  };
  const deck=window.PV_KIDS_DECK||[];
  const byId=new Map(deck.map(card=>[card.id,card]));
  const normalize=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr')
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const shuffle=(values,rng)=>{
    const result=[...values];
    for(let i=result.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [result[i],result[j]]=[result[j],result[i]];
    }
    return result;
  };
  function mask(card){
    const fragments=card.evidence.match(/[\p{L}\p{N}]+/gu)||[];
    if(fragments.length>(card.level<=2?23:40)||normalize(card.answer).includes(' '))return null;
    const words=[...card.evidence.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
    const matches=words.filter(word=>normalize(word[0])===normalize(card.answer));
    if(matches.length!==1)return null;
    const [found]=matches;
    return [card.evidence.slice(0,found.index),card.evidence.slice(found.index+found[0].length)];
  }
  const gapById=new Map(deck.map(card=>[card.id,mask(card)]));
  function lettersFor(card){
    const letters=Array.from(card.answer.toLocaleUpperCase('fr'));
    const limit=card.level<=2?5:8;
    return letters.length>=3&&letters.length<=limit&&letters.every(letter=>/\p{L}/u.test(letter))&&
      new Set(letters.map(normalize)).size>1?letters:null;
  }
  function optionsFor(card,rng){
    const count=card.level===1?2:card.level===2?3:4;
    return shuffle([card.answer,...shuffle(card.choices,rng).slice(0,count-1)],rng);
  }
  function matches(card,kind){
    if(kind==='picture')return !!images[card.image];
    if(kind==='cloze')return !!gapById.get(card.id);
    if(kind==='letters')return !!lettersFor(card);
    return true;
  }
  function question(kind,card,pair,rng){
    const base={kind,cards:pair?[card,pair]:[card],prompt:card.question,
      options:optionsFor(card,rng),correct:card.answer};
    if(kind==='tf'){
      const trueStatement=rng()<.5;
      return {...base,statement:trueStatement?card.answer:shuffle(card.choices,rng)[0],
        options:['Vrai','Faux'],correct:trueStatement?'Vrai':'Faux'};
    }
    if(kind==='cloze')return {...base,prompt:'Retrouve le mot de la citation.',gap:gapById.get(card.id)};
    if(kind==='picture')return {...base,image:card.image};
    if(kind==='letters'){
      const letters=lettersFor(card);
      let shuffled=shuffle(letters,rng);
      if(shuffled.join('')===letters.join('')){
        const different=letters.findIndex(letter=>letter!==letters[0]);
        [shuffled[0],shuffled[different]]=[shuffled[different],shuffled[0]];
      }
      return {...base,letters:shuffled};
    }
    if(kind==='pairs')return {...base,prompt:'Associe chaque question à sa réponse.',
      options:shuffle([card.answer,pair.answer],rng),correct:[card.answer,pair.answer]};
    return base;
  }
  function draw(level,format,rng=Math.random){
    const available=shuffle(deck.filter(card=>card.level===level),rng);
    const total=formats[format].rounds.reduce((sum,n)=>sum+n,0);
    if(available.length<total+2)return null;
    const pattern=['quiz','picture','tf','cloze','quiz','pairs','letters','tf','cloze','quiz'];
    const reserved=new Map();
    // Protéger les formats dont le vivier est plus petit avant le tirage des quiz.
    for(const [index,kind] of [[1,'picture'],[6,'letters'],[3,'cloze']]){
      const position=available.findIndex(card=>matches(card,kind)&&
        ![...reserved.values()].some(selected=>normalize(selected.answer)===normalize(card.answer)));
      if(position>=0)reserved.set(index,available.splice(position,1)[0]);
    }
    const scheduled=[];
    const usedAnswers=new Set();
    for(let index=0;index<total;index++){
      let kind=pattern[index]||shuffle(['quiz','tf','cloze','letters','picture'],rng).find(item=>
        item!==scheduled[index-1]?.kind||item!==scheduled[index-2]?.kind);
      let card=reserved.get(index);
      reserved.delete(index);
      const unused=item=>!usedAnswers.has(normalize(item.answer))&&
        ![...reserved.values()].some(selected=>normalize(selected.answer)===normalize(item.answer));
      if(!card){
        let position=available.findIndex(item=>unused(item)&&matches(item,kind));
        if(position<0){
          kind='quiz';
          position=available.findIndex(unused);
          if(position<0)return null;
          if(scheduled[index-1]?.kind===kind&&scheduled[index-2]?.kind===kind)kind='tf';
        }
        [card]=available.splice(position,1);
      }
      let pair;
      if(kind==='pairs'){
        const position=available.findIndex(item=>normalize(item.answer)!==normalize(card.answer)&&
          unused(item)&&item.question!==card.question);
        if(position<0)kind='quiz';
        else {
          [pair]=available.splice(position,1);
          usedAnswers.add(normalize(pair.answer));
        }
      }
      usedAnswers.add(normalize(card.answer));
      scheduled.push(question(kind,card,pair,rng));
    }
    return scheduled;
  }
  function create(profile,level,format,timed,rng=Math.random){
    const currentFormat=formats[format];
    if(!currentFormat||!levels[level-1])return null;
    const questions=draw(level,format,rng);
    if(!questions)return null;
    const duration=timed?(level<=2?45:level<=4?40:35):0;
    return {id:PV.util.uid('kids'),profileId:profile.id,level,format,questions,duration,
      quickBonus:!!duration&&level>=3&&profile.band>=3&&profile.fastBonus,round:0,cursor:0,
      score:0,streak:0,bestStreak:0,entries:[],rounds:[],at:Date.now(),status:'question'};
  }
  function isCorrect(question,answer){
    if(question.kind==='pairs')return Array.isArray(answer)&&answer.length===2&&
      question.correct.every((expected,i)=>normalize(expected)===normalize(answer[i]));
    return normalize(question.correct)===normalize(answer);
  }
  function answer(run,value,{remaining=0,timeout=false}={}){
    if(run.status!=='question')return null;
    const item=run.questions[run.cursor];
    const correct=!timeout&&isCorrect(item,value);
    run.streak=correct?run.streak+1:0;
    run.bestStreak=Math.max(run.bestStreak,run.streak);
    const base=correct?100:0;
    const speed=correct&&run.quickBonus?Math.max(0,Math.min(20,Math.floor(20*remaining/(run.duration*1000)))):0;
    const series=correct&&run.streak%3===0?30:0;
    const results=item.kind==='pairs'?item.correct.map((word,i)=>!timeout&&Array.isArray(value)&&normalize(value[i])===normalize(word)):null;
    const entry={ids:item.cards.map(card=>card.id),round:run.round,mechanic:item.kind,correct,results,base,speed,series,timeout};
    run.entries.push(entry);
    run.score+=base+speed+series;
    run.status='feedback';
    return entry;
  }
  function sum(entries,field){return entries.reduce((total,entry)=>total+entry[field],0);}
  function next(run){
    if(run.kind==='revision'&&run.status==='feedback'){
      run.cursor++;
      run.status=run.cursor<run.questions.length?'question':'report';
      return;
    }
    if(run.status==='feedback'){
      const format=formats[run.format];
      const entries=run.entries.filter(entry=>entry.round===run.round);
      if(entries.length<format.rounds[run.round]){
        run.cursor++;
        run.status='question';
        return;
      }
      const correct=entries.filter(entry=>entry.correct).length;
      const target=format.thresholds[run.round]||0;
      run.rounds.push({index:run.round,correct,target,questions:entries.length,
        points:sum(entries,'base')+sum(entries,'speed')+sum(entries,'series'),qualified:correct>=target});
      run.status='round';
    } else if(run.status==='round'){
      const round=run.rounds.at(-1);
      if(!round.qualified||run.round===2)run.status='report';
      else {
        run.round++;
        run.cursor++;
        run.status='question';
      }
    }
  }
  function report(run){
    return {id:run.id,at:run.at,level:run.level,format:run.format,score:run.score,bestStreak:run.bestStreak,
      correct:run.entries.filter(entry=>entry.correct).length,champion:run.rounds.length===3&&run.rounds.at(-1).qualified,
      limitReached:!!run.limitReached,kind:run.kind||'parcours',placement:run.placement,
      rounds:run.rounds,entries:run.entries};
  }
  function review(profile,cards){
    return {id:PV.util.uid('kids'),profileId:profile.id,level:progress(profile).level,format:'fast',kind:'revision',
      questions:cards.map(card=>question('quiz',card,null,Math.random)),duration:0,round:0,cursor:0,score:0,
      streak:0,bestStreak:0,entries:[],rounds:[],at:Date.now(),status:'question'};
  }
  function difficulties(profile){
    const stats=new Map();
    for(const session of [...profile.history].reverse())for(const entry of session.entries){
      if(entry.unseen)continue;
      entry.ids.forEach((id,index)=>{
        const card=byId.get(id);
        if(!card)return;
        const data=stats.get(id)||{card,seen:0,errors:0,timeouts:0,unknown:0,streak:0,lastError:0,attempts:[]};
        const result=entry.timeout?'Temps écoulé':entry.ids.length>1&&!entry.correct&&!entry.results?'Association à revoir':
          (entry.results?.[index]??entry.correct)?'Réussite':'Erreur';
        data.seen++;
        if(result==='Temps écoulé')data.timeouts++;
        if(result==='Association à revoir')data.unknown++;
        if(result==='Erreur')data.errors++;
        if(result!=='Réussite')data.lastError=session.at;
        data.streak=result==='Réussite'?data.streak+1:0;
        data.attempts.unshift({at:session.at,result});
        stats.set(id,data);
      });
    }
    return [...stats.values()].filter(data=>data.errors+data.timeouts+data.unknown>0).sort((a,b)=>
      Number(a.streak>=2)-Number(b.streak>=2)||b.errors-a.errors||b.lastError-a.lastError);
  }

  function progress(profile){
    return profile.progress||{level:Math.min(7,Math.max(1,Number(profile.level)||1)),streak:0};
  }
  function updateProgress(profile,result){
    const current=progress(profile);
    if(result.kind!=='parcours'||result.level!==current.level||result.limitReached||!result.entries.length)return;
    const percent=result.correct*100/result.entries.length;
    const direction=percent>=70&&current.level<7?1:percent<40&&current.level>1?-1:0;
    const streak=direction===0?0:Math.sign(current.streak)===direction?current.streak+direction:direction;
    const level=Math.abs(streak)>=2?current.level+direction:current.level;
    profile.progress={level,streak:level===current.level?streak:0};
    result.levelChange=level-current.level;
    result.currentLevel=level;
  }

  function createMatch(players,level,format,timed){
    if(players.length<2||players.length>8)return null;
    const contestants=[];
    for(const player of players){
      const attempt=create({...player,fastBonus:false},level,format,timed);
      if(!attempt)return null;
      attempt.kind='defi';
      contestants.push({player,attempt});
    }
    return {contestants,active:contestants,rounds:[],turn:0,cursor:0,round:0,status:'launch',level,format,timed};
  }
  function rank(active,round){
    return active.map(({player,attempt})=>{
      const entries=attempt.entries.filter(entry=>entry.round===round);
      return {player,points:sum(entries,'base')+sum(entries,'series'),total:attempt.score,
        correct:entries.filter(entry=>entry.correct).length};
    }).sort((a,b)=>b.total-a.total||b.points-a.points);
  }
  function advanceMatch(match){
    if(match.status==='launch'||match.status==='phase'){
      match.status='handoff';
      return;
    }
    if(match.status==='handoff'){
      const {attempt}=match.active[match.turn];
      Object.assign(attempt,{round:match.round,cursor:match.cursor,status:'question'});
      match.status='play';
      return;
    }
    if(match.status==='play'){
      if(match.active[match.turn].attempt.status!=='feedback')return;
      if(++match.turn<match.active.length){match.status='handoff';return;}
      match.turn=0;
      const nextCursor=++match.cursor;
      const end=formats[match.format].rounds.slice(0,match.round+1).reduce((total,count)=>total+count,0);
      if(nextCursor<end){match.status='handoff';return;}
      const rows=rank(match.active,match.round);
      const quota=match.round===0?Math.min(rows.length,4):2;
      const cutoff=rows[quota-1];
      const qualified=match.round===2?[]:rows.filter(row=>row.total>cutoff.total||
        (row.total===cutoff.total&&row.points>=cutoff.points)).map(row=>row.player.id);
      for(const row of rows){
        const entry=match.active.find(item=>item.player.id===row.player.id);
        entry.attempt.rounds.push({index:match.round,points:row.points,correct:row.correct,
          questions:formats[match.format].rounds[match.round],qualified:qualified.includes(row.player.id)});
      }
      match.rounds.push({rows,qualified});
      match.status='round';
      return;
    }
    if(match.status==='round'){
      if(match.round===2){match.status='report';return;}
      const qualified=match.rounds.at(-1).qualified;
      match.active=match.active.filter(entry=>qualified.includes(entry.player.id));
      match.round++;
      match.status='phase';
    }
  }

  const storageKey=()=> 'pv.kids.v1.'+(PV.online?.account?.id||'device');
  function read(key=storageKey()){
    const raw=localStorage.getItem(key);
    return raw?JSON.parse(raw):{pin:null,current:null,profiles:[],drafts:[]};
  }
  function write(value,key=storageKey()){localStorage.setItem(key,JSON.stringify(value));}
  const hex=bytes=>Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
  async function pinHash(code,salt){
    const data=new TextEncoder().encode(code);
    const key=await crypto.subtle.importKey('raw',data,'PBKDF2',false,['deriveBits']);
    const bytes=new TextEncoder().encode(salt);
    return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes,iterations:120000},key,256)));
  }
  async function protect(code,key=storageKey()){
    const state=read(key);
    if(state.pin)return false;
    const salt=hex(crypto.getRandomValues(new Uint8Array(16)));
    const hash=await pinHash(code,salt);
    const current=read(key);
    if(current.pin)return false;
    current.pin={salt,hash};
    write(current,key);
    return true;
  }
  async function verify(code,state=read()){
    return state.pin?await pinHash(code,state.pin.salt)===state.pin.hash:false;
  }
  function saveMany(runs,key){
    const state=read(key);
    let saved=false,changed=false;
    for(const run of runs){
      const profile=state.profiles.find(item=>item.id===run.profileId);
      if(!profile)continue;
      saved=true;
      if(profile.history.some(item=>item.id===run.id))continue;
      const result=report(run);
      updateProgress(profile,result);
      profile.history.unshift(result);
      changed=true;
    }
    if(changed)write(state,key);
    return saved;
  }
  const save=(run,key)=>saveMany([run],key);
  PV.kidsEngine={levels,bands,phases,formats,labels,images,byId,deck,draw,create,answer,next,report,progress,review,difficulties,
    createMatch,advanceMatch,storageKey,read,write,protect,verify,save,saveMany};
})(window.PV=window.PV||{});
