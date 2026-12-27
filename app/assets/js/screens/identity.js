(function(PV){'use strict';
const esc=v=>String(v).replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const paths={back:'M15 5 8 12l7 7',next:'m9 6 6 6-6 6',arrow:'M3 12h17m-6-7 7 7-7 7',person:'M20 21v-2a6 6 0 00-6-6h-4a6 6 0 00-6 6v2M16 7a4 4 0 11-8 0 4 4 0 018 0',key:'M4 10H20V21H4ZM7 10V7a5 5 0 0110 0v3M12 14v3',eye:'M2 12Q12-4 22 12Q12 28 2 12M15 12a3 3 0 11-6 0 3 3 0 016 0',off:'M3 3l18 18M9 5Q16 3 22 12l-3 4M5 8l-3 4Q8 21 16 18',check:'m4 12 5 5L20 6',gift:'M2 8H22V12H2ZM4 12V22H20V12M12 8V22M12 8Q2 8 5 3Q9-1 12 8Q15-1 19 3Q22 8 12 8',reset:'M4 10A8.5 8.5 0 1 1 6 18M4 4V10H10',close:'M5 5L19 19M5 19L19 5',star:'M12 2l3 6 7 1-5 5 1-7-5-5 7-1z',calendar:'M3 6h18v15H3ZM7 3v5M17 3v5M3 11H21M8 15h2M14 15h2',heart:'M12 21L4 13C-3 5 7 0 12 7C17 0 27 5 20 13Z',crown:'m3 6 5 5 4-8 4 8 5-5-2 12H5ZM6 21h12',copy:'M8 8H21V21H8ZM4 16H3V4H16V5',clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2'};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
const google=`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.1 5.1 0 0 1-2.21 3.34v2.77h3.57c2.09-1.92 3.28-4.74 3.28-8.12Z"/><path fill="#34a853" d="M12 23c2.97 0 5.46-.98 7.28-2.63l-3.57-2.77c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.17v2.84A11 11 0 0 0 12 23"/><path fill="#fbbc05" d="M5.84 14.12a6.7 6.7 0 0 1 0-4.24V7.04H2.17a11 11 0 0 0 0 9.92z"/><path fill="#ea4335" d="M12 5.35a6 6 0 0 1 4.2 1.64l3.15-3.15A10.54 10.54 0 0 0 12 1a11 11 0 0 0-9.83 6.04l3.67 2.84C6.71 7.28 9.14 5.35 12 5.35"/></svg>`;
const apple=`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.3 1c.1 1.34-.46 2.7-1.25 3.65-.82 1-2.23 1.78-3.59 1.66-.17-1.31.51-2.71 1.29-3.57C14.62 1.77 16 1.09 17.3 1ZM20.96 8.39c-.15.1-2.62 1.52-2.58 4.5.04 3.48 3.07 4.57 3.1 4.59-.03.08-.47 1.62-1.6 3.22-1 1.4-2.03 2.78-3.66 2.8-1.6.03-2.11-.95-3.96-.95s-2.4.93-3.93.98c-1.57.06-2.78-1.53-3.79-2.93C2.5 17.72.9 12.4 3.04 8.92a5.81 5.81 0 015-2.97c1.55-.03 3.02 1.04 3.97 1.04.92 0 2.7-1.27 4.56-1.08 1.03.04 3.01.41 4.39 2.48Z"/></svg>`;
const brand=`<div class="brand"><svg class="mark" viewBox="0 0 90 68" aria-hidden="true"><path d="M2 58 15 14Q34 7 45 20Q58 7 75 14L88 58Q59 52 45 64Q24 53 2 58Z" fill="#06489a" stroke="#73c6ff" stroke-width="2"/><path d="M10 53 20 10Q33 7 45 17Q57 7 70 10L79 53Q57 48 45 60Q32 48 10 53Z" fill="#fafcff" stroke="#abcdf3" stroke-width="2"/><path d="M36 11Q45 7 54 11V40L45 34L36 40" fill="#0b448c"/><path stroke="white" stroke-width="3" d="M45 13V30M39 19H51"/><path fill="#ffbd24" d="M45 58Q46 47 67 39Q94 27 72 19Q89 36 64 42Q51 45 45 58"/><path stroke="#ffcf4d" stroke-width="5" d="M77 0v18M68 9h18"/></svg><span>PRO VERSETS<i>+</i></span></div>`;
const parcel=`<svg class="gift" viewBox="0 0 120 115" aria-hidden="true"><defs><linearGradient id="ribbon"><stop stop-color="#a55500"/><stop offset=".22" stop-color="#ffc236"/><stop offset=".48" stop-color="#fff8b0"/><stop offset=".68" stop-color="#ffcd52"/><stop offset="1" stop-color="#a74801"/></linearGradient><linearGradient id="box" x2=".25" y2="1"><stop stop-color="#188afa"/><stop offset=".53" stop-color="#103b93"/><stop offset="1" stop-color="#041a45"/></linearGradient></defs><path d="M59 34Q32-21 17 13Q10 31 59 34Q90-21 103 13Q110 31 59 34Z" stroke="url(#ribbon)" stroke-width="9" fill="none"/><g stroke="#ffe48c" stroke-width="1.6"><rect width="91" height="64" x="14" y="44" rx="6" fill="url(#box)"/><rect width="105" height="23" x="7" y="32" rx="5" fill="url(#box)"/><rect width="22" height="77" x="49" y="31" fill="url(#ribbon)"/><circle cx="60" cy="36" r="11" fill="url(#ribbon)"/></g><path d="M29 66l2 7 7 2-7 2-2 7-2-7-7-2 7-2zm60 13 2 6 6 2-6 2-2 6-2-6 6-2z" fill="#ffe99a"/></svg>`;
const btn=(k,t,c='btn primary',a='')=>`<button type="button" data-act="${k}" class="${c}" ${a}>${t}</button>`;
const text=(k,t)=>btn(k,t,'text');
const circle=(k,ic,label)=>btn(k,icon(ic),'square',`aria-label="${label}"`);
const hr=s=>`<div class="sep">${s}</div>`;
const bar=t=>`<div class="bar">${circle('back','back','Retour')}<h2>${t}</h2>${circle('reset','reset','Recommencer')}</div>`;
const social=(compact=false)=>`<div class="${compact?'row compact':'stack'}">${btn('google',google+(compact?'Google':'Continuer avec Google'),'btn google','aria-label="Continuer avec Google"')}${btn('apple',apple+(compact?'Apple':'Continuer avec Apple'),'btn apple','aria-label="Continuer avec Apple"')}</div>`;
const prompt=`<div class="prompt">Première visite ? ${text('signup','Créer un compte')}</div>`;
const guest=btn('guest','Continuer sans compte'+icon('next'),'guest');
function field(label,key,placeholder,val='',password=false){
 return `<label class="field">${label}<span class="input">${icon(password?'key':'person')}<input aria-label="${label}" data-key="${key}" autocomplete="off" type="${password?'password':'text'}" value="${esc(val)}" placeholder="${placeholder}" maxlength="${password?72:key==='code'?64:key==='reason'?160:24}" spellcheck="false">${password?btn('eye',icon('eye'),'','aria-label="Afficher le mot de passe"'):''}</span></label>`
}
const pwd=(value='')=>field('Mot de passe','pw','Ton mot de passe',value,true);
const pseudo=(v='')=>field('Pseudo','who','Ton pseudo',v);
const forgot=`<div class="forget">${text('forgot','Mot de passe oublié ?')}</div>`;
const submit=btn('signin','Se connecter '+icon('arrow'))+`<div role="alert" class="msg"></div>`;
const intro=(t,d)=>`<div><h1>${t}</h1><p class="sub">${d}</p></div>`;
const tiers=['Pro','Pro+'],prices=[2,5];
const styles=['Horizon','Aurore','Fête'];
const notes=['Que chaque verset t’accompagne, un jour après l’autre.','Joyeux anniversaire ! Voici 15 mois de découvertes bibliques.','Pour toi, avec toute mon affection.'];
function home(i,last){
 if(i===0)return `<div class="screen sun"><div class="hero sky">${brand}<div class="spark"></div></div><div class="panel"><div class="center"><h1 class="line">Bienvenue</h1><p class="sub">Retrouve tes versets et tes progrès.</p></div>${social()}${hr('ou')}${btn('pseudo',icon('person')+'Continuer avec mon pseudo')}${prompt}<div class="bottom verse"><q>Ta parole est une lampe à mes pieds,<br>Et une lumière sur mon sentier.</q><small>Psaumes 119:105</small></div>${guest}</div></div>`;
 return `<div class="screen arena">${brand}<div class="avatar">${esc(last[0].toUpperCase())}${icon('crown')}</div><h1>Bon retour, <span class="gold">${esc(last)}</span> !</h1><span class="name">@${esc(last)}</span><div class="stack">${pwd()}${forgot}${submit}${btn('pseudo','Utiliser un autre pseudo','text switcher')}</div><div class="stack lower bottom">${hr('ou continuer avec')}${social(true)}${prompt}</div>${guest}</div>`;
}
function auth(s){
 const p=s.page,sign=p==='signup',lost=p==='forgot';
 const t=sign?'Créer mon compte':lost?'Récupérer mon compte':'Mon pseudo';
 return bar(t)+`<div class="center">${brand}</div>`+intro(sign?'Bienvenue !':lost?'Un nouveau départ':'Connexion',sign?'Choisis un pseudo unique et un mot de passe.':lost?'Utilise le code reçu à la création de ton compte.':'Retrouve ton compte Pro Versets+.')+pseudo(s.who)+(lost?field('Code de récupération','code','Ton code personnel'):'')+(lost?field('Nouveau mot de passe','pw','10 caractères minimum','',true):pwd())+(sign||lost?'<small>Au moins 10 caractères pour ton mot de passe.</small>':forgot)+btn('signin',sign?'Créer mon compte':lost?'Enregistrer et continuer':'Se connecter')+`<div class="msg" role="alert"></div>`+(lost?'':hr('ou continuer avec')+social(true))+(sign||lost?text('pseudo','J’ai déjà un compte'):prompt);
}

const price=s=>(s.admin?0:s.q*prices[s.t])+' $';
const offer=s=>`<div class="passart t${s.t+1}"><div class="seal">${icon('gift')}</div><div class="demo">Pass cadeau</div><h2>${tiers[s.t]}</h2><p>15 mois d’abonnement</p></div>`;
const sender=s=>esc(s.sender||(s.admin?'L’équipe Pro Versets+':PV.online.account?.pseudo));
const receiver=s=>s.q>1?'Pour toi':s.to.trim()?'Pour '+esc(s.to):'Pour toi';
function card(s){
 const id='p'+s.i;
 return `<div class="letter ${['','soft','party'][s.style]}">${brand}${parcel.replaceAll('ribbon',id+'ribbon').replaceAll('box',id+'box')}<b>${receiver(s)}</b><h2>15 mois de ${tiers[s.t]}</h2><div class="message">${esc(s.note)}</div><div class="line signed">${sender(s)}</div></div>`;
}
const line=(k,v)=>`<div class="row between"><span class="mut">${k}</span><b>${v}</b></div>`;
const info=(ic,txt)=>`<div class="row benefit"><span class="gold">${icon(ic)}</span><span class="grow">${txt}</span></div>`;
const choices=(arr,a,index)=>`<div class="choices">${arr.map((t,i)=>btn(a+i,t,i===index?'on':'')).join('')}</div>`;
const medal=ic=>`<div class="medal">${icon(ic)}</div>`;
const status=txt=>`<div><span class="sticker">${icon('check')}${txt}</span></div>`;
const giftList=s=>`<div class="card stack">${line('Pass '+tiers[s.t],s.q+' × 15 mois')}${line('Valeur',s.q*prices[s.t]+' $')}${s.admin?line('Prise en charge','− '+s.q*prices[s.t]+' $'):''}${line('Total à payer',`<span class="price">${price(s)}</span>`)}</div>`;
function gifts(s){
 const t=s.t,q=s.q,admin=s.admin;
 return bar(admin?'Espace administrateur':'Offrir un abonnement')+(admin?`<div class="admin row">${icon('crown')}<div><b class="gold">Invitation offerte</b><p class="sm">Réservée aux administrateurs.</p></div></div>`:intro('Un cadeau qui dure','Choisis un pass pour un proche ou pour plusieurs personnes.'))+
 `<div class="row">${tiers.map((x,i)=>btn('tier'+i,x+`<small>${admin?'Offert':prices[i]+' $'} · 15 mois</small>`,'tier '+(t===i?'on':''))).join('')}</div>`+offer(s)+
 `<div class="stack">${info('check','Bible, jeux et entraînements illimités')}${info('check',t?'Plans partagés et rapports de groupe':'Plans de lecture et coaching personnalisé')}${info('check',t?'Supervision de groupe et suivi des enfants':'Studios premium et Bonus Kids en famille')}</div>`+
 `<div class="card stack"><div class="row between"><div class="grow"><b>Destinataires</b><p class="faint">Un lien par personne</p></div><div class="qty">${btn('less','−','','aria-label="Retirer une personne"')}<b>${q}</b>${btn('more','+','','aria-label="Ajouter une personne"')}</div></div>${line(admin?'À payer par l’admin':'Total à payer',`<span class="price">${price(s)}</span>`)}</div>`+
 `<div class="bottom stack">${btn('custom',icon('gift')+'Personnaliser la carte')}${text('history','Mes cadeaux')}</div>`;
}
function customize(s){
 return bar('Ma carte cadeau')+`<div class="step">1 / 2 · Personnalisation</div>`+choices(styles,'style',s.style)+
 (s.q===1?field('Prénom sur la carte · facultatif','to','Ex. Sarah',s.to)+field("Réserver à un pseudo · facultatif","reserve","Pseudo exact",s.reserve):`<p>Chacun des ${s.q} liens donne accès à une carte individuelle avec le même message.</p>`)+
 `<label class="field">Ton message<textarea data-key="note" maxlength="180">${esc(s.note)}</textarea></label>`+choices(['Encourager','Anniversaire','Très court'],'note',notes.indexOf(s.note))+info('eye','Sans réservation, le premier compte qui active le lien reçoit le pass. Partage-le en privé.')+btn('preview','Voir ma carte','btn flat')+`<div class="bottom">${btn('summary','Continuer '+icon('arrow'))}</div>`;
}
function summary(s){
 return bar('Vérifier mon cadeau')+`<div class="step">2 / 2 · ${s.admin?'Autorisation':'Règlement'}</div>`+offer(s)+giftList(s)+
 (s.admin?`<div class="admin stack">${info('crown','Ce don sera inscrit au journal administrateur avec son motif.')}${field('Motif interne','reason','Ex. Récompense du groupe',s.reason||'')}</div>`:`<div class="card stack">${info('person','Contacte le gestionnaire sur WhatsApp au +237 699 742 342.')}${info('clock','Tes liens privés seront disponibles après confirmation du paiement.')}</div>`)+
 `<div class="bottom stack">${btn(s.admin?'authorize':'pay',s.admin?'Autoriser le don · 0 $':'Créer la commande')}${text('preview','Voir la carte sans le prix')}</div>`;
}

const authUrl='https://jdqresncfotjhupvpiud.supabase.co/auth/v1/';
const publishable='sb_publishable_iDO21KTbmhCkQvNSk1B1hg_pc2QLrbA';
const api=PV.online.api,go=path=>PV.router.go(path,{replace:true});
const read=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
const native=()=>window.PV_NATIVE?.platform==='ios';
const when=value=>new Date(value).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});
const host=()=>document.getElementById('view');
function frame(root,full){
 const mount=document.createElement('div');
 mount.style.cssText=full?'position:absolute;inset:0;width:min(100%,480px);margin:auto;z-index:4':'height:min(76dvh,810px);min-width:0;width:100%;overflow:hidden;border-radius:18px';
 root.replaceChildren(mount);
 const dom=mount.attachShadow({mode:'open'});
 dom.innerHTML='<link rel="stylesheet" href="assets/css/identity.css?v=2.50.0"><div class="phone"><div class="pane"></div><div class="feedback" role="alert" hidden></div></div>';
 const pane=dom.querySelector('.pane'),notice=dom.querySelector('.feedback');
 let busy=false,timer;
 function message(t){
   notice.hidden=false;notice.textContent=t;clearTimeout(timer);timer=setTimeout(()=>notice.hidden=true,6500);
 }
 function render(content,raw=false,retain=false){
   const top=pane.scrollTop;
   pane.innerHTML=raw?content:`<div class="screen stack page">${content}</div>`;
   pane.scrollTop=retain?top:0;
   notice.hidden=true;
 }
 function listen(action){
   pane.onclick=async e=>{
     const b=e.target.closest('[data-act]');
     if(!b||busy)return;
     notice.hidden=true;
     busy=true;b.disabled=true;
     try{await action(b.dataset.act,b)}catch(err){if(err.name!=='AbortError')message(err.message||'Réessaie.')}
     finally{busy=false;b.disabled=false}
   };
   pane.onkeydown=e=>{
     if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!e.isComposing){
       e.preventDefault();pane.querySelector('[data-act="signin"],[data-act="lookup"]')?.click();
     }
   };
 }
 return {pane,render,listen,message,value:k=>pane.querySelector(`[data-key="${k}"]`)?.value||''};
}
async function copy(value){
 try{await navigator.clipboard.writeText(value)}
 catch{window.prompt('Copie ce texte',value)}
}
let callback;
function prepare(){
 resumeInstall();
 if(native())return;
 const q=new URLSearchParams(location.search);
 let pending;
 try{pending=JSON.parse(sessionStorage.getItem('pv.oauth'))}catch{}
 if(pending&&(q.has('code')||q.has('error')||location.hash.startsWith('#error='))){
   sessionStorage.removeItem('pv.oauth');
   callback={...pending,code:q.get('code')};
   history.replaceState(null,'',location.pathname+'#/auth');
 }else if(!location.hash&&!PV.online.account&&!read('pv.guest')){
   history.replaceState(null,'','#/accueil');
 }
}
async function connect(provider,link=false,back){
 if(link&&!PV.online.account)throw Error('Reconnecte-toi avant l’association.');
 const name=provider==='google'?'Google':'Apple';
 const settings=await fetch(authUrl+'settings',{headers:{apikey:publishable},signal:AbortSignal.timeout(8000)}).then(r=>r.json()).catch(()=>null);
 if(!settings?.external?.[provider])throw Error('Connexion '+name+' indisponible pour le moment. Utilise ton pseudo.');
 const verifier=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
 const challenge=btoa(String.fromCharCode(...new Uint8Array(digest))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const path=back||location.hash.slice(1);
 sessionStorage.setItem('pv.oauth',JSON.stringify({provider,link,owner:PV.online.account?.id,verifier,ts:Date.now(),path}));
 const params=new URLSearchParams({provider,redirect_to:location.origin+location.pathname,code_challenge:challenge,code_challenge_method:'s256'});
 location.assign(authUrl+'authorize?'+params);
}
function login(root,finish,opts={}){
 const f=frame(root,root===host());
 const last=read('pv.lastPseudo');
 const otherSpace=PV.online.dual&&!opts.embed?text('space',PV.online.legacy?'Ouvrir mon compte en ligne':'Retrouver mon compte mobile d’origine'):'';
 const s={page:opts.ticket?'first':'home',who:last};
 const draw=()=>{
   if(s.page==='home')f.render(home(last?2:0,last).replace(guest,opts.embed?text('guest','Revenir sans me connecter'):guest+otherSpace),true);
   else if(s.page==='first')f.render(bar('Mon profil')+brand+intro('Choisis ton pseudo','Ce nom apparaîtra dans les défis et les groupes.')+pseudo()+btn('signin','Créer mon profil')+text('existing','J’ai déjà un compte Pro Versets+'));
   else f.render(auth(s));
 };
 let recovery;
 function done(){PV.online.flushActivity();finish()}
 function save(code){
   if(!code)return done();
   recovery=code;
   f.render(brand+intro('Ton code de récupération','Garde ce code en lieu sûr. Il sert à créer ou à remplacer ton mot de passe.')+`<code class="card">${esc(code)}</code>`+btn('copy','Copier le code','btn flat')+btn('done','Continuer'));
 }
 draw();
 f.listen(async(k,b)=>{
   if(k==='eye'){
     const input=b.parentElement.querySelector('input');
     input.type=input.type==='password'?'text':'password';
     b.setAttribute('aria-label',input.type==='text'?'Masquer le mot de passe':'Afficher le mot de passe');return;
   }
   if(k==='space')return PV.online.switchSpace(PV.online.legacy?'web':'mobile');
   if(k==='copy'){await copy(recovery);return}
   if(k==='done')return done();
   if(k==='guest'){
     if(opts.embed)return opts.cancel?opts.cancel():PV.router.back('/focus');
     try{localStorage.setItem('pv.guest','1')}catch{}
     return go('/focus');
   }
   if(k==='google'||k==='apple')return connect(k,false,opts.back);
   if(k==='signin'){
     const pseudo=(s.page==='home'?last:f.value('who')).trim();
     if(!pseudo)throw Error('Indique ton pseudo.');
     if(s.page==='first')return save(await PV.online.accept(await api('oauth_finish',{pseudo,ticket:opts.ticket})));
     const password=f.value('pw');
     if(!password)throw Error('Indique ton mot de passe.');
     const mode=s.page==='signup'?'signup':s.page==='forgot'?'recover':'signin';
     if(mode!=='signin'&&password.length<10)throw Error('Prévois au moins 10 caractères.');
     return save(await PV.online.authenticate(mode,{pseudo,password,recovery:f.value('code').trim()}));
   }
   s.who=['signup','pseudo','existing'].includes(k)?'':f.value('who')||last;
   s.page=k==='existing'?'pseudo':['back','reset'].includes(k)?'home':k;
   draw();
   if(k==='existing')f.message('Après connexion, choisis « Associer » dans Mon compte.');
 });
}
function start(){
 if(PV.online.account||native())return go('/focus');
 login(host(),()=>go('/focus'),{back:'/focus'});
}
async function complete(){
 const f=frame(host(),true),state=callback;callback=null;
 const path=/^\/(?!\/)/.test(state?.path)&&!/^\/(auth|accueil)$/.test(state.path)?state.path:'/focus';
 const finish=()=>go(path);
 f.render(brand+intro('Connexion','Vérification de ton compte…'));
 try{
   if(!state?.code||Date.now()-state.ts>600000||state.owner!==PV.online.account?.id)throw Error('Connexion annulée ou expirée.');
   const {code,provider,link,verifier}=state;
   const result=await api('oauth_exchange',{code,provider,link,verifier});
   if(!f.pane.isConnected)return;
   if(result.linked){PV.ui.toast('Compte associé.');return finish()}
   if(result.ticket)return login(host(),finish,{ticket:result.ticket,back:path,embed:true,cancel:finish});
   await PV.online.accept(result);PV.online.flushActivity();finish();
 }catch(err){
   f.render(brand+intro('Connexion interrompue',esc(err.message))+btn('retry','Revenir'));
   f.listen(()=>go(path==='/focus'?'/accueil':path));
 }
}

function giftPage(initial='home'){
 if(native())return go('/focus');
 const root=host(),exit=()=>go(PV.online.account?'/compte':'/focus');
 if(!PV.online.account)return login(root,()=>giftPage(initial),{embed:true,cancel:exit,back:location.hash.slice(1)});
 const f=frame(root,true),show=f.render;
 const s={i:0,t:0,q:1,admin:false,to:'',style:0,note:notes[0],reason:'',reserve:''};
 let orders=[],manager=false,page,order,request,previous,checkId;
 const requestData=()=>({tier:s.t+1,quantity:s.q,style:s.style,caption:s.q===1?s.to.trim():'',note:s.note.trim(),reserve:s.q===1?s.reserve.trim():'',reason:s.admin?s.reason.trim():''});
 const backMap={custom:'home',summary:'custom',history:'home',order:'history',verify:'home',confirm:'verify'};
 function state(o){return o.cancelled?'Annulée':!o.confirmed?'Paiement en attente':o.cards.filter(c=>c.activated).length+' / '+o.quantity+' activés'}
 function summaryLine(o){return `${o.quantity} × ${tiers[o.tier-1]} · ${o.amount/100} $`}
 function history(){
   return bar('Mes cadeaux')+text('reload','Actualiser')+(orders.length?orders.map((o,i)=>btn('order'+i,`<b>${summaryLine(o)}</b><small>${when(o.created)} · ${state(o)}</small>`,'card stack record')).join(''):intro('Aucun cadeau','Tes commandes et les liens à partager seront ici.'))+btn('new','Offrir un abonnement');
 }
 function detail(o){
   const head=bar('Mes cadeaux')+intro(summaryLine(o),state(o))+(o.reserve?line('Réservé à',esc(o.reserve)):'');
   if(o.cancelled)return head+btn('new','Nouvelle carte');
   if(!o.confirmed){
     const msg=`Bonjour, je souhaite régler ma commande CADEAU ${o.id} · ${summaryLine(o)} · Pro Versets+.`;
     return head+`<div class="card stack"><b>Référence de commande</b><code>${o.id}</code>${text('ref','Copier la référence')}</div>`+info('clock','Envoie la référence au gestionnaire puis règle la commande. Après vérification, actualise cette page pour récupérer les liens.')+`<a class="btn primary" rel="noopener noreferrer" target="_blank" href="https://wa.me/237699742342?text=${encodeURIComponent(msg)}">Contacter sur WhatsApp</a>`+btn('reload','Actualiser','btn flat')+text('cancel','Annuler cette commande');
   }
   return head+text('reload','Actualiser')+o.cards.map((c,i)=>`<div class="card stack">${line('Carte '+c.number,c.activated?'Activée le '+when(c.activated):c.sent?'Partagée':'À envoyer')}${c.thanks?`<q>${esc(c.thanks)}</q>`:''}${c.activated?'':`<div class="row">${btn('share'+i,'Partager')}${btn('copy'+i,'Copier','btn flat')}</div>${text('replace'+i,'Remplacer ce lien privé')}`}</div>`).join('')+text('history','Toutes mes commandes');
 }
 function draw(next,keep=false){
   page=next;
   switch(page){
    case 'home':return show(manager?gifts(s).replace('<div class="bottom stack">','<div class="row between">'+text('grant',s.admin?'Acheter un cadeau':'Offrir gratuitement')+text('verify','Vérifier un règlement')+'</div><div class="bottom stack">'):gifts(s),false,keep);
    case 'custom':return show(customize(s),false,keep);
    case 'preview':return show(bar('Aperçu')+card(s)+btn('back','Retour'));
    case 'summary':return show(summary(s));
    case 'history':return show(history());
    case 'order':return show(detail(order),false,keep);
    case 'verify':return show(bar('Règlement cadeau')+'<label class="field">Référence de commande<span class="input"><input data-key="id" placeholder="Référence reçue" maxlength="36"></span></label>'+btn('lookup','Vérifier la commande'));
   }
 }
 async function list(next,id,keep=false){
   const data=await api('gift_list');
   orders=data.orders;manager=data.admin;
   if(id)order=orders.find(o=>o.id===id);
   draw(next==='order'&&!order?'history':next,keep);
 }
 f.pane.oninput=e=>{
   const key=e.target.dataset.key;
   if(['to','reserve','note','reason'].includes(key))s[key]=e.target.value;
 };
 f.listen(async k=>{
   if(k==='exit')return go('/focus');
   if(k==='new'||k==='reset')return giftPage();
   if(k==='back'){
     if(page==='preview')return draw(previous);
     return backMap[page]?draw(backMap[page]):exit();
   }
   if(k==='grant'){s.admin=!s.admin;return draw('home')}
   if(k==='less'||k==='more'){s.q=Math.min(60,Math.max(1,s.q+(k==='more'?1:-1)));return draw('home',true)}
   if(k.startsWith('tier')){s.t=Number(k.slice(4));return draw('home',true)}
   if(k.startsWith('style')){s.style=Number(k.slice(5));return draw('custom',true)}
   if(k.startsWith('note')){s.note=notes[Number(k.slice(4))];return draw('custom',true)}
   if(k==='preview'){previous=page;return draw(k)}
   if(k==='history')return list('history');
   if(k==='reload')return list(page,order?.id,true);
   if(k.startsWith('order')){order=orders[Number(k.slice(5))];return draw('order')}
   if(k==='pay'||k==='authorize'){
     const data=requestData();
     if(s.admin&&!data.reason)throw Error('Ajoute un motif au don.');
     const fingerprint=JSON.stringify(data);
     if(!request||request.fingerprint!==fingerprint)request={id:crypto.randomUUID(),fingerprint};
     const o=await api(s.admin?'gift_grant':'gift_order',{...data,request:request.id});
     await list('order',o.id);request=null;return;
   }
   if(k==='ref')return copy(order.id);
   if(k==='cancel'){
     if(confirm('Annuler cette commande non réglée ?')){await api('gift_cancel',{id:order.id});await list('history')}
     return;
   }
   if(k==='lookup'){
     checkId=f.value('id').trim();
     const item=await api('gift_lookup',{id:checkId});
     page='confirm';
     return show(bar('Vérifier le paiement')+intro(esc(item.pseudo),summaryLine(item))+`<code>${esc(checkId)}</code>`+btn('confirm','Je confirme avoir reçu '+item.amount/100+' $')+text('back','Retour'));
   }
   if(k==='confirm'){
     await api('gift_confirm',{id:checkId});draw('home');return f.message('Liens disponibles dans Mes cadeaux de l’acheteur.');
   }
   const action=k.match(/^(copy|share|replace)(\d+)$/);
   if(action){
     const c=order.cards[Number(action[2])];
     const url=giftLink('cadeau',c.token);
     if(action[1]==='replace'){
       if(!confirm('Invalider l’ancien lien et en créer un autre ?'))return;
       await api('gift_replace',{id:c.id});
     }else if(action[1]==='copy'||!navigator.share){
       await copy(url);f.message('Lien privé à partager avec une seule personne.');return;
     }else{
       await navigator.share({title:'Pro Versets+',text:'Un cadeau pour toi · 15 mois de '+tiers[order.tier-1],url});
       await api('gift_sent',{id:c.id});
     }
     return list('order',order.id,true);
   }
   if(k==='retry')return giftPage(initial);
   draw(k);
 });
 show(brand+intro('Cadeaux','Chargement…'));
 list(initial).catch(e=>{
   show(brand+intro('Cadeaux',esc(e.message))+btn('retry','Réessayer')+text('exit','Revenir à Focus'));
 });
}

// Lien privé dans le fragment : le serveur web ne reçoit que /recevoir.
const linkPattern=/^#\/(cadeau|activation|pass)\/([a-f0-9]{64})$/i;
const installed=()=>!!window.PV_NATIVE?.platform||navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const onIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const onAndroid=()=>/Android/i.test(navigator.userAgent);
const giftLink=(kind,token)=>PV.util.publicOrigin()+'/recevoir#/'+kind+'/'+token;
const pendingLink='pv.install.retour';
let installPrompt;
window.addEventListener('beforeinstallprompt',event=>{
 if(linkPattern.test(location.hash)){event.preventDefault();installPrompt=event}
});
function resumeInstall(){
 if(location.pathname==='/recevoir')history.replaceState(null,'','/'+location.search+location.hash);
 if(!installed()||location.hash||location.search)return;
 try{
   const pending=JSON.parse(localStorage.getItem(pendingLink));
   localStorage.removeItem(pendingLink);
   if(pending?.until>Date.now()&&linkPattern.test(pending.hash))history.replaceState(null,'',location.pathname+pending.hash);
 }catch{}
}
async function delivery(kind,raw){
 const token=raw.toLowerCase(), gift=kind==='cadeau', paid=kind==='activation';
 const f=frame(host(),true),show=f.render;
 const user=PV.online.account;
 const live=()=>f.pane.isConnected&&location.hash.split('?')[0].toLowerCase()==='#/'+kind+'/'+token;
 const repeat=()=>delivery(kind,token);
 const exit=()=>go('/focus');
 const head=title=>`<div class="bar">${circle('exit','back','Retour à Focus')}<h2>${title}</h2><span></span></div>`;
 const alias=user?`@${esc(user.pseudo)}`:'';
 let data,model;
 const displayTitle=gift?'Mon cadeau':'Mon pass';
 const identify=()=>login(host(),repeat,{embed:true,cancel:exit,back:`/${kind}/${token}`});
 const showError=err=>{
   if(!live())return;
   show(head(displayTitle)+brand+intro('Accès indisponible',esc(err.message))+
     (PV.online.account?btn('switch','Changer de compte','btn flat'):btn('login','Me connecter'))+
     text('retry','Réessayer')+text('exit','Revenir à Focus'));
 };
 function install(){
   const store=(url,label)=>`<a class="btn primary" data-store href="${url}" rel="noreferrer">${label}</a>`;
   const apple=store('https://apps.apple.com/app/id6844589559','Installer sur iPhone');
   const android=store('https://play.google.com/store/apps/details?id=com.proversetsplus.app','Installer sur Android');
   const visual=model?card(model):medal(gift?'gift':'check');
   show(head(gift?'Un cadeau t’attend':'Ton pass t’attend')+visual+
    `<p class="center">Après l’installation, touche à nouveau le lien reçu pour retrouver ${gift?'ton cadeau':'ton pass'}.</p>`+
    `<div class="bottom stack">${onIOS()?apple:onAndroid()?android:apple+android}`+
    text('login','Continuer dans le navigateur')+
    `<details class="install-help"><summary>Déjà installé ou sur le Web ?</summary><p>Si le lien reste dans ton navigateur, connecte-toi ici avec ton compte Pro Versets+.</p>`+
    (onIOS()?'<p>Pour installer la version web, utilise Partager puis « Sur l’écran d’accueil » dans Safari.</p>':btn('install','Installer la version web','btn flat'))+
    `</details></div>`);
 }
 async function installedBefore(){
   if(installed()||user||read('pv.lastPseudo'))return true;
   // Un marqueur sans secret évite de renvoyer vers la boutique au second clic.
   try{
     const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
     const id=Array.from(new Uint8Array(bytes).slice(0,12)).join('.');
     const key='pv.retour.'+id,again=Number(read(key))>Date.now();
     localStorage.setItem(key,String(Date.now()+7*86400000));
     return again;
   }catch{return false}
 }
 async function result(fresh){
   const start=data.start, end=data.end||data.until;
   const expired=Date.parse(end)<=Date.now(),future=Date.parse(start)>Date.now();
   const label=gift||paid?tiers[data.tier-1]:data.tier==='premium'?'Premium':'Classique';
   const title=expired?'Pass expiré':future?'Pass programmé':gift&&fresh?'Cadeau activé !':fresh?'Pass activé !':'Pass déjà activé';
   const dates=(start?line('Début',when(start)):'')+line('Fin de validité',when(end));
   if(!live())return;
   show(`<div class="center">${brand}</div><div class="center ${fresh&&!expired?'unseal':''}">${medal(expired?'clock':'check')}<h1>${title}</h1></div>`+
     `<div class="card stack">${line('Compte',alias)}${line('Abonnement',label)}${dates}</div>`+
     (future?info('calendar','Tes jours restants sont conservés. Ce pass prendra automatiquement le relais.'):'')+
     `<div class="bottom stack">${btn('exit','Continuer '+icon('arrow'))}${gift&&!expired?(data.thanks?status('Merci envoyé'):text('thanks','Remercier '+esc(data.sender))):''}</div>`);
   try{localStorage.removeItem(pendingLink)}catch{}
   if(fresh||!expired)await Promise.allSettled([PV.online.refresh(),PV.passes.refresh()]);
 }
 f.listen(async k=>{
   if(!live())return;
   if(k==='exit')return exit();
   if(k==='login')return identify();
   if(k==='retry')return repeat();
   if(k==='account')return go('/compte');
   if(k==='cloud')return PV.online.switchSpace('web');
   if(k==='switch'){await PV.online.signout();return identify()}
   if(k==='install'){
     if(!installPrompt)return f.message('Ouvre le menu du navigateur et choisis « Installer » ou « Ajouter à l’écran d’accueil ».');
     const prompt=installPrompt;installPrompt=null;
     try{localStorage.setItem(pendingLink,JSON.stringify({hash:location.hash,until:Date.now()+30*60000}))}catch{}
     await prompt.prompt();
     const choice=await prompt.userChoice;
     if(choice.outcome!=='accepted'){try{localStorage.removeItem(pendingLink)}catch{}}
     else if(live())identify();
     return;
   }
   if(k==='accept'&&gift){
     if(!user||user.id!==PV.online.account?.id)return repeat();
     try{
       data=await api('gift_redeem',{token,recipient:user.id});
       return result(!data.already);
     }catch(err){return showError(err)}
   }
   if(k==='thanks')return show(head('Un mot de merci')+'<label class="field">Ton message<textarea data-key="thanks" maxlength="180">Merci pour ce cadeau ! J’ai hâte de commencer.</textarea></label>'+btn('send','Envoyer mon merci')+text('exit','Plus tard'));
   if(k==='send'){
     const value=f.value('thanks').trim();
     if(!value)throw Error('Écris ton message ou choisis « Plus tard ».');
     await api('gift_thanks',{token,text:value});data.thanks=value;return result(false);
   }
 });
 if(!/^[a-f0-9]{64}$/.test(token))return show(head(displayTitle)+intro('Lien incomplet','Demande à l’expéditeur de renvoyer le lien complet.')+btn('exit','Continuer'));
 if(PV.online.legacy&&kind!=='pass')return show(head(displayTitle)+brand+intro('Retrouve ton pass','Ce lien utilise ton compte Pro Versets+ en ligne. Ton ancien compte mobile restera accessible dans Mon compte.')+btn('cloud','Utiliser mon compte en ligne')+text('exit','Retour'));
 show(brand+intro(displayTitle,'Ouverture du lien…'));
 try{
   const returning=await installedBefore();
   if(!live())return;
   if(gift){
     data=await api('gift_preview',{token});
     if(!live())return;
     if(data.unavailable)return show(head(displayTitle)+intro('Cadeau réservé','Ce cadeau est destiné à un autre compte.')+btn('switch','Changer de compte')+text('exit','Retour'));
     if(data.used)return show(head(displayTitle)+intro('Cadeau déjà activé','Connecte-toi au compte qui a reçu ce cadeau pour le consulter.')+btn('login','Me connecter')+text('exit','Retour'));
     if(data.tier)model={i:2,q:1,t:data.tier-1,to:data.caption,note:data.note,style:data.style,sender:data.sender};
   }
   if(!user)return returning?identify():install();
   if(user.id!==PV.online.account?.id)return repeat();
   if(!gift){
     if(document.visibilityState==='hidden'){
       const onVisible=()=>{if(!document.hidden){document.removeEventListener('visibilitychange',onVisible);if(live())repeat()}};
       document.addEventListener('visibilitychange',onVisible);return;
     }
     data=await api(paid?'pass_redeem':'access_redeem',{token});
     return result(!data.already);
   }
   if(data.activated)return result(false);
   if(data.mine)return show(head('Aperçu de ma carte')+card(model)+text('exit','Retour'));
   show(head(displayTitle)+card(model)+`<div class="card stack">${line('Pour',alias)}${line('Fin de validité',when(data.end))}</div>`+
     (Date.parse(data.start)>Date.now()+60000?info('calendar','Tes 15 mois commenceront le '+when(data.start)+', après ton abonnement actuel.'):'')+
     `<div class="bottom stack">${btn('accept',icon('gift')+'Accepter mon cadeau')}${text('switch','Changer de compte')}</div>`);
 }catch(err){showError(err)}
}

PV.identity={prepare,connect,start,complete,login,giftPage,delivery,giftLink};
})(window.PV);
