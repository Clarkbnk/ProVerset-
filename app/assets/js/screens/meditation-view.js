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
function chooseEntry(){
 const choices=api.rows.map((r,v)=>({r,v})).filter(({r})=>r.uses.meditate)
 sheet('Nouvelle méditation',B('Chercher dans la Bible','closeOne();choosePassage()','item','plus')+
 choices.map(({r,v})=>row(books[v][0],'closeOne();start('+v+',false)',api.drafts['new:'+r.key]?'Reprendre mon brouillon':r.meditations.length+' séance(s)')).join(''))
}
const labels=['À commencer','Je commence','Je progresse','J’ai intégré'],colors=['#96a2b4','#f69632','#409eff','#24bb80'],dot=n=>'<i class=dot style="--c:'+colors[n]+'"></i>',day=(n=0,d=new Date())=>{d=new Date(d);d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,0)+'-'+String(d.getDate()).padStart(2,0)},date=d=>new Date(d+'T12:00:00'),fmt=(d,opt={day:'numeric',month:'long'})=>date(d).toLocaleDateString('fr-FR',opt)
let items=api.rows.flatMap((r,v)=>r.meditations.map(ev=>({
 eventId:ev.id,at:ev.at,d:day(0,ev.at),v,
 f:api.fields.map((k,i)=>ev.rich?.[i]!==undefined?clean(ev.rich[i]):esc(ev[k]).replaceAll('\n','<br>')),
 rh:(ev.rhemas||[]).map(String),tasks:hydrateTasks(ev.actions),pin:ev.pinned
}))).sort((a,b)=>a.at-b.at);
items.forEach((m,i)=>m.id=i);
let scope=api.index,latest=items.filter(m=>scope<0||m.v===scope).at(-1),id=latest?.id,D=latest?.d||day(),list=false,tab=0,draft,big=false,rec,zoom=18;
const cur=()=>items.find(m=>m.id===id),pages=()=>items.filter(m=>scope<0||m.v===scope).sort((a,b)=>a.d.localeCompare(b.d)||a.id-b.id),byDay=d=>pages().filter(m=>m.d===d),stage=t=>t.log.at(-1).n
function toast(s){$('.snack')?.remove();let e=document.createElement('div');e.className='snack';e.textContent=s;document.body.append(e);setTimeout(()=>e.remove(),2300)}
function closeAll(){all('.overlay').forEach(e=>e.remove());rec?.stop();stopReading()}
function closeOne(){if(!$('.overlay'))return;all('.overlay').at(-1).remove();stopReading()}
function panel(title,html,c='',extra=''){let el=document.createElement('div');el.className='overlay';el.innerHTML='<section role="dialog" aria-label="'+esc(title)+'" class="panel '+c+'"><header class=row><h2 class=fill>'+title+'</h2>'+extra+icon('x',c.includes('edit')?'leave()':'closeOne()','Fermer')+'</header>'+html+'</section>';document.body.append(el)}
const sheet=(s,h)=>panel(s,'<div class=sc>'+h+'</div>')
function jump(to){closeAll();id=to;if(scope>=0&&scope!==cur().v)scope=-1;D=cur().d;list=false;draw()}
function selectDay(d){closeAll();D=d;id=byDay(d)[0]?.id;list=false;draw()}
function calendar(d=D){closeOne();let first=d.slice(0,8)+'01',m=date(first),prev=day(-1,m);m.setMonth(m.getMonth()+1);let next=day(0,m);sheet('Mon calendrier','<div class="row between">'+icon('l',"calendar('"+prev+"')",'Mois précédent')+fmt(first,{month:'long',year:'numeric'})+icon('r',"calendar('"+next+"')",'Mois suivant')+'</div><div class=cal>'+Array.from('LMMJVSD').map(s=>'<center>'+s+'</center>').join('')+'<div style="display:none"></div>'+Array((date(first).getDay()+6)%7).fill('<span></span>').join('')+Array.from({length:date(day(-1,m)).getDate()},(_,i)=>{let x=day(i,date(first));return B(i+1,"selectDay('"+x+"')",(byDay(x).length?'has ':'')+(x===D?'on':''))}).join('')+'</div>'+B('Aujourd’hui','selectDay(day())','item'))}
function entry(m){return row(books[m.v][0],'jump('+m.id+')',fmt(m.d)+' · '+esc(plain(m.f[0]||m.f[1]||m.f[2]).slice(0,60))+'…',m.pin?'pin':'book')}
function plain(html){let e=document.createElement('div');e.innerHTML=clean(html).replace(/<br>|<\/div>|<\/p>|<\/li>/gi,'\n');return e.textContent.trim()}
function actions(m){return m.tasks.map((t,i)=>row(esc(t.text),'point('+m.id+','+i+')',labels[stage(t)]).replace('<span class=fill>',dot(stage(t))+'<span class=fill>')).join('')}
function renderPage(m){let [ref,q]=books[m.v],intro='<div class="between row"><span class="caps accent">'+fmt(D,{weekday:'long',day:'numeric',month:'long'})+'</span>'+icon('pin','cur().pin=!cur().pin;commit(cur());draw()','Marque-page',m.pin?'ico on':'ico')+'</div><div class=hero><h2>'+ref+'</h2><p class=quote>« '+q+' »</p>'+B('Louis Segond 1910 · Approfondir','more('+m.v+')','accent','book')+'</div>',under=m.f[0]?topic('sun','Je comprends')+'<div class=thought>'+m.f[0]+'</div>':'',rh=m.rh.map(t=>'<div class=rh>'+topic('star','Mon Rhéma')+esc(t)+'</div>').join(''),act=topic('check','J’applique')+m.f[1]+actions(m)+B('Ajouter une action','newTask(false)','badge','plus'),pr=m.f[2]?topic('heart','Je prie')+m.f[2]:''
return intro+(theme===1?under+rh+act:theme===2?rh+under+act:act+under+rh)+pr+'<div class=tabs>'+B('Modifier','composeMed(true)','','edit')+B('Partager','share()','','share')+'</div>'+row('Suivi de ce passage','follow('+m.v+')','Journal, Rhémas et actions','stats')}
function draw(){let a=pages(),m=cur(),b=byDay(D)
main.innerHTML='<header class=row><img src="assets/brand/logo-emblem.svg"><div class=fill><div class=caps>Pro Versets+</div><h1>'+(['','Mon carnet','Mon sanctuaire','Journal de vie'][theme])+'</h1></div>'+switcher()+icon('stats','progress(-1)','Progression')+icon(list?'book':'list','list=!list;draw()',list?'Carnet':'Liste')+icon('x','api.close()','Fermer le carnet')+'</header>'+B(fmt(D,{month:'long',year:'numeric'})+' ⌄','calendar()','month','cal')+'<div class=days>'+Array.from({length:7},(_,i)=>{let d=day(i-3,date(D));return B('<small>'+fmt(d,{weekday:'short'}).replace('.','')+'</small>'+Number(d.slice(-2))+'<span class=dots>'+'<i></i>'.repeat(Math.min(4,byDay(d).length))+'</span>',"selectDay('"+d+"')",d===D?'today':'').replace('<button','<button style="--y:'+Math.abs(3-i)**2*.78+'px"')}).join('')+'</div>'+(scope>=0?B(books[scope][0]+' · Tous les passages ×','scope=-1;draw()','gold'):'')+'<article class="paper '+(b.length>1&&!list?'stack':'')+'"><div class=sc>'+(list?'<h2>Mes méditations</h2><input placeholder="Rechercher un mot, une référence" oninput="searchList(this.value)"><div id=results></div>':m?renderPage(m):'<h2>'+fmt(D)+'</h2><p class=quote>Aucune méditation ce jour.</p>'+(scope>=0?B('Méditer · '+books[scope][0],'start(scope,false)','item','edit'):B('Choisir un passage','chooseEntry()','item','book')))+'</div>'+(list?'':'<div class="row pager">'+icon('l','turn(-1)','Page précédente','')+B(m?'Méditation '+(b.indexOf(m)+1)+' sur '+b.length+' · '+fmt(D):fmt(D),'sheetDay()')+icon('r','turn(1)','Page suivante','')+'</div>')+'<div class=turn></div></article><div class=nav>'+icon('book','chooseFollow()','Suivi du passage')+B('Méditer','composeMed(false)','primary','plus')+icon('share','share()','Partager')+icon('edit','if(cur())composeMed(true);else composeMed(false)','Modifier la page')+'</div>';if(list)searchList('');else swipe();if(list||!m)all('.nav button:not(.primary)').forEach(button=>button.hidden=true)}
function searchList(q,limit=7){let a=pages().reverse().filter(m=>[books[m.v].join(' '),...m.rh,...m.f].join(' ').toLowerCase().includes(q.toLowerCase())).sort((a,b)=>Number(!!b.pin)-Number(!!a.pin));$('#results').innerHTML=a.slice(0,limit).map(entry).join('')+(a.length>limit?B('Voir plus','searchList(this.parentNode.previousSibling.value,'+(limit+7)+')','item'):'')||'Aucune méditation'}
function sheetDay(){sheet(fmt(D),byDay(D).map(entry).join('')+B('Nouvelle méditation','closeOne();composeMed(false)','item','plus'))}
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
function record(mid,i,n,from,inDraft){if(n>=0){window.chosen=n;all('.status').forEach((e,j)=>{e.classList.toggle('on',n===j);e.querySelector('svg')?.remove()});return}let m=inDraft?draft:items.find(x=>x.id===mid);const log={n:window.chosen,d:day(),note:$('#note').value};m.tasks[i].log.push(log);if(!inDraft)api.drafts['edit:'+m.eventId]?.tasks[i]?.log.push(log);closeOne();if(inDraft){stash();editor()}else{commit(m);draw();if(from){closeOne();progress(-1)}else if($('.overlay')){closeAll();follow(m.v,2)}}toast('Pointage enregistré')}
function newTask(inDraft){sheet('Ajouter une action','<input id=act placeholder="Une décision concrète…">'+B('Ajouter','addTask('+inDraft+')','primary','plus'));$('#act').focus();$('#act').onkeydown=e=>{if(e.key==='Enter')addTask(inDraft)}}
function addTask(inDraft){let s=$('#act').value.trim();if(!s)return;let m=inDraft?draft:cur();m.tasks.push(task(s,0));if(!inDraft&&api.drafts['edit:'+m.eventId])api.drafts['edit:'+m.eventId].tasks.splice(m.tasks.length-1,0,task(s,0));closeOne();if(inDraft){stash();editor()}else{commit(m);draw()}}
function share(){if(!cur()||list)return toast('Ouvre une page à partager');let m=cur();window.parts=[api.rows[m.v].text+' — '+api.rows[m.v].ref+' (LSG 1910)',plain(m.f[0]),m.rh.join('\n'),plain(m.f[1]),plain(m.f[2])];sheet('Partager ma méditation','<small>Choisis ce qui peut être partagé. Les pointages restent privés.</small>'+parts.map((s,i)=>s?'<label><input type=checkbox onchange="preview()" '+(i===0?'checked':'')+' value="'+i+'"> '+['Passage','Compréhension','Rhémas','Décision','Prière'][i]+'</label>':'').join('')+'<textarea id=preview readonly style="height:146px"></textarea><div class=tabs>'+B('Copier','send(false)')+B('Partager','send(true)','','share')+'</div>');preview()}
function preview(){$('#preview').value=all('.panel input:checked').map(e=>parts[e.value]).join('\n\n')}
async function send(native){let text=$('#preview').value;if(!text)return toast('Choisis un élément');try{if(native&&navigator.share)return await navigator.share({text});await navigator.clipboard.writeText(text);toast('Texte copié')}catch(e){if(e.name!=='AbortError'){$('#preview').select();toast('Copie le texte sélectionné')}}}
function composeMed(edit){
 if(edit&&cur())return start(cur().v,true);
 if(scope>=0)return start(scope,false);
 chooseEntry()
}
function stash(){
 if(!draft||!$('#area'))return;
 draft.f[tab]=clean($('#area').innerHTML);
 const {f,rh,tasks}=draft;
 api.drafts[draft.key]=structuredClone({f,rh,tasks,tab});
 const ok=api.saveDraft();
 if($('#state'))$('#state').textContent=ok?'Brouillon local':'Stockage indisponible'
}
function leave(){stash();closeOne();rec?.stop();api.expand(false);draw()}
function shutdown(){rec?.stop();if(reading)stopReading()}

function editor(){api.expand(big);if($('.edit'))closeOne();rec?.stop();let names=['Je comprends','J’applique','Je prie'];panel('Ma méditation','<div class=sc><div class=row>'+'<strong class=accent>'+books[draft.v][0]+'</strong>'+icon('cal','api.schedule(draft.v)','Programmer une méditation')+'<span class=fill></span>'+icon('sound','readVerse(draft.v)','Écouter')+icon('book','more(draft.v)','Approfondir')+'</div><details><summary>Relire le passage</summary><p class=quote>'+books[draft.v][1]+'</p></details><div class=tabs>'+names.map((s,i)=>B((plain(draft.f[i]).trim()?'✓ ':'')+s,'stash();tab='+i+';editor()',i===tab?'on':'')).join('')+'</div><div id=area contenteditable=true role=textbox aria-label="'+names[tab]+'" data-hint="'+['Que m’enseigne ce passage ?','Quelle décision vais-je prendre ?','Quelle prière ce passage m’inspire-t-il ?'][tab]+'" style="font-size:'+zoom+'px" oninput="stash()">'+draft.f[tab]+'</div>'+(tab===1?draft.tasks.map((t,i)=>row(esc(t.text),'point(0,'+i+',false,true)',labels[stage(t)])).join('')+B('Ajouter un point de suivi','newTask(true)','item','plus'):tab===0?draft.rh.map((t,i)=>B('✧ '+esc(t)+' ×','draft.rh.splice('+i+',1);stash();editor()','item')).join(''):'')+'</div><div class=tools>'+[B('<b>G</b>',"fmtText('bold')",'','','Gras'),B('<i>I</i>',"fmtText('italic')",'','','Italique'),icon('list',"fmtText('insertUnorderedList')",'Liste',''),icon('star','rhema()','Sélectionner un Rhéma','accent'),B('Aa','zoom=zoom>=24?16:zoom+2;document.getElementById(\'area\').style.fontSize=zoom+\'px\''),icon('undo',"fmtText('undo')",'Annuler',''),icon('mic','voice()','Dicter','')].join('')+'</div><footer class="row between foot"><small id=state>'+fmt(draft.d)+' · Privé</small>'+B('Enregistrer','finish()','primary','check')+'</footer>','edit'+(big?' full':''),switcher()+icon(big?'back':'full','expand()',big?'Réduire':'Plein écran'));$('.tools').onmousedown=e=>e.preventDefault();$('#area').onpaste=e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}}
function expand(){big=!big;$('.edit').classList.toggle('full',big);api.expand(big);let e=$('.edit header button:nth-last-child(2)');e.innerHTML=I(big?'back':'full');e.title=big?'Réduire':'Plein écran';e.setAttribute('aria-label',e.title)}

function fmtText(k){$('#area').focus();document.execCommand(k);stash()}
function rhema(){let s=getSelection();if(s.toString().trim()&&$('#area').contains(s.anchorNode)&&$('#area').contains(s.focusNode)){draft.rh.push(s.toString().trim());document.execCommand('hiliteColor',false,'#e3ab485c');stash();editor();toast('Rhéma conservé')}else sheet('Mon Rhéma','<p>Sélectionne des mots avant de toucher l’étoile, ou écris ta pensée ici.</p><textarea id=rtext></textarea>'+B('Ajouter','addRh()','primary','star'))}
function addRh(){let t=$('#rtext').value.trim();if(!t)return;draft.rh.push(t);closeOne();stash();editor();toast('Rhéma conservé')}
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
 api.expand(false);jump(draft.id);
 toast(ok?'Méditation enregistrée':'Stockage indisponible · séance en mémoire')
}
document.onkeydown=e=>{if(e.key==='Escape'&&$('.overlay'))return all('.overlay').at(-1).querySelector('.edit')?leave():closeOne();if(e.key==='Escape')return api.close();if(!$('.overlay')&&!list&&['ArrowLeft','ArrowRight'].includes(e.key))turn(e.key==='ArrowLeft'?-1:1)}

document.addEventListener('drop',e=>e.preventDefault())
draw()
if(api.mode==='write')start(api.index,false)
if(api.mode==='progress')progress(-1)
if(api.mode==='follow'&&latest)follow(api.index)
