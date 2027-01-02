'use strict';
const api=frameElement.meditation;
let theme=api.theme;document.body.className='t'+theme
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],main=$('main'),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={l:'M15 5l-7 7 7 7',r:'M9 5l7 7-7 7',x:'M6 6l12 12M18 6L6 18',book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',plus:'M12 4v16M4 12h16',edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',stats:'M5 20v-6M12 20V4M19 20V9',star:'M12 1Q13 11 23 12Q13 13 12 23Q11 13 1 12Q11 11 12 1Z',list:'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',full:'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6',back:'M9 3v6H3M15 3v6h6M3 15h6v6M21 15h-6v6',share:'M12 15V2m-5 5 5-5 5 5M5 11H3v10h18V11h-2',sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14',mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3',check:'M4 12l5 5L20 6',pin:'M6 3h12v18l-6-5-6 5Z',cal:'M3 5h18v16H3ZM3 10h18M8 3v4M16 3v4',sun:'M7 10a5 5 0 1 1 10 0l-3 6h-4zM10 20h4',undo:'M8 5L3 10l5 5M3 10h12a5 5 0 0 1 0 10',heart:'M12 21L3 12C-2 3 8 1 12 7C16 1 26 3 21 12Z'}
const I=k=>k?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>':'',B=(s,a,c='',k='',t='')=>'<button class="'+c+'" onclick="'+a+'" '+(t?'title="'+t+'" aria-label="'+t+'"':'')+'>'+I(k)+s+'</button>',icon=(k,a,t,c='ico')=>B('',a,c,k,t),topic=(k,s)=>'<div class=topic>'+I(k)+s+'</div>',row=(s,a,h='',k='')=>B(I(k)+'<span class=fill>'+s+'<small>'+h+'</small></span>'+I('r'),a,'item')
const books = [];
function syncBooks(){api.rows.forEach((r,i)=>books[i]=[esc(r.ref),esc(r.text)])}
syncBooks();
function appearance(){
 sheet('Présentation', ['Le carnet spirituel','Le sanctuaire','Le journal de vie'].map((s,i)=>B('<b>0'+(i+1)+'</b> '+s+(theme===i+1?I('check'):''),'applyTheme('+(i+1)+')','item style'+(i+1))).join('')+'<small>Un seul carnet. Ce choix est conservé pour ton profil.</small>')
}
function applyTheme(n){
 theme=n;api.preference(n);all('.theme').forEach(e=>e.textContent='0'+theme+' ⌄');document.body.className='t'+theme;closeOne();
 let top=$('.paper .sc').scrollTop;draw();$('.paper .sc').scrollTop=top
}
paths.menu='M4 12h1m6 0h2m6 0h1';
const switcher=()=>B('0'+theme+' ⌄','appearance()','badge theme','','Choisir la présentation');
function clean(html){
 const box=document.createElement('template');box.innerHTML=html;
 function visit(node){
  if(node.nodeType===3)return esc(node.data);
  if(node.nodeType!==1)return '';
  if(node.tagName==='BR')return '<br>';
  const content=[...node.childNodes].map(visit).join('');
  const tag=node.style?.backgroundColor?'mark':node.tagName.toLowerCase();
  return ['mark','b','i','strong','em','div','p','ul','ol','li'].includes(tag)?'<'+tag+'>'+content+'</'+tag+'>':content
 }
 return [...box.content.childNodes].map(visit).join('')
}
function task(text){return {text,log:[{n:0,d:day(),note:""}]}}
function hydrateTasks(tasks=[]){return tasks.map(t=>({text:String(t.text),log:t.log.map(l=>({n:[0,1,2,3].includes(l.n)?l.n:0,d:/^\d{4}-\d{2}-\d{2}$/.test(l.d)?l.d:day(),note:l.note}))})).filter(t=>t.log.length)}
function commit(m){m.f=m.f.map(clean);m.plain=m.f.map(plain);return api.persist(m)}
function choosePassage(){api.choose(v=>{syncBooks();start(v,false)})}
function start(v,editing){
 const key=editing?'edit:'+cur().eventId:'new:'+api.rows[v].key;
 if(api.drafts[key]){
   sheet('Brouillon disponible',B('Reprendre · '+books[v][0],'resume('+v+','+editing+')','item','edit')+
   B('Supprimer le brouillon…','discard('+v+','+editing+')','item'));return
 }
 draft=editing?structuredClone(cur()):{id:null,d:day(),v,f:['','',''],rh:[],tasks:[]};
 draft.key=key;tab=0;big=false;editor()
}
function discard(v,editing){if(!confirm('Supprimer définitivement ce brouillon ?'))return;delete api.drafts[editing?'edit:'+cur().eventId:'new:'+api.rows[v].key];api.saveDraft();closeOne();start(v,editing)}
function resume(v,editing){
 closeOne();const key=editing?'edit:'+cur().eventId:'new:'+api.rows[v].key;
 const old=api.drafts[key];
 draft=editing?structuredClone(cur()):{id:null,d:day(),v};
 Object.assign(draft,{key,f:old.f.map(clean),tasks:hydrateTasks(old.tasks),rh:old.rh.map(String)});
 tab=[0,1,2].includes(old.tab)?old.tab:0;big=false;editor()
}
function pending(){
 return Object.keys(api.drafts).map(key=>{
   const edit=key.startsWith('edit:')
   const m=edit?items.find(x=>'edit:'+x.eventId===key):null
   const v=edit?m?.v:api.rows.findIndex(r=>'new:'+r.key===key)
   return {key,v,m,d:day(0,api.drafts[key].updatedAt||m?.at||api.rows[v]?.uses.meditate||Date.now())}
 }).filter(x=>x.v>=0)
}
function openPending(i){
 const p=pending()[i];closeOne()
 if(p.m)jump(p.m.id)
 start(p.v,!!p.m)
}
function chooseEntry(){
 const v=cur()?.v??scope
 const d=pending()
 sheet('Nouvelle méditation',
  (v>=0?row('Sur '+books[v][0],'closeOne();start('+v+',false)','Passage actuel','edit'):'')+
  row('Chercher dans la Bible','closeOne();choosePassage()','','book')+
  (d.length?topic('edit','Brouillons')+d.map((x,i)=>row(books[x.v][0],'openPending('+i+')',fmt(x.d)+' · '+esc(plain(api.drafts[x.key].f.join(' ')).slice(0,60)))).join(''):'')+
  '<details><summary>Mes passages à méditer</summary>'+
  (api.rows.map((r,i)=>r.uses.meditate?row(books[i][0],'closeOne();start('+i+',false)',r.meditations.length+' séance(s)'):'').join('')||'Choisis un premier passage dans la Bible.')+'</details>')
}

const labels=['À commencer','Je commence','Je progresse','J’ai intégré'],colors=['#96a2b4','#f69632','#409eff','#24bb80'],dot=n=>'<i class=dot style="--c:'+colors[n]+'"></i>',day=(n=0,d=new Date())=>{d=new Date(d);d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,0)+'-'+String(d.getDate()).padStart(2,0)},date=d=>new Date(d+'T12:00:00'),fmt=(d,opt={day:'numeric',month:'long'})=>date(d).toLocaleDateString('fr-FR',opt)
let items=api.rows.flatMap((r,v)=>r.meditations.map(ev=>({
 eventId:ev.id,at:ev.at,d:day(0,ev.at),v,
 f:api.fields.map((k,i)=>ev.rich?.[i]!==undefined?clean(ev.rich[i]):esc(ev[k]).replaceAll('\n','<br>')),
 rh:(ev.rhemas||[]).map(String),tasks:hydrateTasks(ev.actions),pin:ev.pinned
}))).sort((a,b)=>a.at-b.at);
items.forEach((m,i)=>m.id=i);
let scope=api.index,latest=items.filter(m=>scope<0||m.v===scope).at(-1),id=latest?.id,D=latest?.d||day(),list=false,tab=0,draft,big=false,rec,zoom=api.reading.zoom||18;
const cur=()=>items.find(m=>m.id===id),pages=()=>items.filter(m=>scope<0||m.v===scope).sort((a,b)=>a.d.localeCompare(b.d)||a.id-b.id),byDay=d=>pages().filter(m=>m.d===d),stage=t=>t.log.at(-1).n
let feedbackTimer
function toast(message){
 const header=all('.panel>header').at(-1)||$('main header')
 if(!header)return
 clearTimeout(feedbackTimer)
 all('.feedback').forEach(e=>e.remove())
 const note=document.createElement('span')
 note.className='feedback';note.setAttribute('role','status');note.textContent=message
 header.append(note);feedbackTimer=setTimeout(()=>note.remove(),2000)
}
function redrawHere(){
 const top=$('.paper .sc').scrollTop,compact=main.classList.contains('compact')
 draw()
 main.classList.toggle('compact',compact)
 $('.paper .sc').scrollTop=top
}
let rememberTimer
function remember(){
 if(!cur()||list)return
 api.remember({eventId:cur().eventId,top:$('.paper .sc').scrollTop,compact:main.classList.contains('compact')})
}
function later(){
 clearTimeout(rememberTimer);rememberTimer=setTimeout(remember,320)
}
function exitJournal(){remember();api.close()}

function closeAll(){all('.overlay').forEach(e=>e.remove());rec?.stop();stopReading()}
function closeOne(){if(!$('.overlay'))return;all('.overlay').at(-1).remove();stopReading()}
function panel(title,html,c='',extra=''){let el=document.createElement('div');el.className='overlay';el.innerHTML='<section role="dialog" aria-label="'+esc(title)+'" class="panel '+c+'"><header class=row><h2 class=fill>'+title+'</h2>'+extra+icon('x',c.includes('edit')?'leave()':'closeOne()','Fermer')+'</header>'+html+'</section>';document.body.append(el)}
const sheet=(s,h)=>panel(s,'<div class=sc>'+h+'</div>')
function jump(to){closeAll();later();id=to;if(scope>=0&&scope!==cur().v)scope=-1;D=cur().d;list=false;draw()}
function selectDay(d){closeAll();D=d;id=byDay(d)[0]?.id;list=false;draw()}
function calendar(d=D){closeOne();let first=d.slice(0,8)+'01',m=date(first),prev=day(-1,m);m.setMonth(m.getMonth()+1);let next=day(0,m);sheet('Mon calendrier','<div class="row between">'+icon('l',"calendar('"+prev+"')",'Mois précédent')+fmt(first,{month:'long',year:'numeric'})+icon('r',"calendar('"+next+"')",'Mois suivant')+'</div><div class=cal>'+Array.from('LMMJVSD').map(s=>'<center>'+s+'</center>').join('')+'<div style="display:none"></div>'+Array((date(first).getDay()+6)%7).fill('<span></span>').join('')+Array.from({length:date(day(-1,m)).getDate()},(_,i)=>{let x=day(i,date(first));return B(i+1,"selectDay('"+x+"')",(byDay(x).length?'has ':'')+(x===D?'on':''))}).join('')+'</div>'+B('Aujourd’hui','selectDay(day())','item'))}
function entry(m){return row(books[m.v][0],'jump('+m.id+')',fmt(m.d)+' · '+esc(plain(m.f[0]||m.f[1]||m.f[2]).slice(0,60))+'…',m.pin?'pin':'book')}
function plain(html){let e=document.createElement('div');e.innerHTML=clean(html).replace(/<br>|<\/div>|<\/p>|<\/li>/gi,'\n');return e.textContent.trim()}
function menu(){
 const m=cur()
 sheet('Mon carnet', (m&&!list?row('Suivi de ce passage','closeOne();follow('+m.v+')',books[m.v][0],'book')+
 row('Partager cette méditation','closeOne();share()','','share'):'')+
 row('Mes engagements d’application','closeOne();progress(-1)','','stats')+
 row('Mes Rhémas','closeOne();allRhemas()','','star')+
 row(list?'Retour au carnet':'Liste et recherche','closeOne();toggleList()','',list?'book':'list')+
 '<div class="between row"><strong>Taille de lecture</strong><div class=tabs>'+
 [16,18,21].map((n,i)=>B(['A−','A','A+'][i],'fontSize('+n+')',n===readingSize?'on':'')).join('')+'</div></div>')
}
function toggleList(){if(!list)remember();list=!list;draw();if(!list&&api.reading.eventId===cur()?.eventId)$('.paper .sc').scrollTop=api.reading.top||0}
let readingSize=[16,18,21].includes(api.reading.size)?api.reading.size:18
function fontSize(n){readingSize=n;api.remember({size:n});closeOne();redrawHere()}
function allRhemas(){
 const saved=items.slice().reverse().flatMap(m=>m.rh.map((r,i)=>row(esc(r),'rhDetail('+m.id+','+i+')',books[m.v][0]+' · '+fmt(m.d),'star')))
 sheet('Mes Rhémas',saved.join('')||'Sélectionne une pensée en écrivant, puis touche « Rhéma ».')
}
function actions(m){
 const counts=labels.map((_,n)=>m.tasks.filter(t=>stage(t)===n).length)
 return '<details class=points '+(theme===3&&m.tasks.length<=3?'open':'')+'><summary>Mes actions '+counts.map((n,i)=>n?'<span title="'+labels[i]+'">'+dot(i)+n+'</span>':'').join('')+'</summary>'+
 m.tasks.map((t,i)=>B(dot(stage(t))+'<span class=fill>'+esc(t.text)+'</span>'+I('r'),'point('+m.id+','+i+')','taskrow','',labels[stage(t)]+' · '+esc(t.text))).join('')+
 B('Ajouter une action','newTask(false)','muted','plus')+'</details>'
}
function pin(){
 cur().pin=!cur().pin;const ok=commit(cur());redrawHere()
 toast(ok?(cur().pin?'Page marquée':'Marque-page retiré'):'Stockage indisponible')
}
function renderPage(m){
 const [ref,q]=books[m.v]
 const intro='<div class="between row title"><h2>'+ref+'</h2>'+icon('pin','pin()','Marque-page',m.pin?'marked':'')+'</div>'+
 '<div class=hero><p class=quote>« '+q+' »</p>'+B('Louis Segond 1910 · Approfondir','more('+m.v+')','muted','book')+'</div>'
 const under=m.f[0]?topic('sun','Je comprends')+'<div class=thought>'+m.f[0]+'</div>':''
 const rh=m.rh.length?'<details class=rhemas '+(theme===2&&innerHeight>625?'open':'')+'><summary>✧ Mes Rhémas · '+m.rh.length+'</summary>'+
 m.rh.map((t,i)=>B(esc(t),'rhDetail('+m.id+','+i+')','rh')).join('')+'</details>':''
 const act=(m.f[1]||m.tasks.length)?topic('check','J’applique')+'<div class=thought>'+m.f[1]+'</div>'+actions(m):''
 const pr=m.f[2]?topic('heart','Je prie')+'<div class=thought>'+m.f[2]+'</div>':''
 return intro+(theme===1?under+rh+act:theme===2?rh+under+act:act+under+rh)+pr
}
function crown(){
 const drafts=pending()
 return '<div class=days>'+Array.from({length:7},(_,i)=>{
   const d=day(i-3,date(D)),n=byDay(d).length,pencil=drafts.some(x=>x.d===d&&(scope<0||scope===x.v))
   const dots='<i></i>'.repeat(Math.min(3,n))
   return B('<small>'+fmt(d,{weekday:'short'}).replace('.','')+'</small>'+Number(d.slice(-2))+
    '<span class=dots>'+(n>3?n:dots)+(pencil?' ✎':'')+'</span>',"selectDay('"+d+"')",d===D?'today':'','',fmt(d)+' · '+n+' méditation(s)'+(pencil?' · brouillon':'')).replace('<button','<button style="--y:'+Math.abs(3-i)**2*.6+'px"')
 }).join('')+'</div>'
}
function draw(){
 const m=cur(),b=byDay(D)
 main.classList.remove('compact')
 main.style.setProperty('--size',readingSize+'px')
 const title=['','Mon carnet','Mon sanctuaire','Journal de vie'][theme]
 const body=list?'<h2>Mes méditations</h2><input placeholder="Rechercher un mot, une référence" oninput="searchList(this.value)"><div id=results></div>':
   m?renderPage(m):'<h2>'+fmt(D)+'</h2><p class=quote>Aucune méditation ce jour.</p>'+B('Choisir un passage','chooseEntry()','item','book')
 const label=(m?(b.indexOf(m)+1)+' / '+b.length+' · ':'')+fmt(D,{day:'numeric',month:'short'})
 main.innerHTML='<header class=row>'+icon('l','exitJournal()','Fermer le carnet','')+'<h1 class=fill>'+title+'</h1>'+switcher()+icon('menu','menu()','Options du carnet','')+'</header>'+
 (list?'':B(fmt(D,{month:'long',year:'numeric'})+' ⌄','calendar()','month','cal')+crown())+
 (scope>=0?B(books[scope][0]+' · Tous les passages ×','scope=-1;draw()','gold'):'')+
 '<article class="paper '+(b.length>1&&!list?'stack':'')+'"><div class=sc>'+body+'</div></article>'+
 '<nav class=nav>'+(list?B('Mon carnet','toggleList()','','book'):
 icon('l','turn(-1)','Page précédente','')+B(label,'sheetDay()','fill')+icon('r','turn(1)','Page suivante','')+
 (m?icon('edit','start(cur().v,true)','Modifier la page',''):''))
 +icon('plus','chooseEntry()','Nouvelle méditation','create')+'</nav>'
 if(list){searchList('');return}
 swipe()
 const sc=$('.paper .sc'),week=$('.days')
 let last=0,swiping=false,x=0,y=0
 const focus=on=>{main.classList.toggle('compact',on);last=sc.scrollTop;later()}
 sc.onscroll=()=>{
   const delta=sc.scrollTop-last
   if(Math.abs(delta)>12||(sc.scrollTop===0&&delta<0)){
     if(delta<0||sc.scrollTop===0)focus(false)
     else if(sc.scrollTop>52)focus(true)
     last=sc.scrollTop
   }
   later()
 }
 sc.onclick=e=>{if(!e.target.closest('button,summary,details,input')&&getSelection().isCollapsed)focus(!main.classList.contains('compact'))}
 week.ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY;swiping=false}
 week.ontouchend=e=>{
   const dx=e.changedTouches[0].clientX-x
   if(Math.abs(dx)>45&&Math.abs(e.changedTouches[0].clientY-y)<40){swiping=true;selectDay(day(dx<0?7:-7,date(D)))}
 }
 week.addEventListener('click',e=>{if(swiping)e.stopPropagation()},true)
}

function searchList(q,limit=7){let a=pages().reverse().filter(m=>[books[m.v].join(' '),...m.rh,...m.f].join(' ').toLowerCase().includes(q.toLowerCase())).sort((a,b)=>Number(!!b.pin)-Number(!!a.pin));$('#results').innerHTML=a.slice(0,limit).map(entry).join('')+(a.length>limit?B('Voir plus','searchList(this.parentNode.previousSibling.value,'+(limit+7)+')','item'):'')||'Aucune méditation'}
function sheetDay(){sheet(fmt(D),byDay(D).map(entry).join('')+pending().map((x,i)=>x.d===D?row('Reprendre le brouillon','openPending('+i+')',books[x.v][0],'edit'):'').join('')+B('Nouvelle méditation','closeOne();composeMed(false)','item','plus'))}
function swipe(){let e=$('.paper'),x,y;e.ontouchstart=t=>{x=t.touches[0].clientX;y=t.touches[0].clientY};e.ontouchmove=t=>{let dx=t.touches[0].clientX-x;if(Math.abs(t.touches[0].clientY-y)>24){x=null;e.style.transform='';return}if(x!==null&&!matchMedia('(prefers-reduced-motion:reduce)').matches)e.style.transform='rotateY('+Math.max(-15,Math.min(15,dx/5))+'deg)'};e.ontouchend=t=>{let dx=t.changedTouches[0].clientX-x;e.style.transform='';if(x!==null&&Math.abs(dx)>55)turn(dx<0?1:-1)};e.ontouchcancel=()=>e.style.transform=''}
let busy=false
async function turn(n){if(busy)return;let a=pages(),m=cur()?a[a.indexOf(cur())+n]:n>0?a.find(m=>m.d>D):a.reverse().find(m=>m.d<D);if(!m)return toast(n>0?'Dernière méditation':'Première méditation');if(matchMedia('(prefers-reduced-motion:reduce)').matches)return jump(m.id);busy=true;let old=$('.paper'),rect=old.getBoundingClientRect(),s=old.querySelector('.sc').scrollTop;jump(m.id);let e=$('.paper');for(let i=0;i<18;i++){let strip=document.createElement('div'),w=rect.width/18;strip.style.cssText='position:absolute;overflow:hidden;top:'+rect.top+'px;left:'+(rect.left+i*w)+'px;width:'+(w+1)+'px;height:'+rect.height+'px;pointer-events:none;transform-origin:left center';let copy=old.cloneNode(true);copy.style.cssText='width:'+rect.width+'px;height:'+rect.height+'px;left:'+(-i*w)+'px';strip.append(copy);main.append(strip);copy.querySelector('.sc').scrollTop=s;let anim=strip.animate(Array.from({length:31},(_,j)=>{let f=j/30,pos=0,angle=0;for(let k=0;k<=i;k++){angle=Math.min(Math.PI,(f*1.48-.48*(n>0?1-k/18:k/18))*Math.PI);angle=Math.max(0,angle);if(k<i)pos+=w*Math.cos(angle)}return{transform:'translateX('+(pos-i*w+(n<0?rect.width*(1-Math.cos(f*Math.PI)):0))+'px) scaleX('+Math.max(.001,Math.cos(angle))+')',filter:'brightness('+(1-.32*Math.sin(angle))+')',opacity:angle>=1.57?0:1}}),{duration:490,fill:'forwards'});anim.onfinish=()=>{strip.remove();busy=false}}}
function chooseFollow(){if(cur()&&!list)return follow(cur().v);if(!items.length)return chooseEntry();sheet('Choisir un passage',books.map(([r],i)=>items.some(m=>m.v===i)?row(r,'closeOne();follow('+i+')'):'').join(''))}
function follow(v,k=0){let a=items.filter(m=>m.v===v).reverse(),rh=a.flatMap(m=>m.rh.map(t=>row(esc(t),'jump('+m.id+')',fmt(m.d),'star'))),tasks=a.flatMap(m=>m.tasks.map((t,i)=>row(esc(t.text),'point('+m.id+','+i+')',labels[stage(t)]+' · '+fmt(m.d)))),p=a.filter(m=>m.f[2]);sheet(books[v][0],'<div class=stats>'+[a,rh,tasks,p].map((arr,i)=>B('<b>'+arr.length+'</b>'+['Journal','Rhémas','Actions','Prières'][i],'closeOne();follow('+v+','+i+')',k===i?'on':'')).join('')+'</div>'+B('Feuilleter ce passage','scope='+v+';jump('+a[0].id+')','item','book')+([a.map(entry),rh,tasks,p.map(m=>row(esc(plain(m.f[2])),'jump('+m.id+')',fmt(m.d)))][k].join('')||'Aucun élément.')+B('Approfondir','more('+v+')','item','sun'))}
function more(v){
 const related=api.related(v);
 sheet('Approfondir','<h2>'+books[v][0]+'</h2><p class=quote>'+books[v][1]+'</p><small>Louis Segond 1910</small> '+B('Écouter','readVerse('+v+')','badge','sound')+
 B('Programmer une méditation','api.schedule('+v+')','item','cal')+topic('sun','Passages associés')+
 (related.map(p=>'<details><summary>'+esc(p.ref)+'</summary><small>'+esc(p.why)+'</small><p class=quote>'+esc(p.text)+'</p></details>').join('')||'<p>Aucun rapprochement trouvé.</p>'))
}
let reading=false;function stopReading(){if(reading)window.speechSynthesis?.cancel();reading=false}
function readVerse(v){if(!window.speechSynthesis)return toast('Voix indisponible');speechSynthesis.cancel();let u=new SpeechSynthesisUtterance(api.rows[v].text);u.lang='fr-FR';reading=true;u.onend=u.onerror=()=>reading=false;speechSynthesis.speak(u)}
function progress(k){let a=items.flatMap(m=>m.tasks.map((t,i)=>({m,t,i}))),stats=labels.map((_,n)=>a.filter(x=>stage(x.t)===n).length);sheet('Mes engagements','<small>Progression · Toutes mes méditations</small><h2 style="margin-top:12px">'+'Actions intégrées · '+stats[3]+' / '+a.length+'</h2><div class=bar>'+stats.map((s,i)=>'<span style="flex:'+s+';background:'+colors[i]+'"></span>').join('')+'</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:7px">'+stats.map((s,i)=>B(dot(i)+s+' '+['À débuter','Initiés','En progrès','Intégrés'][i],'closeOne();progress('+i+')',k===i?'on':'badge')).join('')+'</div>'+B('Tous les points','closeOne();progress(-1)','accent')+a.filter(({t})=>k<0||stage(t)===k).map(({t,m,i})=>row(esc(t.text),'point('+m.id+','+i+',true)',books[m.v][0]+' · '+labels[stage(t)])).join('')+(a.length?'':'<p class=quote>Ajoute un point de suivi dans « J’applique » pour retrouver tes décisions ici.</p>')+'<small>Suivi personnel, d’après tes pointages.</small>')}
function point(mid,i,from=false,inDraft=false){let m=inDraft?draft:items.find(x=>x.id===mid),t=m.tasks[i];sheet('Faire le point','<strong>'+esc(t.text)+'</strong>'+labels.map((s,n)=>B(dot(n)+s+(n===stage(t)?I('check'):''),'record('+mid+','+i+','+n+','+from+','+inDraft+')','item status')).join('')+'<textarea id=note placeholder="Observation facultative"></textarea>'+B('Enregistrer','record('+mid+','+i+',-1,'+from+','+inDraft+')','primary')+topic('stats','Historique')+t.log.slice().reverse().map(l=>'<p class=row style="margin:8px">'+dot(l.n)+fmt(l.d)+' · '+labels[l.n]+'</p>'+esc(l.note)).join('')+(!inDraft?B('Relire la méditation','jump('+mid+')','item','book'):''));window.chosen=stage(t)}
function record(mid,i,n,from,inDraft){if(n>=0){window.chosen=n;all('.status').forEach((e,j)=>{e.classList.toggle('on',n===j);e.querySelector('svg')?.remove()});return}let m=inDraft?draft:items.find(x=>x.id===mid);const log={n:window.chosen,d:day(),note:$('#note').value};m.tasks[i].log.push(log);if(!inDraft)api.drafts['edit:'+m.eventId]?.tasks[i]?.log.push(log);closeOne();if(inDraft){stash();updateExtras()}else{commit(m);redrawHere();if(from){closeOne();progress(-1)}else if($('.overlay')){closeAll();follow(m.v,2)}}toast('Pointage enregistré')}
function newTask(inDraft){sheet('Ajouter une action','<input id=act placeholder="Une décision concrète…">'+B('Ajouter','addTask('+inDraft+')','primary','plus'));$('#act').focus();$('#act').onkeydown=e=>{if(e.key==='Enter')addTask(inDraft)}}
function addTask(inDraft){let s=$('#act').value.trim();if(!s)return;let m=inDraft?draft:cur();m.tasks.push(task(s,0));if(!inDraft&&api.drafts['edit:'+m.eventId])api.drafts['edit:'+m.eventId].tasks.splice(m.tasks.length-1,0,task(s,0));closeOne();if(inDraft){stash();updateExtras()}else{commit(m);redrawHere()}}
function share(){if(!cur()||list)return toast('Ouvre une page à partager');let m=cur();window.parts=[api.rows[m.v].text+' — '+api.rows[m.v].ref+' (LSG 1910)',plain(m.f[0]),m.rh.join('\n'),plain(m.f[1]),plain(m.f[2])];sheet('Partager ma méditation','<small>Choisis ce qui peut être partagé. Les pointages restent privés.</small>'+parts.map((s,i)=>s?'<label><input type=checkbox onchange="preview()" '+(i===0?'checked':'')+' value="'+i+'"> '+['Passage','Compréhension','Rhémas','Décision','Prière'][i]+'</label>':'').join('')+'<textarea id=preview readonly style="height:146px"></textarea><div class=tabs>'+B('Copier','send(false)')+B('Partager','send(true)','','share')+'</div>');preview()}
function preview(){$('#preview').value=all('.panel input:checked').map(e=>parts[e.value]).join('\n\n')}
async function send(native){let text=$('#preview').value;if(!text)return toast('Choisis un élément');try{if(native&&navigator.share)return await navigator.share({text});await navigator.clipboard.writeText(text);toast('Texte copié')}catch(e){if(e.name!=='AbortError'){$('#preview').select();toast('Copie le texte sélectionné')}}}
function composeMed(edit){
 if(edit&&cur())return start(cur().v,true);
 if(scope>=0)return start(scope,false);
 chooseEntry()
}
let selected=null, original='', changed=false
function snapshot(){return JSON.stringify([draft.f,draft.rh,draft.tasks])}
function stash(){
 if(!draft||!$('#area'))return
 draft.f[tab]=clean($('#area').innerHTML)
 const {f,rh,tasks}=draft
 if(!changed&&original===snapshot())return
 changed=true
 api.drafts[draft.key]=structuredClone({f,rh,tasks,tab,updatedAt:Date.now()})
 const ok=api.saveDraft()
 if(!ok)toast('Stockage indisponible')
}
function leave(){
 stash();closeOne();rec?.stop();api.expand(false);redrawHere()
 if(changed)toast('Brouillon conservé')
}
function shutdown(){remember();rec?.stop();stopReading()}
function editMenu(){
 sheet('Options',row('Présentation · 0'+theme,'closeOne();appearance()','','book')+
 row('Programmer une méditation','closeOne();api.schedule(draft.v)','','cal')+
 row('Approfondir','closeOne();more(draft.v)','','sun')+
 row('Mes Rhémas · '+draft.rh.length,'closeOne();draftRhList()','','star'))
}
function updateExtras(){
 const e=$('#extras');if(!e)return
 e.innerHTML=tab===1?draft.tasks.map((t,i)=>B(dot(stage(t))+'<span class=fill>'+esc(t.text)+'</span>'+I('r'),'point(0,'+i+',false,true)','taskrow')).join('')+
 B('Ajouter un point de suivi','newTask(true)','muted','plus'):
 tab===0&&draft.rh.length?B('Mes Rhémas · '+draft.rh.length,'draftRhList()','muted','star'):''
}
function editor(){
 const switching=!!$('.edit')
 if(!switching){original=snapshot();changed=!!api.drafts[draft.key]}
 selected=null
 api.expand(big);if(switching)closeOne();rec?.stop()
 const names=['Je comprends','J’applique','Je prie']
 const tools=B('Aa','formatMenu()','','','Mise en forme')+icon('star','rhema()','Rhéma','')+
 icon('mic','voice()','Dicter','')+icon('undo',"fmtText('undo')",'Annuler','')
 panel(books[draft.v][0],
  '<div class=tabs>'+names.map((s,i)=>B((plain(draft.f[i]).trim()?'✓ ':'')+s,'stash();tab='+i+';editor()',i===tab?'on':'')).join('')+'</div>'+
  '<div class=sc><details class=verse><summary>Relire le passage</summary><p class=quote>'+books[draft.v][1]+'</p>'+
  B('Écouter','readVerse(draft.v)','muted','sound')+'</details>'+
  '<div id=area contenteditable=true role=textbox aria-multiline=true aria-label="'+names[tab]+'" data-hint="'+
  ['Que m’enseigne ce passage ?','Quelle décision vais-je prendre ?','Quelle prière ce passage m’inspire-t-il ?'][tab]+
  '" style="font-size:'+zoom+'px" oninput="stash()">'+draft.f[tab]+'</div><section id=extras></section></div>'+
  '<div class=tools><div class=normal>'+tools+'</div><div class=context hidden>'+
   B('Surligner',"fmtText('hiliteColor')")+B('Rhéma','rhema()','','star')+B('Copier','copySelection()')+'</div></div>',
  'edit'+(big?' full':''),icon(big?'back':'full','expand()',big?'Réduire':'Plein écran','wide')+
  icon('menu','editMenu()','Options','')+icon('check','finish()','Enregistrer','done'))
 updateExtras()
 const a=$('#area'),w=$('.edit')
 $('.tools').onmousedown=e=>e.preventDefault()
 $('.tools').addEventListener('touchend',e=>{
   const button=e.target.closest('button')
   if(button&&e.cancelable){e.preventDefault();button.click()}
 },{passive:false})
 a.onpaste=e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}
 a.onfocus=()=>{w.classList.add('writing');caretInView()}
 a.onblur=()=>w.classList.remove('writing')
 a.addEventListener('input',()=>requestAnimationFrame(caretInView))
}
function caretInView(){
 const a=$('#area'),s=getSelection()
 if(!a||!s.rangeCount||!s.isCollapsed||!a.contains(s.anchorNode))return
 const box=s.getRangeAt(0).getBoundingClientRect(),sc=$('.edit .sc'),r=sc.getBoundingClientRect()
 if(!box.height)return
 if(box.bottom>r.bottom-18)sc.scrollTop+=box.bottom-r.bottom+18
 else if(box.top<r.top+4)sc.scrollTop-=r.top+4-box.top
}
window.addEventListener('resize',()=>requestAnimationFrame(caretInView))
function expand(){
 big=!big;$('.edit').classList.toggle('full',big);api.expand(big)
 const e=$('.wide')
 e.innerHTML=I(big?'back':'full');e.title=big?'Réduire':'Plein écran';e.setAttribute('aria-label',e.title)
 restoreRange()
}
document.addEventListener('selectionchange',()=>{
 const a=$('#area'),s=getSelection()
 if(!a||!s.rangeCount||!a.contains(s.anchorNode)||!a.contains(s.focusNode))return
 selected=s.getRangeAt(0).cloneRange()
 const active=!!s.toString().trim()
 $('.normal').hidden=active;$('.context').hidden=!active
})
function restoreRange(){
 const a=$('#area')
 a.focus({preventScroll:true})
 if(selected&&a.contains(selected.startContainer)){
   const s=getSelection();s.removeAllRanges();s.addRange(selected)
 }
}
function formatMenu(){
 sheet('Mise en forme','<div class=tabs>'+['bold','italic','insertUnorderedList'].map((k,i)=>B(['Gras','Italique','Liste'][i],"closeOne();fmtText('"+k+"')")).join('')+
 '</div><strong>Taille d’écriture</strong><div class=tabs>'+[16,18,21].map(n=>B(n+' px','setZoom('+n+')',n===zoom?'on':'')).join('')+'</div>')
}
function setZoom(n){zoom=n;api.remember({zoom:n});closeOne();$('#area').style.fontSize=n+'px';restoreRange();caretInView()}
function fmtText(k){
 restoreRange()
 document.execCommand(k,false,k==='hiliteColor'?'#d7983b55':null)
 if(k==='hiliteColor')getSelection().collapseToEnd()
 stash()
}
async function copySelection(){
 const text=selected?.toString()
 if(!text)return
 try{await navigator.clipboard.writeText(text);toast('✓ Copié')}
 catch{restoreRange();toast(document.execCommand('copy')?'✓ Copié':'Utilise la copie du téléphone')}
}
function rhema(){
 const text=selected?.toString().trim()
 if(text){
   if(draft.rh.includes(text))return toast('Déjà conservé')
   draft.rh.push(text);fmtText('hiliteColor');updateExtras();toast('✓ Rhéma conservé')
 }else sheet('Mon Rhéma','<p>Sélectionne une phrase ou note ta pensée.</p><textarea id=rtext></textarea>'+B('Ajouter','addRh()','primary','star'))
}
function addRh(){
 const t=$('#rtext').value.trim();if(!t)return
 if(!draft.rh.includes(t))draft.rh.push(t)
 closeOne();stash();updateExtras();toast('✓ Rhéma conservé')
}
function draftRhList(){
 sheet('Mes Rhémas',draft.rh.map((r,i)=>row(esc(r),'rhDetail(-1,'+i+')','','star')).join('')+
 B('Ajouter un Rhéma','closeOne();selected=null;rhema()','item','plus'))
}
function rhDetail(mid,i){
 const m=mid===-1?draft:items[mid]
 sheet('Rhéma · '+books[m.v][0],'<p class=quote>'+esc(m.rh[i])+'</p>'+
 row('Modifier','editRh('+mid+','+i+')','','edit')+row('Partager ce Rhéma','shareRh('+mid+','+i+')','','share')+
 (mid>=0?row('Relire la méditation','jump('+mid+')','','book'):'')+
 B('Supprimer…','removeRh('+mid+','+i+')','muted'))
}
function shareRh(mid,i){
 const m=mid===-1?draft:items[mid]
 sheet('Partager ce Rhéma','<textarea id=preview readonly>'+esc(m.rh[i])+' — '+books[m.v][0]+'</textarea><div class=tabs>'+B('Copier','send(false)')+B('Partager','send(true)','','share')+'</div>')
}
function editRh(mid,i){
 const m=mid===-1?draft:items[mid]
 sheet('Modifier mon Rhéma','<textarea id=rtext>'+esc(m.rh[i])+'</textarea>'+B('Valider','changeRh('+mid+','+i+',false)','primary'))
}
function removeRh(mid,i){
 sheet('Retirer ce Rhéma ?', '<p>Le texte de ta méditation sera conservé.</p>'+B('Annuler','closeOne()','item')+
 B('Retirer','changeRh('+mid+','+i+',true)','primary'))
}
function changeRh(mid,i,remove){
 const m=mid===-1?draft:items[mid],prev=m.rh[i],next=remove?'':$('#rtext').value.trim()
 if(!remove&&!next)return
 if(remove)m.rh.splice(i,1);else m.rh[i]=next
 closeOne();closeOne()
 if(mid===-1){closeOne();stash();updateExtras();draftRhList()}
 else{
   const pending=api.drafts['edit:'+m.eventId]?.rh,j=pending?.indexOf(prev)
   if(j>=0)pending.splice(j,1,...(remove?[]:[next]))
   commit(m);redrawHere()
   if($('.overlay')){closeOne();allRhemas()}
 }
 toast(remove?'Rhéma retiré':'✓ Rhéma modifié')
}

function voice(){let R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)return toast('Utilise le micro du clavier');if(rec)return rec.stop();let r=rec=new R(),a=$('#area');r.lang='fr-FR';r.onresult=e=>{if(a.isConnected){a.append(' '+e.results[0][0].transcript);stash()}};r.onend=()=>rec=null;r.onerror=()=>toast('Utilise le micro du clavier');r.start();toast('Écoute en cours…')}
function finish(){
 stash();
 if(!draft.f.some(x=>plain(x).trim())&&!draft.rh.length&&!draft.tasks.length)return toast('Ajoute une pensée ou une action');
 const isNew=draft.id===null;
 delete api.drafts[draft.key];
 if(isNew)draft.id=items.length;
 const ok=commit(draft);
 items[draft.id]=draft;
 draft.d=day(0,draft.at);
 const previousTop=!isNew&&cur()?.id===draft.id?$('.paper .sc').scrollTop:0;api.expand(false);jump(draft.id);$('.paper .sc').scrollTop=previousTop;
 toast(ok?'✓ Enregistrée':'Stockage indisponible · séance en mémoire')
}
document.onkeydown=e=>{if(e.key==='Escape'&&$('.overlay'))return all('.overlay').at(-1).querySelector('.edit')?leave():closeOne();if(e.key==='Escape')return exitJournal();if(!$('.overlay')&&!list&&['ArrowLeft','ArrowRight'].includes(e.key))turn(e.key==='ArrowLeft'?-1:1)}

document.addEventListener('drop',e=>e.preventDefault())
if(api.mode==='journal'&&api.reading.eventId){
 const last=items.find(m=>m.eventId===api.reading.eventId)
 if(last){id=last.id;D=last.d}
}
draw()
if(cur()&&api.mode==='journal'&&api.reading.eventId===cur().eventId){
 const sc=$('.paper .sc')
 if(api.reading.compact)main.classList.add('compact')
 sc.scrollTop=api.reading.top||0
}
if(api.mode==='write')start(api.index,false)
if(api.mode==='progress')progress(-1)
if(api.mode==='follow'&&latest)follow(api.index)
