(function(PV){
'use strict';
const paths={
 book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
 crown:'M3 7L7 11 12 4 17 11 21 7 19 17H5ZM6 20H18',
 star:'M12 2L15 8 22 9 17 14 18 21 12 18 6 21 7 14 2 9 9 8Z',
 check:'M4 12l5 5L20 6',arrow:'M4 12H20M14 6L20 12 14 18',close:'M6 6L18 18M6 18L18 6',
 next:'M9 6L15 12 9 18',compare:'M3 6H19L15 2M21 18H5L9 22M3 12H21',
 clock:'M12 3A9 9 0 1 1 11.99 3M12 7V12L15 14',
 lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
 calendar:'M4 5H20V21H4ZM4 10H20M8 3V7M16 3V7M8 15L11 18 16 13',
 link:'M9 15L15 9M13 6L15 4A4 4 0 0 1 21 10L18 13M11 18L9 20A4 4 0 0 1 3 14L6 11',
 group:'M3 20V18A6 5 0 0 1 15 18V20M9 11A4 4 0 1 1 9.01 11M16 4Q22 8 16 11M18 14Q22 15 21 20',
 chart:'M4 19V13H7V19ZM11 19V9H14V19ZM18 19V4H21V19Z',
 game:'M6 6H18Q21 6 22 18Q21 22 16 16H8Q3 22 2 18Q3 6 6 6M6 11H10M8 9V13M15 12H15.3M18 10H18.3',
 voice:'M4 10H8L13 5V19L8 14H4ZM17 9Q20 12 17 15M20 6Q25 12 20 18'
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';

const tiers=['Gratuit','Pro','Pro+'],prices=[0,2,5];
const data=[
 ['Bible et recherche',['3 / jour','Illimité','Illimité'],'Bible Louis Segond 1910, recherche par mot ou référence, lecture vocale et fiche du passage. Le quota concerne les ouvertures de la Bible.'],
 ['Jeux et Parcours',['5 / jour','Illimité','Illimité'],'Parcours des douze tribus, mots-clés, références et corrections vocales. Les parties de Défi sont comprises dans ce même quota.','La dictée vocale en Défi et les parcours thématiques sont inclus.'],
 ['Entraînement',['3 / jour','Illimité','Illimité'],'Listes de mémorisation et test de maîtrise à partir de 10 passages à renforcer.','Ajoute aussi des références depuis une photo.'],
 ['Notes et méditation',['Local','Synchro','Synchro'],'Favoris, marque-pages, surlignage, notes et journal de méditation.','Retrouve tes annotations synchronisées sur tes appareils.'],
 ['Défis à distance',['Participer','Créer','Créer'],'Joue entre amis ou rejoins un défi à distance sur invitation.','Organise aussi tes propres défis à distance.'],
 ['Plans de lecture',['1 actif','Illimité','Illimité'],'Construis ta feuille de route et choisis les passages à lire.','Gère plusieurs plans en parallèle et personnalise tes rappels.'],
 ['Calendrier et projections',['Jour','Complet','Complet'],'Consulte tes engagements du jour.','Affiche la semaine, le mois ou l’année. Repère à l’avance les journées trop chargées et répartis tes séances.'],
 ['Bilans et coaching',['Bilan','Avancé','Avancé'],'Retrouve tes résultats à la fin de chaque partie.','Consulte tes courbes, tes rattrapages et le respect de tes engagements par activité. Les conseils du coach tiennent compte de tes résultats.'],
 ['Studios et personnalisation',['','Inclus','Inclus'],'','Choisis le style de ton studio et les conseils du coach sur ta progression, tes révisions et ta feuille de route.'],
 ['Studio Bonus Kids',['','Famille','Suivi'],'','Les enfants jouent et progressent en famille avec des questions adaptées à leur âge.','Suis chaque profil et organise des défis entre enfants avec accord parental.'],
 ['Supervision et plans de groupe',['','','Inclus'],'','','Crée un groupe, invite ses membres par lien privé et partage un plan de lecture. Les invités peuvent rejoindre gratuitement avec leurs quotas habituels.'],
 ['Rapports de groupe',['','','Inclus'],'','','Suis le calendrier collectif, les prévisions, la participation et les progrès individuels avec accord. Compare deux périodes et exporte le bilan en PDF. Les notes et prières restent privées.']
];
const count=i=>data.filter(r=>r[1][i]).length;
const titles=['Découverte','Progression','Supervision'];

const cards=[
 [['game','5 parties par jour'],['book','3 ouvertures de la Bible par jour'],['star','3 entraînements par jour'],['calendar','1 plan de lecture et ton calendrier du jour'],['chart','Parcours des 12 tribus et bilan de partie']],
 [['game','Jeux, Bible et entraînements illimités'],['book','Plans de lecture et rappels personnalisés'],['calendar','Calendrier de suivi et prévisions de charge'],['chart','Bilans, courbes et conseils du coach'],['crown','Studios premium et personnalisation avancée']],
 [['star','Tous les avantages de Pro'],['group','Supervision de groupes et profils enfants'],['book','Plans de lecture partagés'],['calendar','Calendrier du groupe et suivi individuel'],['chart','Rapports collectifs et export PDF']]
];

Object.assign(paths,{back:'M15 5L8 12 15 19',menu:'M4 5H20M4 12H20M4 19H20',undo:'M4 10A8 8 0 1 1 5 18M4 4V10H10',info:'M12 2a10 10 0 1 1-.01 0M12 11V16M12 7V7.3',card:'M2 5H22V19H2ZM2 10H22M6 15H10',box:'M3 6H21V20H3ZM7 6V4H17V6M3 11H21M10 11V14H14V11',history:'M3 11A9 9 0 1 1 6 19M3 5V11H9M12 7V12L16 14',up:'M5 16L12 9 19 16M5 10L12 3 19 10M12 11V21',bell:'M3 18Q6 15 6 10A6 6 0 0 1 18 10Q18 15 21 18ZM10 21H14M12 4V2',whatsapp:'M4 17A10 10 0 1 1 8 21L3 22ZM8 7Q6 14 15 17L17 14 14 13 13 14Q10 13 10 11L11 10 10 7Z'});
const labels=['Mon profil','Mon abonnement','Choisir mon pass','Comparer les 12 accès','Passer à Pro+','Paiement et activation','Mon historique','Fin d’abonnement','Quota atteint'];
const money=c=>(c/100).toLocaleString('fr-FR',{minimumFractionDigits:c%100?2:0,maximumFractionDigits:2})+' $';
const day=86400000;
const date=d=>new Date(d).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).replace(/^1 /,'1er ');
const days=(a,b)=>Math.max(0,Math.round((b-a)/day));
function plus15(d){
 const x=new Date(d),m=x.getUTCMonth()+15,y=x.getUTCFullYear();
 return Date.UTC(y,m,Math.min(x.getUTCDate(),new Date(Date.UTC(y,m+1,0)).getUTCDate()));
}

const button=(k,s,c='act primary')=>`<button type="button" class="${c}" data-do="${k}">${s}</button>`;
const help=s=>`<p class="info">${icon('info')}<span>${s}</span></p>`;
const link=(k,t)=>button(k,t,'link');
const item=(k,ic,t,s='')=>button(k,icon(ic)+`<span class="col">${t}${s?`<small>${s}</small>`:''}</span>`+icon('next'),'item');
const list=(...a)=>`<div class="list">${a.join('')}</div>`;
const section=(t,b)=>`<details><summary>${t}</summary><div class="detail">${b}</div></details>`;
const pair=(a,b,cl='')=>`<div class="between ${cl}"><span>${a}</span><b>${b}</b></div>`;
const dim=s=>`<p class="dim">${s}</p>`;
const choice=(opts,sel,prefix)=>`<div class="switch">${opts.map((x,i)=>`<button data-do="${prefix}${i}" aria-pressed="${i===sel}">${x}</button>`).join('')}</div>`;
const art=(t,hint,title,sub,active=false)=>`<div class="t${t}"><div class="art">${active?'<span class="status">Actif</span>':''}<div class="cap">${icon(['book','star','crown'][t])}${hint}</div><h2>${title}</h2>${sub}${t?'':'<img alt="" src="assets/img/relief/studio-book.webp">'}</div></div>`;

const markup=`<main class="phone"><header class="top"></header><div id="screen"></div><footer class="foot"></footer></main>
<dialog aria-labelledby="ttl"><div class="top"><h2 id="ttl"></h2><button class="circle" id="close" aria-label="Fermer" data-do="close"></button></div><div id="content"></div></dialog>
`;

const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const types={new:'Activation',renew:'Renouvellement',keep:'Changement de pass',restart:'Nouveau pass'};
const activities={game:'Parties',bible:'Ouvertures de la Bible',training:'Entraînements'};
const utc=d=>Date.parse(new Date(d).toISOString().slice(0,10));
PV.passScreen=function(initial,arg){

 const api=PV.online.api, service=PV.passes;
 const host=document.createElement('dialog');
 if(document.getElementById('pv-membership'))return;
 host.id='pv-membership';
 host.setAttribute('aria-label','Profil et abonnements');
 host.style.cssText='position:fixed;inset:0;margin:auto;background:#051a3b;color:white;width:min(100vw,460px);height:min(100dvh,910px);max-width:100%;max-height:100%;padding:0;border:none;overflow:hidden;border-radius:clamp(0px,100vw - 460px,22px);box-shadow:0 0 0 100vmax #010919b8';
 const pane=document.createElement('div');
 pane.style.height='100%';host.append(pane);
 const root=pane.attachShadow({mode:'open'});
 root.innerHTML='<link rel="stylesheet" href="assets/css/subscription.css?v=2.48.0">'+markup;
 const $=s=>root.querySelector(s),modal=$('dialog'),sc=$('#screen');
 const close=()=>{if(modal.open)modal.close();host.close();host.remove();window.removeEventListener('hashchange',close)};
 document.body.append(host);host.showModal();
 window.addEventListener('hashchange',close);
 host.addEventListener('cancel',e=>{if(!modal.open){e.preventDefault();back()}});
 $('#close').innerHTML=icon('close');
 let scheduled=[],isGift=false;
 let cur=initial,subscribed,from,end,today,plan=initial===2?arg:1,upgrade=0,order,events,stack=[],expired,offline=false;
 const owner=PV.online.account?.pseudo;
 const name=esc(owner||PV.store.state.profile.name||'Invité');
 function sync(){
   const data=service.state();
   today=utc(Date.now());subscribed=data.tier;
   end=data.last?utc(data.last.end):0;from=data.last?utc(data.last.from||data.last.at):0;
   expired=!!end&&!subscribed;
   isGift=data.last?.op==='gift'&&!!subscribed;
   scheduled=data.history.filter(x=>x.at&&Date.parse(x.from)>Date.now()).sort((a,b)=>Date.parse(a.from)-Date.parse(b.from));
   events=data.history.filter(x=>x.op!=='gift').map(x=>({kind:types[x.op],t:x.tier,cost:x.cost,credit:x.credit,expiredLink:x.expiredLink,id:x.id,at:Date.parse(x.paid),until:x.at?utc(x.end):0,begins:x.at?utc(x.from):0}));
   for(const e of events.filter(x=>!isGift&&x.until&&x.t===subscribed&&x.begins<=from)){
     if(e.until>=from)from=Math.min(from,e.begins);
   }
 }
const remaining=()=>days(today,end);
function pricing(opt,at=today){
 const ratio=events.filter(e=>e.t===1 && e.until>at && (!scheduled.some(x=>x.op==="gift")||e.until<=end)).reduce((sum,e)=>{
   const first=e.begins||e.at;
   return sum+days(Math.max(at,first),e.until)/days(first,e.until);
 },0);
 const credit=Math.round(200*ratio);
 const price=opt?500-credit:Math.max(1,Math.round(300*ratio));
 return {kind:opt?'Nouveau pass':'Changement de pass',t:2,cost:price,credit,before:credit+price,at:today,until:opt?plus15(today):end,oldEnd:end,opt,};
}
function openSheet(title,content){
 $('#ttl').textContent=title;$('#content').innerHTML='<div class="stack">'+content+'</div>';if(!modal.open)modal.showModal();$('#content').scrollTop=0;
}

 function view(title,body,foot=''){
   $('header').innerHTML=`<button class="circle" data-do="back" aria-label="Retour">${icon('back')}</button><h1>${title}</h1><button class="circle" data-do="exit" aria-label="Fermer">${icon('close')}</button>`;
   sc.innerHTML=`<section class="stack enter">${offline?help('Connexion indisponible. Dernier état connu de ton compte.') :''}${body}</section>`;sc.scrollTop=0;
   $('.foot').innerHTML=foot;
 }
 function go(i,replace=false){
   if(modal.open)modal.close();
   if(!replace&&cur!==i)stack.push(cur);
   cur=i;
   [profile,sub,offers,compare,migrate,pay,historyPage,expiry,limits][i]();
 }
 function back(){if(stack.length)go(stack.pop(),true);else close()}
 function home(){stack=[];go(0,true)}
function pass(){
 const t=subscribed;
 if(!t)return `<div class="pass">${art(0,'Mon abonnement','Gratuit','<b>8 accès inclus</b>')}<div class="inside">${dim(expired?'Ton pass a expiré. Tes données sont conservées.':'5 parties, 3 lectures et 3 entraînements par jour.')}</div></div>`;
 const n=remaining(),pct=Math.min(100,100*n/Math.max(1,days(from,end)));
 return `<div class="pass">${art(t,'Mon abonnement',tiers[t],`<b>Expire le ${date(end)}</b>`,true)}
 <div class="inside">${pair('Durée restante',`<span class="gold">${n} jour${n===1?'':'s'}</span>`)}<div class="track"><b style="width:${pct}%"></b></div>
 <div class="between mini"><span>Depuis le ${date(from)}</span><span>${Math.round(pct)} % restants</span></div></div></div>`;
}

 function profile(){
   const t=subscribed,alert=service.notice();
   const level=Math.floor(PV.store.attempts.length/20)+1;
   const who=`<span class="avatar">${esc(Array.from(owner||PV.store.state.profile.name||'I')[0].toUpperCase())}</span><span class="col"><b>${name}</b><small style="display:block">Modifier mon profil</small></span><span class="tag">Niv. ${level}</span>`;
   const extra=t===1?`<div class="banner"><div class="row gold">${icon('group')}<b>Avec Pro+</b></div><p>Invite ton groupe et suis les progrès de chacun.</p></div>`:'';
   view(labels[0],button('edit',who,'profile')+button('sub',pass(),'block')+
     (alert?list(item('expiry','bell',alert)): '')+
     list(item('sub','card','Gérer mon abonnement'),item('gifts','box','Offrir un abonnement'),item('sent','history','Mes cadeaux'),item('benefits','book','Mes '+count(t)+' accès'),item('history','history','Historique des paiements'),item('receive','link','Activer un pass reçu'),item('account','menu',owner?'Compte et connexion':'Créer un compte ou se connecter'))+extra,
     isGift?button('sub','Gérer mon pass offert'):t===1?button('upgrade','Passer à Pro+ · '+money(pricing(0).cost)+' '+icon('arrow'))+dim('Ton échéance du '+date(end)+' reste la même.'):t===2?button('renew','Prolonger mon pass'):button('offers','Découvrir les pass'));
 }
function sub(){
 const t=subscribed;
 const panel=t?`<div class="panel">${pair('Activation',date(from))}${pair('Fin de validité',date(end))}
 ${t===1&&!isGift?pair('Valeur restante',`<span class="credit">${money(pricing(0).credit)}</span>`):''}
 ${pair('Renouvellement','Manuel')}</div>`:help('Le pass gratuit est sans limite de durée. Les compteurs sont remis à zéro à minuit.');
 view(labels[1],pass()+panel+(isGift?dim('Pass offert · 15 mois'): '')+scheduled.map(x=>dim((x.op==='gift'?'Cadeau ':'Prolongation ')+tiers[x.tier]+' · du '+date(utc(x.from))+' au '+date(utc(x.end)))).join('')+list(item('gifts','box','Offrir un abonnement'),item('benefits','book','Mes '+count(t)+' accès'),item('offers','compare','Voir les offres'),...(t?[item('renew','calendar','Prolonger de 15 mois','À partir du '+date(scheduled.length?utc(scheduled.at(-1).end):end))]:[item('quota','clock','Mes limites du jour')]),item('receive','link','Activer un pass reçu'),item('history','history','Mon historique')),
 isGift?button('offers','Voir les offres'):t===1?button('upgrade','Passer à Pro+ · '+money(pricing(0).cost)):t?button('renew','Renouveler Pro+ · 5 $'):button('offers','Choisir un pass'));
}
function benefits(t){
 const rows=data.filter(r=>r[1][t]).map(r=>section(`<span class="col">${r[0]}</span><small class="gold">${r[1][t]}</small>`,r.slice(2,t+3).filter(Boolean).join(' '))).join('');
 openSheet(tiers[t]+' · '+count(t)+' accès',list(rows)+button('compare','Comparer les pass','act'));
}
function selectOffer(t){
 if(!t||t<subscribed)return home();
 if(t===subscribed)return checkout(t);
 if(subscribed===1&&t===2&&!isGift)return go(4);
 return checkout(t);
}
function cta(t){
 const label=t===0?(subscribed?'Garder mon pass':'Rester en gratuit'):subscribed===t?'Prolonger '+tiers[t]:t<subscribed?'Garder Pro+':subscribed===1&&t===2&&!isGift?'Passer à Pro+ dès '+money(pricing(0).cost):'Choisir '+tiers[t]+' · '+money(prices[t]*100);
 return button('pick'+t,label);
}
function offers(){
 const t=plan;
 view(labels[2],choice(tiers.map((s,i)=>s+`<small>${prices[i]} $</small>`),t,'plan')+
 `<div class="pass">${art(t,titles[t],tiers[t],`<b>${t?prices[t]+' $ pour 15 mois':'Sans limite de durée'}</b>`,subscribed===t)}
 <div class="benefits">${cards[t].map(([ic,txt])=>`<p><span class="ic">${icon(ic)}</span>${txt}</p>`).join('')}</div>
 ${button('features',icon('book')+`<span class="col">Voir les ${count(t)} accès</span>`+icon('next'),'item line')}</div>`+
 help(isGift?'Le nouveau pass commencera après tes pass en cours et à venir.':t===2&&subscribed===1?'La valeur restante de ton pass Pro sera déduite du prix de Pro+.':'Tarifs promotionnels en dollars US. Paiement unique pour 15 mois, sans renouvellement automatique.'),
 cta(t)+link('compare',icon('compare')+'Comparer les 12 accès'));
}
function compare(){
 const rows=data.map(r=>{
 const desc=r.slice(2).map((s,i)=>s?'<p><b>'+tiers[i]+'</b> · '+s+'</p>':'').join('');
 return '<details><summary class="grid"><span>'+r[0]+'</span>'+r[1].map(v=>'<span>'+(v==='Inclus'?icon('check').replace('aria-hidden="true"','aria-label="Inclus" role="img"'):v||'—')+'</span>').join('')+'</summary><div class="detail">'+desc+'</div></details>';
 }).join('');
 view(labels[3],dim('Touche une ligne pour découvrir le détail.')+'<div class="table"><div class="grid head"><span>Accès</span><span>Gratuit</span><span class="gold">Pro</span><span>Pro+</span></div>'+rows+'</div>',subscribed===1?cta(2):subscribed===2?button('sub','Mon abonnement'):'<div class="row">'+button('pick1','Pro · 2 $')+button('pick2','Pro+ · 5 $','act')+'</div>');
}

function receipt(o){
 return `<div class="panel receipt">${o.credit!==undefined?pair(o.opt?'Pro+ pour 15 mois':'Pro+ pour '+remaining()+' jours',money(o.before))+pair('Crédit de ton pass Pro','− '+money(o.credit),'credit'):pair('Pass '+tiers[o.t]+' · 15 mois',money(o.cost))}${pair('<b>À payer</b>',`<span class="big gold">${money(o.cost)}</span>`,'line')}${pair('Date de fin',date(o.until))}</div>`;
}
function migrate(){
 const extended=end>plus15(today)||scheduled.some(x=>x.op==='gift');
 if(extended)upgrade=0;
 const o=pricing(upgrade);
 const option=(n,title,sub)=>`<button class="option" aria-pressed="${upgrade===n}" data-do="option${n}"><span class="radio"></span><span class="col"><b>${title}</b><small>${sub}</small></span><b class="gold big">${money(pricing(n).cost)}</b></button>`;
 view(labels[4],`<div class="pass">${art(2,'Changement de pass','Pro → Pro+',`<b>${remaining()} jour${remaining()>1?'s':''} de Pro à déduire</b>`)}</div>
 <div class="between"><h3>Choisis ta durée</h3><span class="mini gold">${date(today)}</span></div>
 ${option(0,'Garder mon échéance','Jusqu’au '+date(end))}${extended?help('Conserve ton échéance pour garder tous tes jours et tes pass à venir.'):option(1,'Repartir pour 15 mois','Jusqu’au '+date(plus15(today)))}
 ${receipt(o)}${list(section("Comment est calculé le crédit ?",`<p>Il reste ${remaining()} jours sur ${days(from,end)}. Pour chaque période payée, le crédit correspond au tarif Pro multiplié par la fraction de jours inutilisés. Il est déduit une seule fois.</p><p>${upgrade?'Le nouveau pass démarre le '+date(today)+'. Le crédit est déduit du tarif de 5 $.':'Tu paies la différence de 3 $ entre les deux pass au prorata des jours restants.'} Le montant à payer est arrondi au centime. Les montants affichés tiennent compte de cet arrondi.</p>`))}`,
 button('pay','Continuer · '+money(o.cost)+' '+icon('arrow')));
}

 function login(page,target){
   close();
   const box=document.createElement('div');
   box.className='pv-online';
   const entry=PV.modal.open({title:'Connecte-toi pour continuer',body:box});
   PV.social.showAuth(box,()=>{PV.modal.close(entry);service.open(page,target)});
 }
 async function checkout(t){
   if(!owner)return login(2,t);
   const q=await api('pass_order',{tier:t,op:upgrade?'restart':'keep'});
   if(!host.isConnected||owner!==PV.online.account?.pseudo)return;
   if(!q.id)throw Error('Commande indisponible.');
   order={...q,t:q.tier,until:Date.parse(q.until),opt:q.op==='restart',before:q.cost+q.credit};
   if(!['restart','keep'].includes(q.op))delete order.credit;
   go(5);
 }
 function pay(){
   const o=order;
   const msg=`Bonjour, je souhaite régler le pass ${tiers[o.t]} de @${owner} pour ${money(o.cost)} US. Commande ${o.id}. Merci de vérifier le montant et de m’indiquer comment payer.`;
   order.message=msg;
   const valid=new Date(o.validUntil).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});
   view(labels[5],`<div class="between"><span class="cap">Pass ${tiers[o.t]} · @${name}</span><span class="tag">${types[o.op]}</span></div>`+
     receipt(o)+`<div class="panel stack"><h3>Règlement sur WhatsApp</h3>${['Envoie la demande au +237 699 742 342.','Vérifie le montant avec le gestionnaire avant de payer.','Ouvre le lien privé reçu et active ton pass.'].map((x,i)=>`<div class="row"><span class="num">${i+1}</span><span class="col">${x}</span></div>`).join('')}</div>`+
     help('Devis valable jusqu’au '+valid+'. '+(o.op==='keep'?'Active ton lien avant la fin du pass actuel. Ton échéance reste la même.':o.op==='renew'?'Tes 15 mois s’ajoutent à la période actuelle.':'La date de fin dépend du jour d’activation.'))+
     list(section('Voir mon message',esc(msg))),button('message',icon('whatsapp')+'Continuer sur WhatsApp')+link('receive','J’ai reçu mon lien'));
 }
 function historyPage(){
   const expense=events.reduce((s,x)=>s+x.cost,0);
   view(labels[6],`<div class="pass">${art(subscribed,'Total réglé',money(expense),`<b>${events.length} paiement${events.length>1?'s':''} · ${name}</b>`)}</div>`+
     (events.length?events.map((o,i)=>`<div class="panel"><div class="row"><span class="circle credit">${icon('check')}</span><div class="col"><b>${o.kind} · ${tiers[o.t]}</b><div class="mini">${date(o.at)}</div></div><b class="gold">${money(o.cost)}</b></div><div class="line">${pair('Échéance',o.until?date(o.until):o.expiredLink?'Délai dépassé':'À activer')}</div>${link('receipt'+i,'Voir le reçu '+icon('next'))}</div>`).join(''):dim('Aucun paiement enregistré.')),button('home','Revenir au profil','act'));
 }
 function proof(i){
   const o=events[i];
   openSheet('Reçu de paiement',`<div class="panel stack"><span class="cap">Pass ${tiers[o.t]} · ${name}</span>${pair('Date',date(o.at))}${pair('Opération',o.kind)}${o.credit?pair('Crédit déduit',money(o.credit)):''}${pair('Montant réglé',money(o.cost),'gold')}${pair('Fin de validité',o.until?date(o.until):o.expiredLink?'Délai dépassé':'À activer')}<small>Commande ${esc(o.id)}</small></div>`+(o.expiredLink?help('Contacte le gestionnaire avec ce numéro de commande pour vérifier ton règlement.'):button(o.until?'close':'receive',o.until?'Fermer':'Activer mon pass','act')));
 }
 function expiry(){
   view(labels[7],`<div class="coin">${icon('bell')}</div><h2 class="center">${service.notice()}</h2>`+pass()+help('Après expiration, tu retrouves les limites du pass gratuit. Tes listes et tes résultats sont conservés.'),
     subscribed?button('renew','Prolonger mon pass de 15 mois'):button('offers','Voir les pass'));
 }
 function limits(){
   const m=service.usage(),hit=activities[arg]&&m[arg]>=service.caps[arg];
   view(hit?labels[8]:'Mes limites du jour',`<div class="pass">${art(0,'Pass gratuit',hit?'À demain !':'Aujourd’hui',`<b>${hit?activities[arg]+' · '+m[arg]+'/'+service.caps[arg]:'Mes activités'}</b>`)}</div>`+
     `<div class="panel stack">`+Object.entries(activities).map(([k,label])=>pair(label,`${m[k]} / ${service.caps[k]}`)+`<div class="track"><b style="width:${100*m[k]/service.caps[k]}%"></b></div>`).join('')+'</div>'+
     help('Les compteurs repartent à zéro à minuit. Reprendre la Bible dans les 30 minutes ne consomme aucune ouverture supplémentaire.')+
     `<div class="banner"><b class="gold">Avec Pro · 2 $ pour 15 mois</b><p>Joue, lis et entraîne-toi sans limite.</p></div>`,
     button('offers','Découvrir Pro')+link('exit','Continuer gratuitement'));
 }
 function receive(){
   openSheet('Activer un pass reçu',dim('Colle le lien privé reçu après ton paiement.')+'<input aria-label="Lien privé" id="token" autocomplete="off" placeholder="https://…">'+button('preview','Vérifier le lien'));
 }
 function preview(){
   const match=$('#token').value.trim().match(/(?:^|#\/)(activation|pass|cadeau)\/([a-f0-9]{64})$/i);
   if(!match){$('#token').setCustomValidity('Colle le lien complet reçu.');$('#token').reportValidity();return}
   close();PV.router.go('/'+match[1].toLowerCase()+'/'+match[2]);
 }
 async function dispatch(k){
   if(k.startsWith('receipt'))return proof(+k.slice(7));
   if(k.startsWith('plan')){plan=+k.slice(-1);return offers()}
   if(k.startsWith('pick'))return selectOffer(+k.slice(-1));
   if(k.startsWith('option')){upgrade=+k.slice(-1);return migrate()}
   const actions={
     back,home,exit:close,close:()=>modal.close(),sub:()=>go(1),benefits:()=>benefits(subscribed),features:()=>benefits(plan),compare:()=>go(3),
     offers:()=>{plan=subscribed===1?2:subscribed||1;go(2)},quota:()=>go(8),expiry:()=>go(7),
     gifts:()=>{close();PV.router.go('/cadeaux')},sent:()=>{close();PV.router.go('/mes-cadeaux')},
     history:()=>owner?go(6):login(6),receive,preview,upgrade:()=>go(4),renew:()=>checkout(subscribed),pay:()=>checkout(2),
     edit:()=>{close();PV.screens.transverse.editProfile()},account:()=>{close();PV.router.go('/compte')},
     message:()=>{
       if(Date.now()>=Date.parse(order.validUntil))throw Error('Devis expiré. Reviens au choix du pass pour le recalculer.');
       window.open('https://wa.me/237699742342?text='+encodeURIComponent(order.message),'_blank','noopener,noreferrer');
     }
   };
   return actions[k]?.();
 }
 root.addEventListener('click',async e=>{
   const btn=e.target.closest('[data-do]');if(!btn||btn.disabled)return;
   btn.disabled=true;
   try{await dispatch(btn.dataset.do)}
   catch(err){if(host.isConnected)openSheet('Vérification nécessaire',dim(esc(err.message))+button('close','Retour'))}
   finally{btn.disabled=false}
 });
 sync();go(initial,true);
 const snapshot=JSON.stringify(events);
 if(owner)service.refresh().then(()=>{
   if(!host.isConnected||modal.open||cur!==initial||stack.length)return;
   if(owner!==PV.online.account?.pseudo)return close();
   sync();if(JSON.stringify(events)!==snapshot)go(initial,true);
 }).catch(()=>{if(host.isConnected&&cur===initial&&!modal.open){offline=true;go(initial,true)}});

};
})(window.PV);
