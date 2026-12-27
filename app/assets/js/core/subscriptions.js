(function(PV){
  'use strict';
  const caps={game:5,bible:3,training:3};
  const key=()=>PV.online.account?.id||PV.online.account?.pseudo||'guest';
  const native=()=>window.PV_NATIVE?.platform==='ios';
  const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
  const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
  const cache=()=> 'pv.subscription.'+key();
  let status=null, user, serial=0;
  function state(){
    if(user!==key()){user=key();status=read(cache())}
    const history=Array.isArray(status?.history)?status.history:[], last=history.find(x=>x.at&&Date.parse(x.from||x.at)<=Date.now()&&Date.parse(x.end)>Date.now())||history.find(x=>x.at);
    const tier=last&&Date.parse(last.end)>Date.now()?last.tier:0;
    return {history,last,tier,issuer:!!status?.issuer};
  }
  async function refresh(){
    const account=key(),id=++serial;
    if(!PV.online.account)return state();
    const result=await PV.online.api('pass_status');
    if(!Array.isArray(result.history))throw Error('Abonnements indisponibles.');
    if(id===serial&&account===key()){
      user=account;status=result;write(cache(),result);
    }
    return state();
  }
  function notice(){
    const {last,tier,history}=state();
    if(tier&&history.some(x=>x.at&&Date.parse(x.from)>Date.now()&&Date.parse(x.from)<=Date.parse(last.end)))return '';
    if(!last||native())return '';
    if(!tier)return 'Ton pass a expiré. Tes données restent disponibles.';
    const n=Math.ceil((Date.parse(last.end)-Date.now())/86400000);
    return n>30?'':`Ton pass ${tier===1?'Pro':'Pro+'} expire ${n===1?'dans moins de 24 h':'dans '+n+' jours'}.`;
  }
  function open(page=0,arg){
    if(native())return PV.screens.transverse.editProfile();
    PV.passScreen(page,arg);
  }
  function allow(level){
    if(native()||state().tier>=level)return true;
    open(2,level);
    return false;
  }
  // Les activités hors ligne ont des compteurs locaux séparés par compte.
  const meters=new Map();
  function usage(){
    const id='pv.daily.'+key(),now=new Date().toDateString();
    const m=read(id)||meters.get(id);
    return m?.day===now?m:{day:now,game:0,bible:0,training:0,links:[]};
  }
  function save(m){
    const id='pv.daily.'+key();
    meters.set(id,m);write(id,m);
  }
  function touchBible(){
    const m=usage();
    if(m.bible){m.lastBible=Date.now();save(m)}
  }
  function available(kind,session){
    if(native()||state().tier||PV.store.isDemo?.())return true;
    const m=usage();
    return !!(session&&m.links.includes(session)||kind==='bible'&&Date.now()-m.lastBible<1800000||m[kind]<caps[kind]);
  }
  function take(kind,session){
    if(native()||state().tier||PV.store.isDemo?.())return true;
    const m=usage();
    if(session&&m.links.includes(session))return true;
    if(kind==='bible'&&Date.now()-m.lastBible<1800000){touchBible();return true}
    if(!available(kind,session)){open(8,kind);return false}
    m[kind]++;
    if(session)m.links.push(session);
    if(kind==='bible')m.lastBible=Date.now();
    save(m);
    return true;
  }
  PV.passes={state,refresh,open,notice,allow,take,available,caps,usage,touchBible,native};
})(window.PV);
