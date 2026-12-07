import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const storage=new Map();
const env=createContext({console,Date,Math,crypto:globalThis.crypto,TextEncoder,Intl,
  localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)}});
env.window=env;
for(const file of ['core/util','data/kids-deck','engine/kids']){
  runInContext(readFileSync(new URL('../assets/js/'+file+'.js',import.meta.url),'utf8'),env);
}
const kids=env.PV.kidsEngine;
const player={id:'child-a',band:4,fastBonus:true};
const profileB={id:'child-b',band:2,fastBonus:true};
const correct=item=>item.correct;
const norm=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
assert.equal(kids.deck.length,203);
assert.ok(Object.keys(kids.images).every(name=>existsSync(new URL('../assets/img/kids/'+name+'.webp',import.meta.url))));

for(let level=1;level<=7;level++)for(const format of ['fast','grand'])for(let seed=1;seed<=12;seed++){
  const run=kids.create(player,level,format,true,env.PV.util.rng(seed*85333));
  assert.ok(run,'niveau '+level+' / '+format+' / '+seed);
  const cards=run.questions.flatMap(item=>item.cards);
  assert.equal(new Set(cards.map(item=>item.id)).size,cards.length);
  assert.equal(new Set(cards.map(item=>norm(item.answer))).size,cards.length);
  assert.ok(cards.every(item=>item.level===level));
  assert.ok(run.questions.every((item,i,items)=>i<2||item.kind!==items[i-1].kind||item.kind!==items[i-2].kind));
  assert.equal(new Set(run.questions.map(item=>item.kind)).size,6);
  while(run.status!=='report'){
    if(run.status==='question'){
      const guess=correct(run.questions[run.cursor]);
      assert.ok(kids.answer(run,guess,{remaining:run.duration*1000}).correct);
      assert.equal(kids.answer(run,guess),null,'une seule réponse par écran');
    }
    kids.next(run);
  }
  const report=kids.report(run);
  assert.equal(report.rounds.length,3);
  assert.equal(report.champion,true);
  const questions=format==='fast'?10:22;
  const speed=level>=3?20:0;
  assert.equal(report.correct,questions);
  assert.equal(report.score,questions*(100+speed)+Math.floor(questions/3)*30);
  assert.equal(report.score,report.rounds.reduce((sum,entry)=>sum+entry.points,0));
}

const stopped=kids.create(profileB,1,'fast',true,env.PV.util.rng(2026));
assert.equal(stopped.quickBonus,false);
while(stopped.status!=='report'){
  if(stopped.status==='question')kids.answer(stopped,null,{timeout:true});
  kids.next(stopped);
}
assert.equal(stopped.rounds.length,1);
assert.equal(kids.report(stopped).champion,false);
assert.equal(kids.report(stopped).score,0);
assert.ok(kids.report(stopped).entries.every(item=>item.timeout));
await kids.protect('371493');
let state=kids.read();
assert.equal('371493'===state.pin.hash,false);
assert.equal(await kids.verify('371493'),true);
assert.equal(await kids.verify('000000'),false);
state.profiles=[{...player,history:[]},{...profileB,history:[]}];
kids.write(state);
assert.equal(kids.save(stopped,kids.storageKey()),true);
assert.equal(kids.save(stopped,kids.storageKey()),true);
state=kids.read();
assert.equal(state.profiles[0].history.length,0);
assert.equal(state.profiles[1].history.length,1);
assert.equal([...storage.keys()].some(key=>key.startsWith('pv.state')),false);
const progression=()=>kids.progress(kids.read().profiles[0]);
state.profiles[0].level=3;
kids.write(state);
function saveScore(level,correct,kind='parcours',limitReached=false){
  const run=kids.create(player,level,'fast',false);
  run.kind=kind;run.limitReached=limitReached;
  run.entries=Array.from({length:10},(_,i)=>({correct:i<correct}));
  kids.save(run,kids.storageKey());
  return run;
}
assert.equal(progression().level,3);
const first=saveScore(3,2);
kids.save(first,kids.storageKey());
assert.equal(progression().streak,-1);
saveScore(2,10);
saveScore(3,10,'defi');
saveScore(3,0,'parcours',true);
assert.equal(progression().streak,-1);
saveScore(3,3);
assert.equal(progression().level,2);
saveScore(3,10);
saveScore(2,7);
assert.equal(progression().streak,1);
saveScore(2,8);
assert.equal(progression().level,3);

const match=kids.createMatch([player,profileB,{id:'guest',band:1}],7,'fast',false);
assert.ok(match);
let lastTurn=null;
let played=0;
while(match.status!=='report'){
  if(match.status==='play'){
    const {player,attempt}=match.active[match.turn];
    if(lastTurn?.cursor===match.cursor)assert.notEqual(lastTurn.id,player.id);
    lastTurn={cursor:match.cursor,id:player.id};
    kids.answer(attempt,player.id==='guest'?null:attempt.questions[match.cursor].correct);
    played++;
  }
  kids.advanceMatch(match);
}
assert.equal(played,28);
assert.equal(match.rounds.length,3);
assert.equal(match.rounds[2].rows.some(row=>row.player.id==='guest'),false);
assert.equal(match.rounds[2].rows[0].total,1090);
kids.saveMany(match.contestants.map(item=>item.attempt),kids.storageKey());
assert.equal(progression().level,3);
assert.equal(kids.read().profiles.length,2);
assert.equal(kids.read().profiles[0].history[0].kind,'defi');
const reviewCard=kids.deck[0],otherCard=kids.deck[1];
const learner={id:'learner',progress:{level:1,streak:0},history:[
  {at:300,entries:[{ids:[reviewCard.id,otherCard.id],correct:false,results:[true,false]}]},
  {at:200,entries:[{ids:[reviewCard.id],correct:true}]},
  {at:100,entries:[{ids:[reviewCard.id],correct:false},{ids:[otherCard.id],correct:false,timeout:true},
    {ids:[reviewCard.id,otherCard.id],correct:false}]}
]};
const issues=kids.difficulties(learner);
assert.equal(issues[0].card.id,otherCard.id);
assert.equal(issues[0].errors,1);
assert.equal(issues[0].timeouts,1);
assert.equal(issues[1].errors,1);
assert.equal(issues[1].unknown,1);
assert.equal(issues[1].streak,2);
const reviewRun=kids.review(learner,[reviewCard]);
assert.equal(reviewRun.questions.length,1);
kids.answer(reviewRun,reviewCard.answer);
kids.next(reviewRun);
assert.equal(reviewRun.status,'report');
assert.equal(kids.report(reviewRun).kind,'revision');
console.log('Bonus Kids : 168 tirages, progression, scores et révisions par question vérifiés.');
