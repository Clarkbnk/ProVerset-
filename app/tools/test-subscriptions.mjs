await importTest();
async function importTest(){
 const assert=(await import('node:assert/strict')).default;
 const map=new Map();
 globalThis.localStorage={getItem:key=>map.get(key),setItem:(key,data)=>map.set(key,data)};
 const PV={online:{account:null},store:{isDemo:()=>false}};
 globalThis.window={PV};
 await import('../assets/js/core/subscriptions.js');
 const p=PV.passes, screens=[];
 PV.passScreen=(...args)=>screens.push(args);
 for(const kind of ['training','game']){
   const max=kind==='game'?5:3;
   for(let i=0;i<max;i++)assert.equal(p.take(kind),true);
   assert.equal(p.take(kind),false);
   assert.deepEqual(screens.pop(),[8,kind]);
 }
 assert.ok(p.take('bible'));assert.ok(p.take('bible'));
 assert.equal(p.usage().bible,1);
 const update=changes=>localStorage.setItem('pv.daily.guest',JSON.stringify({...p.usage(),...changes}));
 for(let i=0;i<3;i++){
   update({lastBible:Date.now()-1800001});
   assert.equal(p.take('bible'),i<2);
 }
 update({day:'hier'});assert.equal(p.usage().game,0);
 for(let i=0;i<6;i++)assert.ok(p.take('game','room'));
 assert.equal(p.usage().game,1);
 PV.online.account={id:'test'};
 assert.equal(p.usage().game,0);
 const tomorrow=new Date(Date.now()+86400000).toISOString();
 PV.online.api=async()=>({history:[{at:Date.now(),end:tomorrow,tier:1}]});
 await p.refresh();assert.ok(p.allow(1));assert.ok(!p.allow(2));assert.ok(p.notice());
 for(let i=0;i<8;i++)assert.ok(p.take('game'));
 assert.equal(p.usage().game,0);
 PV.online.api=async()=>({history:[{at:1,end:'2001-01-01',tier:2}]});
 await p.refresh();assert.equal(p.state().tier,0);
 PV.online.account=null;assert.equal(p.usage().game,1);
 console.log('Quotas, changement de jour, reprise, comptes et expiration vérifiés.');
}
