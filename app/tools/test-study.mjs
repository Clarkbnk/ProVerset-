// Régression des règles Bible et maîtrise. Exécution : node tools/test-study.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const memory=new Map();
const context={console,Date,Math,JSON,Intl,Blob,
  localStorage:{getItem:key=>memory.get(key)||null,setItem:(key,value)=>memory.set(key,value)},
  fetch:async path=>({ok:true,json:async()=>JSON.parse(read(path))})};
context.window=context;
vm.createContext(context);
for (const file of ['core/util','core/store','data/corpus700','data/versification','engine/mastery','engine/session',
  'core/study','core/study-plans','core/bible-library'])vm.runInContext(read('assets/js/'+file+'.js'),context);
const { store, mastery, study, sessionEngine, studyPlans:plans, library }=context.PV;
store.load();
store.setCorpus(context.PV_CORPUS_V05);
const first=store.allPassages().find(p=>p.modes.dictee&&p.modes.reference&&study.address(p));
const start=Date.now()-40*study.DAY;
for (const i of [0,4,11]) store.addEvidence({
  passageId:first.id,kind:'recitation',at:start+i*study.DAY,score:9,autonomous:true,modality:'voice'
});
study.seed();
assert.equal(mastery.isMastered(first.id),true,'conserver une ancienne maîtrise établie');
const row=study.stored(study.gameKey(first));
const at=(days)=>start+days*study.DAY;
let attempt=0;
function play(passage, type, score, time, options={}) {
  return store.addAttempt({id:'att-study-'+(++attempt),passageId:passage.id,type,score,at:time,studyEligible:true,
    studyOral:type==='recitation',source:'defi',...options});
}
play(first,'recitation',2,at(12),{studyEligible:false});
assert.equal(Object.keys(row.alerts).length,0,'l’absence de réponse ne compte pas');
play(first,'recitation',5,at(13));
play(first,'recitation',5,at(13)+1000);
assert.equal(row.status,'mastered','deux erreurs le même jour ne retirent pas la maîtrise');
play(first,'reference',4,at(14),{studyOral:true});
assert.equal(row.status,'mastered','deux compétences différentes ne se cumulent pas');
play(first,'recitation',8,at(14)+1000);
assert.equal(row.alerts.recitation,undefined,'une réussite efface l’alerte de la compétence');
play(first,'recitation',6,at(15));
play(first,'recitation',6,at(16));
assert.equal(row.status,'weak');
assert.equal(mastery.masteredCountAt(at(16)),0);
for (const [i,day] of [17,19,21,23,25,27].entries()) {
  play(first,'recitation',9,at(day));
  if(i<5) play(first,'reference',8,at(day)+1000,{studyOral:true});
}
assert.notEqual(row.status,'mastered');
play(first,'reference',8,at(27)+1000,{studyOral:true});
assert.equal(row.status,'mastered','maîtrise depuis des évaluations en jeu sans passer par la session de test');
assert.equal(mastery.masteredCountAt(at(27)+1000),1);
assert.equal(mastery.evidenceEvents().filter(event=>event.type==='mastery_gain').length,2);
const unique=new Map();
for(const passage of store.allPassages()) {
  const address=study.address(passage);
  if(address&&passage.id!==first.id&&passage.modes.reference&&passage.modes.dictee)unique.set(study.refKey(address),passage);
}
const candidates=[...unique.values()].slice(0,12);
for(const passage of candidates.slice(0,9))play(passage,'reference',9,at(29));
assert.equal(study.pool().length,9);
play(candidates[9],'reference',8.9,at(29));
assert.equal(study.pool().length,9,'seuil de 9/10 pour enrichir la liste en jeu');
play(candidates[9],'reference',9,at(30),{source:'parcours'});
assert.equal(study.pool().length,10);
play(candidates[10],'reference',10,at(30),{simulated:true});
assert.equal(study.pool().length,10,'les simulations n’enrichissent pas la liste');
const eligible=study.pool().map(item=>item.passageId);
const test=sessionEngine.build({studyTest:true,passageIds:eligible,questionsPerPlayer:10,mode:'solo',track:'motsref',gameMode:'text',seed:41});
assert.equal(test.turns.length,10);
assert.equal(new Set(test.turns.map(turn=>turn.question.passageId)).size,10);
assert.ok(test.turns.every(turn=>eligible.includes(turn.question.passageId)));
const books=await library.books();
assert.equal(books.length,66);
assert.equal(library.parse('Matt',books).books[0].id,40);
assert.equal(library.parse('Matthieu 3:55',books).field,'start');
assert.equal(library.parse('Jean 3:16-18',books).end,18);
const bible=await library.passage({book:43,chapter:3,start:16});
assert.match(bible.text,/Dieu a tant aimé le monde/);
const newPassage=await library.passage({book:43,chapter:3,start:16,end:18});
const saved=study.add(newPassage,'memorize');
assert.equal(study.add(newPassage,'memorize').key,saved.key);
assert.equal(study.stored(saved.key).status,'pending');
assert.ok(store.getPassage(saved.passageId));
const found=await library.search('berger — Psaumes',{mode:'exact'});
assert.ok(found.items.some(value=>value.ref==='Psaumes 23:1'));
assert.ok(found.items.every(value=>value.book===19));
const baseline=study.summarizeReading();
assert.equal(baseline.total,1189);
assert.equal(baseline.done,0);
assert.ok(study.completeReading(41,2,{source:'initial',at:null,cycle:'initial'}));
assert.ok(study.completeReading(41,1,{at:at(30)}));
assert.equal(study.completeReading(41,1,{at:at(31)}),false);
assert.equal(study.summarizeReading().done,2);
assert.equal(study.summarizeReading().books,0);
const target=plans.progress({ kind:'reading',target:5,start:at(29),end:at(35),period:'day',periodTarget:1 },at(34));
assert.equal(target.done,1,'l’ancienne déclaration sans date ne compte pas dans l’engagement récent');
assert.equal(target.left,4);
assert.equal(plans.scheduleText('Premier dimanche du mois').cadence,'monthFirstWeekday');
assert.equal(plans.scheduleText('3 fois par semaine').slots,3);
assert.equal(plans.scheduleText('2 chapitres par jour entre 14 h et 20 h').windowEnd,'20:00');
assert.equal(plans.dateValue('2026-02-31'),null);
const snapshot=store.exportJSON();
store.reset();
store.importJSON(snapshot);
assert.equal(study.pool().length,10);
assert.equal(study.summarizeReading().done,2);
assert.equal(mastery.isMastered(first.id),true);
console.log('Bible et maîtrise : seuils, alertes, perte et récupération, tirage, corpus complet, engagements et persistance vérifiés.');
