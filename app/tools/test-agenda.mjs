// Exécution autonome avec le stockage en mémoire, sans accès à un compte.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const ctx={console,Date,Math,JSON,Intl,Blob,localStorage:{getItem:()=>null,setItem(){}}};
ctx.window=ctx;
vm.createContext(ctx);
for(const path of ['core/util','core/store','data/versification','core/study','core/study-plans','core/agenda']){
  vm.runInContext(readFileSync(new URL('../assets/js/'+path+'.js',import.meta.url),'utf8'),ctx);
}
const {agenda:A,studyPlans:P,study:S,store,util:{addDays}}=ctx.PV;
store.load();
const d=n=>addDays(A.today(),n);
const task=extra=>P.put('tasks',{kind:'reading',at:d(0),time:'12:00',cadence:'once',title:'Lecture',...extra});
const daily=task({at:d(-2),cadence:'day'});
assert.equal(A.sessions(d(-2),d(3)).length,5);
assert.equal(A.stats(A.sessions(d(0),d(3))).rate,null);
assert(P.finishTask(daily,d(0),d(0)));
assert(!P.finishTask(daily,d(0),d(0)));
assert.equal(daily.at,d(-2));
assert(!P.skipDates(A.sessions(d(-2),d(-1))));
assert(!P.skipDates(A.sessions(d(0),d(1))));
assert(P.skipDates(A.sessions(d(1),d(3))));
assert.equal(A.sessions(d(1),d(3)).length,0);
assert.equal(A.sessions(d(3),d(4)).length,1);
assert((await P.calendar(daily).text()).includes('EXDATE:'));
assert(P.finishTask(daily,d(0)));
assert.equal(daily.at,d(-1));
assert.equal(A.stats(A.sessions(d(-2),d(1))).rate,(0.75+0+1)/3);
assert(P.finishTask(daily,d(0)));
assert.equal(daily.at,d(3));
assert(!P.finishTask(daily,d(0)));
const base=A.stats([{kind:'reading',value:1},{kind:'practice',value:0},{kind:'challenge',value:1},
  {kind:'journey',value:0},{kind:'test',value:null}]);
assert.equal(base.rate,22.5/40);
assert.equal(base.groups.length,4);
assert.equal(A.suggestions(d(0)).some(s=>s.kind==='practice'),true);
const coach=task({kind:'practice',source:'coach'});
assert(!A.suggestions(d(0)).some(s=>s.kind==='practice'));
P.finishTask(coach,d(0));
assert.equal(A.sessions(d(0),d(1)).find(r=>r.task===coach).source,'coach');
const one=task({passage:{book:43,chapter:3}}),two=task({});
const proof={id:'read1',at:Date.now(),book:43,chapter:3,kinds:['reading']};
A.credit(proof);A.credit(proof);
assert(one.done && !two.done);
const goal=P.put('plans',{kind:'reading',start:d(-3),end:d(-1),target:2,period:'once',ranges:[]});
S.data().readings.push({book:42,chapter:1,at:d(-2),source:'reader'});
assert.equal(A.objectives(d(-3),d(0))[0].value,0.5);
task({planId:goal.id,at:d(-2)});
assert.equal(A.objectives(d(-3),d(0))[0].value,null);
const january=P.dateValue('2028-01-31');
const monthly={at:january,monthDay:31,cadence:'month'};
assert.equal(P.localDate(P.nextOccurrence(monthly)),'2028-02-29');
assert.equal(P.localDate(P.nextOccurrence(monthly,P.nextOccurrence(monthly))),'2028-03-31');
assert.equal(P.nextOccurrence({...monthly,until:january}),null);
// Une séance choisie dans le calendrier reste attribuée à sa date d’origine.
const earlier=task({kind:'memorize',time:'06:00'});
const selected=task({kind:'memorize',at:d(-1),time:'09:00'});
const training={id:'training-one',at:Date.now(),kinds:['memorize'],appointment:{taskId:selected.id,day:d(-1)}};
assert(A.credit(training));
assert(!earlier.done);
assert.equal(A.sessions(d(-1),d(0)).find(row=>row.task===selected).status,'late');
assert(!A.credit({...training,appointment:{taskId:earlier.id,day:d(0)}}));
const upcoming=task({kind:'practice',at:d(1)});
assert(!A.credit({id:'too-early',at:Date.now(),kinds:['practice'],appointment:{taskId:upcoming.id,day:d(1)}}));
assert(!upcoming.done);
// Une perte de maîtrise ultérieure ne modifie pas le respect d’un objectif déjà clos.
S.data().passages.p={key:'p'};
S.data().events.push({key:'p',at:d(-3),type:'mastery_gain'},{key:'p',at:d(0),type:'mastery_loss'});
assert.equal(P.progress({kind:'memorize',start:d(-4),end:d(-2),target:1,keys:['p'],period:'once'}).done,1);
ctx.PV.online={account:{id:'other'}};
assert.equal(A.sessions(d(-2),d(4)).length,0);
console.log('Calendrier vérifié · récurrences, réductions, preuves, bilans, objectifs et profils.');
