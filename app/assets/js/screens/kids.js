(function(PV){
  'use strict';
  const {h,icon}=PV.util;
  const E=PV.kidsEngine;
  const homePath='/defi/kids', gamePath=homePath+'/jeu', parentPath=homePath+'/parent';
  const art='assets/img/kids/';
  let run,match,runKey,unlockedKey,parentAction,pendingRoom,remoteCleanup,pinErrors=0,pinWaitUntil=0;
  let tickHandle,remaining=0,startedAt=0,clockLabel,sessionLabel,clockReady=false;
  const go=path=>()=>PV.router.go(path);
  const btn=(label,onclick,{style='ghost',glyph,disabled=false,...attrs}={})=>h('button',{
    type:'button',class:'btn btn-'+style+' kids-btn',onclick,disabled,...attrs
  },glyph?icon(glyph):null,label);
  const card=(...children)=>h('section',{class:'kids-card'},children);
  const field=(label,input)=>h('label',{class:'kids-field'},h('span',null,label),input);
  const check=(label,input)=>h('label',{class:'kids-check'},input,label);
  function frame(title,back,{profile,action}={}){
    PV.app.hideHeader();
    const view=document.getElementById('view');
    PV.util.clear(view);
    view.classList.add('bleed');
    view.scrollTop=0;
    const body=h('main',{class:'kids-screen','data-kids-skin':profile?.band>=4?'champions':'junior',
      'data-kids-motion':profile?.reduced?'reduced':'full'});
    view.append(body);
    body.append(h('header',{class:'kids-top'},
      btn('',typeof back==='function'?back:go(back),{glyph:'chevron','aria-label':'Retour'}),
      h('h1',null,title),action||h('span',{'aria-hidden':'true'},icon('sparkle'))));
    return body;
  }
  function entry(){
    return h('button',{type:'button',class:'kids-hub-card',onclick:go(homePath),'aria-label':'Ouvrir Défi Bonus Kids'},
      h('img',{src:art+'studio.webp',alt:'',loading:'lazy'}),
      h('span',{class:'kids-hub-text'},h('small',null,'Pour les enfants'),h('strong',null,'Défi Bonus Kids'),
        h('span',null,'Parcours et défis entre enfants'),h('b',null,'Découvrir',icon('arrowRight'))));
  }
  function read(body,key){
    try{return E.read(key);}
    catch{
      body?.append(card(h('h2',null,'Profils indisponibles'),
        h('p',null,'Vérifie que le navigateur autorise le stockage sur cet appareil.')));
      return null;
    }
  }
  function store(state,key){
    try{E.write(state,key);return true;}
    catch{PV.ui.toast('Enregistrement indisponible sur cet appareil.');return false;}
  }
  function home(){
    if(PV.passes?.allow(1)===false){frame('Défi Bonus Kids','/defi').append(btn('Découvrir le pass famille',()=>PV.passes.open(2,1)));return;}
    const body=frame('Défi Bonus Kids','/defi',{action:btn('',go(parentPath),{glyph:'lock','aria-label':'Espace parent'})});
    const state=read(body);
    if(!state)return;
    const profile=state.profiles.find(item=>item.id===state.current);
    if(profile?.band>=4)body.dataset.kidsSkin='champions';
    if(profile?.reduced)body.dataset.kidsMotion='reduced';
    body.append(h('div',{class:'kids-hero'},h('img',{src:art+'studio.webp',alt:''}),
      h('div',null,h('p',null,profile?'Bonjour '+profile.name+' !':'Pour les enfants'),
        h('h2',null,'Une aventure dans la Bible'))));
    const challenge=btn('Défi entre enfants',chooseChallenge,{glyph:'trophy'});
    if(!profile){
      body.append(card(h('h2',null,'Ton premier défi'),
        h('p',null,'Un adulte crée ton profil pour que tu retrouves tes parties sur cet appareil.'),
        btn(state.profiles.length?'Choisir un profil':'Créer un profil',go(parentPath),{style:'primary',glyph:'plus'}),
        challenge,btn('Découvrir Pro Versets+',go('/focus'),{glyph:'book'})));
      return;
    }
    const progress=E.progress(profile);
    const level=levelSelect(progress.level,progress.level);
    const mode=h('select',{class:'select'},Object.entries(E.formats).map(([key,item])=>
      h('option',{value:key,selected:(profile.format||'fast')===key},item.label)));
    const timed=h('input',{type:'checkbox',checked:profile.timed&&profile.band>=3});
    const rules=h('p',{class:'kids-note'});
    function updateRules(){
      rules.textContent=E.formats[mode.value].rounds.join(' + ')+' questions · Qualification, demi-finale et finale.';
    }
    updateRules();
    mode.addEventListener('change',updateRules);
    body.append(card(h('h2',null,'Mon parcours'),progressCard(profile),field('Niveau',level),field('Format',mode),check('Activer le chrono',timed),rules,
      btn('Commencer',()=>{
        const format=E.formats[mode.value];
        PV.modal.open({title:'Prêt à jouer ?',body:h('div',{class:'kids-form'},
          h('p',null,E.levels[Number(level.value)-1]+' · '+format.label+' · '+format.rounds.join(' + ')+' questions.'),
          h('p',null,'Vise '+format.thresholds[0]+' bonnes réponses au premier tour et '+format.thresholds[1]+' en demi-finale.'),
          h('p',null,'Une bonne réponse vaut 100 points. Trois bonnes réponses de suite ajoutent 30 points.'+
            (timed.checked&&profile.band>=3&&Number(level.value)>=3&&profile.fastBonus?' Le temps peut ajouter jusqu’à 20 points.':''))),
          footer:btn('Lancer la partie',()=>start(profile,Number(level.value),mode.value,timed.checked),{style:'primary',glyph:'play'})});
      },{style:'primary',glyph:'play'})));
    body.append(card(h('h2',null,'Défi entre enfants'),challenge));
    const last=profile.history.find(item=>(item.kind||'parcours')==='parcours');
    if(last){
      body.append(card(h('h2',null,'Ma dernière partie'),h('p',null,last.correct+' bonnes réponses · '+last.score+' points'),
        btn('Revoir mon bilan',()=>showSaved(profile,last),{glyph:'chart'})));
    }
    body.append(btn('Découvrir Pro Versets+',go('/focus'),{glyph:'book'}));
  }
  function levelSelect(selected,max=7){
    return h('select',{class:'select'},E.levels.map((label,i)=>h('option',{
      value:i+1,selected:selected===i+1,disabled:i+1>max
    },(i+1)+' · '+label+(i+1>max?' · verrouillé':''))));
  }
  function progressCard(profile){
    const {level,streak}=E.progress(profile);
    const next=level+1;
    return h('div',{class:'kids-progress'},
      h('strong',null,'Niveau '+level+' / 7 · '+E.levels[level-1]),
      h('div',{class:'kids-levels','aria-label':'Niveaux du parcours'},E.levels.map((_,index)=>h('span',{
        class:index+1===level?'current':'', 'aria-label':'Niveau '+(index+1)+(index+1>level?' verrouillé':' accessible')
      },index+1>level?icon('lock'):index+1))),
      h('small',null,level===7?'Dernier niveau atteint.':streak>0?
        'Encore une partie à 70 % au niveau '+level+' pour ouvrir le niveau '+next+'.':
        'Deux parties à 70 % au niveau '+level+' ouvrent le niveau '+next+'.'),
      streak<0?h('small',null,'Une nouvelle partie sous 40 % ramène au niveau '+(level-1)+'.'):null);
  }
  function organize(action){parentAction=action;PV.router.go(parentPath);}
  function chooseChallenge(){
    if(PV.passes?.allow(2)===false)return;
    PV.modal.open({title:'Défi entre enfants',placement:'bottom',body:h('div',{class:'kids-form'},
      btn('Sur cet appareil',()=>organize('local'),{style:'primary',glyph:'trophy'}),
      btn('Programmer un défi à distance',()=>organize('remote'),{glyph:'users'}))});
  }
  function parent(){
    const body=frame('Espace parent',homePath);
    if(!pendingRoom&&PV.passes?.allow(1)===false)return;
    if(['remote','local'].includes(parentAction)&&PV.passes?.allow(2)===false)parentAction=null;
    if(parentAction==='remote'&&!PV.online.account){PV.social.showAuth(body.appendChild(h('div',{class:'kids-form'})),parent);return;}
    const key=E.storageKey(),state=read(body,key);
    if(!state)return;
    if(!state.pin||unlockedKey!==key){pinScreen(body,state,key);return;}
    if(parentAction==='local'){localSetup(body,state,key);return;}
    if(parentAction==='remote'){remoteSetup(body,key);return;}
    body.append(card(h('h2',null,'Profils enfants'),h('p',null,'Chaque profil a ses propres parties sur cet appareil.'),
      btn('Ajouter des profils',()=>batchProfiles(key),{style:'primary',glyph:'plus'}),
      btn('Organiser un défi sur cet appareil',()=>{parentAction='local';parent();},{glyph:'trophy'}),
      btn('Programmer un défi à distance',()=>{parentAction='remote';parent();},{glyph:'users'}),
      pendingRoom?btn('Retour à l’invitation',go('/defi/kids/salle/'+pendingRoom),{glyph:'arrowRight'}):null));
    if(state.drafts?.length)body.append(card(h('h2',null,'À configurer'),expand(state.drafts.map(draft=>btn(draft.name,
      ()=>profileScreen(draft,key,true),{glyph:'settings'})),7)));
    for(const child of state.profiles){
      body.append(card(h('div',{class:'kids-section-row'},btn(child.name,()=>history(child),{glyph:'chart'}),
        child.id===state.current?h('small',{class:'kids-type'},'Profil actif'):null),
      h('p',null,E.bands[child.band-1][0]+' · '+child.history.length+' partie(s)'),
      progressCard(child),
      h('div',{class:'kids-actions'},
        btn('Activer ce profil',()=>{state.current=child.id;if(store(state,key))PV.router.go(homePath);},{style:'primary'}),
        btn('Réglages du profil',()=>profileScreen(child,key,false),{glyph:'settings'}),
        btn('Voir l’évolution',()=>history(child),{glyph:'chart'}),
        btn('Exporter',()=>exportChild(child),{glyph:'download'}),
        btn('Supprimer',async()=>{
          if(!await PV.modal.confirm({title:'Supprimer ce profil ?',text:'Ce profil et ses séances seront effacés de cet appareil.',
            confirmLabel:'Supprimer',cancelLabel:'Garder',danger:true}))return;
          const latest=read(body,key);
          if(!latest||unlockedKey!==key||E.storageKey()!==key||!body.isConnected)return;
          latest.profiles=latest.profiles.filter(item=>item.id!==child.id);
          if(latest.current===child.id)latest.current=null;
          if(store(latest,key))parent();
        },{glyph:'trash'}))));
    }
    body.append(btn('Verrouiller l’espace',()=>{unlockedKey=null;parent();},{glyph:'lock'}));
  }
  function pinScreen(body,state,key,onUnlock){
    const existing=!!state.pin;
    const password=()=>h('input',{class:'input',type:'password',inputmode:'numeric',pattern:'[0-9]{6}',maxlength:6,required:true,autocomplete:'off'});
    const code=password(),repeat=existing?null:password();
    const error=h('p',{role:'status',class:'kids-error',hidden:true});
    const submit=h('button',{class:'btn btn-primary kids-btn',type:'submit'},existing?'Ouvrir':'Créer le code');
    body.append(card(h('h2',null,existing?'Saisis le code parent':'Créer un code parent'),
      h('p',null,'Le code à six chiffres protège les profils et les réglages dans ce navigateur.'),
      h('form',{class:'kids-form',onsubmit:async event=>{
        event.preventDefault();
        error.hidden=true;
        if(pinWaitUntil>Date.now()||(repeat&&repeat.value!==code.value)){
          error.hidden=false;
          error.textContent=pinWaitUntil>Date.now()?'Réessaie dans quelques secondes.':'Les deux codes sont différents.';
          return;
        }
        submit.disabled=true;
        try{
          const valid=existing?await E.verify(code.value,state):await E.protect(code.value,key);
          if(!body.isConnected||E.storageKey()!==key)return;
          if(!valid){
            if(++pinErrors>=5){pinWaitUntil=Date.now()+20000;pinErrors=0;}
            error.hidden=false;error.textContent='Ce code ne correspond pas.';return;
          }
          pinErrors=0;
          if(onUnlock){onUnlock();return;}
          unlockedKey=key;
          parent();
          if(!existing&&!parentAction)batchProfiles(key);
        }catch{error.hidden=false;error.textContent='Le stockage sécurisé du navigateur est indisponible.';}
        finally{submit.disabled=false;}
      }},field('Code à six chiffres',code),repeat?field('Confirmer le code',repeat):null,error,submit)));
  }
  function batchProfiles(key){
    const name=h('input',{class:'input',required:true,maxlength:22,autocomplete:'off',placeholder:'Ex. Juan Daniel','aria-label':'Pseudonyme'});
    const list=h('div',{class:'kids-form'}),status=h('p',{class:'kids-note',role:'status'}),duplicate=h('div');
    const root=h('div',{class:'kids-form'},h('form',{class:'kids-guest-add',onsubmit:event=>{
      event.preventDefault();
      if(unlockedKey!==key||E.storageKey()!==key)return;
      const state=read(root,key),pseudo=name.value.trim();
      if(!state||!pseudo)return;
      state.drafts??=[];
      PV.util.clear(duplicate);
      const existing=[...state.profiles,...state.drafts].find(item=>item.name.toLocaleLowerCase('fr')===pseudo.toLocaleLowerCase('fr'));
      if(existing){status.textContent='Ce pseudonyme existe déjà.';duplicate.append(btn('Ouvrir '+existing.name,
        ()=>profileScreen(existing,key,state.drafts.includes(existing),refresh),{glyph:'settings'}));return;}
      state.drafts.push({id:PV.util.uid('child'),name:pseudo});
      if(store(state,key)){name.value='';status.textContent=pseudo+' ajouté.';refresh();name.focus();}
    }},field('Pseudonyme',name),h('button',{type:'submit',class:'btn btn-primary kids-btn'},'Ajouter')),status,duplicate,list);
    function refresh(){
      const state=read(root,key);
      PV.util.clear(list);
      list.append(...expand((state?.drafts||[]).map(draft=>btn(draft.name+' · À configurer',
        ()=>profileScreen(draft,key,true,refresh),{glyph:'settings'})),7).flat().filter(Boolean));
    }
    refresh();
    PV.modal.open({title:'Ajouter des profils',placement:'bottom',body:root,initialFocus:name,onClose:()=>{
      if(PV.router.path===parentPath&&unlockedKey===key)parent();
    }});
  }
  function tabs(labels,panels){
    const tablist=h('div',{role:'tablist',class:'kids-tabs'});
    const ids=labels.map(()=>PV.util.uid('kids-tab'));
    const buttons=labels.map((label,index)=>btn(label,()=>select(index),{role:'tab',id:ids[index],'aria-controls':ids[index]+'-panel'}));
    function select(index){
      for(let i=0;i<panels.length;i++){
        panels[i].hidden=i!==index;
        buttons[i].setAttribute('aria-selected',String(i===index));buttons[i].tabIndex=i===index?0:-1;
      }
    }
    tablist.addEventListener('keydown',event=>{
      const index=buttons.indexOf(event.target);
      if(index<0||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      event.preventDefault();
      const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+buttons.length+(event.key==='ArrowRight'?1:-1))%buttons.length;
      select(next);buttons[next].focus();
    });
    tablist.append(...buttons);
    panels.forEach((panel,i)=>{panel.id=ids[i]+'-panel';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',ids[i]);});
    select(0);
    return {body:h('div',{class:'kids-form'},tablist,panels),select};
  }
  function profileScreen(record,key,draft,onSave){
    const child=draft?null:record;
    const name=h('input',{class:'input',required:true,maxlength:22,value:record.name});
    const band=h('select',{class:'select'},E.bands.map(([label],i)=>h('option',{value:i+1,selected:(child?.band||3)===i+1},label)));
    const level=levelSelect(child?E.progress(child).level:3);
    level.disabled=!!child;
    const limit=h('select',{class:'select'},[5,10,15,20,30,0].map(n=>h('option',{value:n,selected:(child?.limit??15)===n},n?n+' min':'Libre')));
    const audio=h('input',{type:'checkbox',checked:child?.audio!==false});
    const reduced=h('input',{type:'checkbox',checked:!!child?.reduced});
    const fast=h('input',{type:'checkbox',checked:!!child?.fastBonus});
    const consent=child?null:h('input',{type:'checkbox'});
    const error=h('p',{role:'status',class:'kids-error',hidden:true});
    function adjust(){fast.disabled=Number(band.value)<3;}
    band.addEventListener('change',()=>{if(!child)level.value=band.value;adjust();});
    level.addEventListener('change',adjust);adjust();
    const editor=tabs(['Profil','Jeu'],[
      h('section',{class:'kids-form'},field('Pseudonyme',name),field('Âge indicatif',band),field(child?'Niveau actuel du parcours':'Niveau de départ',level),
        consent?check('Je suis l’adulte responsable et j’autorise ce profil.',consent):null),
      h('section',{class:'kids-form'},field('Durée maximale par partie',limit),check('Lire les questions et les corrections',audio),
        check('Limiter les effets',reduced),check('Autoriser le bonus de rapidité à partir du niveau 3',fast))
    ]);
    const modal=PV.modal.open({title:record.name,placement:'bottom',body:h('div',{class:'kids-form'},editor.body,error),
      footer:btn('Enregistrer',()=>{
        if(unlockedKey!==key||E.storageKey()!==key)return;
        const pseudo=name.value.trim(),latest=read(editor.body,key);
        if(!latest)return;
        if(!pseudo||[...latest.profiles,...(latest.drafts||[])].some(item=>item.id!==record.id&&item.name.toLocaleLowerCase('fr')===pseudo.toLocaleLowerCase('fr'))||consent&&!consent.checked){
          editor.select(0);error.hidden=false;
          error.textContent=!pseudo?'Choisis un pseudonyme.':consent&&!consent.checked?'Confirme l’autorisation du parent.':'Ce pseudonyme existe déjà.';return;
        }
        const values={name:pseudo,band:Number(band.value),limit:Number(limit.value),
          audio:audio.checked,reduced:reduced.checked,fastBonus:fast.checked&&!fast.disabled};
        if(child){
          const item=latest.profiles.find(row=>row.id===child.id);
          if(!item)return;
          Object.assign(item,values);
        }else{
          const id=record.id;
          if(!latest.drafts?.some(item=>item.id===id))return;
          latest.drafts=latest.drafts.filter(item=>item.id!==id);
          latest.profiles.push({id,...values,progress:{level:Number(level.value),streak:0},history:[],format:'fast',timed:false,consentAt:Date.now()});
          if(!latest.current)latest.current=id;
        }
        if(store(latest,key)){PV.modal.close(modal);if(onSave)onSave();else parent();}
      },{style:'primary',glyph:'check'})});
  }
  function history(child){
    if(PV.passes?.allow(2)===false)return;
    const date=at=>new Date(at).toLocaleDateString('fr-FR');
    const sessions=child.history.filter(item=>item.entries.length&&!item.limitReached);
    const week=new Date();week.setHours(0,0,0,0);week.setDate(week.getDate()-6);
    const recent=sessions.filter(item=>item.at>=+week);
    const days=new Set(recent.map(item=>date(item.at))).size;
    const last=sessions[0];
    const challenges=sessions.filter(item=>item.kind==='defi');
    const series=sessions.filter(item=>(item.kind||'parcours')==='parcours').slice(0,7).reverse();
    const issues=E.difficulties(child);
    const browse=(title,list)=>PV.modal.open({title,body:h('div',{class:'kids-form'},expand(list.map(item=>historyButton(child,item)),7),
      !list.length?h('p',null,'Aucune séance pour cette période.'):null)});
    const percentages=series.map(item=>Math.round(item.correct*100/item.entries.length));
    const graph=h('canvas',{class:'kids-trend-curve',width:320,height:92,'aria-hidden':'true'});
    if(series.length){
      const context=graph.getContext('2d');
      const points=percentages.map((value,i)=>[(i+.5)*320/series.length,82-value*.72]);
      context.strokeStyle='#d9af60';context.lineWidth=3;context.beginPath();
      points.forEach(([x,y],i)=>{if(i)context.lineTo(x,y);else context.moveTo(x,y);});context.stroke();
      context.fillStyle='#ffe4a8';
      points.forEach(([x,y])=>{context.beginPath();context.arc(x,y,4,0,Math.PI*2);context.fill();});
    }
    const chart=h('div',{class:'kids-form'},graph,h('div',{class:'kids-trend'},series.map((item,index)=>h('button',{
      type:'button',onclick:()=>showSaved(child,item),
      'aria-label':date(item.at)+' · '+percentages[index]+' % de bonnes réponses'
    },h('strong',null,percentages[index]+' %'),h('span',null,date(item.at).slice(0,5))))));
    const pages=tabs(['Évolution','Défis','À revoir'],[
      h('section',{class:'kids-form'},h('div',{class:'kids-metrics'},
        btn(sessions.length+' séances',()=>browse('Séances terminées',sessions)),
        btn(days+' / 7 jours joués',()=>browse('Sept derniers jours',recent)),
        last?btn(last.score+' pts · Dernière séance',()=>showSaved(child,last)):null),
        series.length?card(h('h3',null,'Réussite en parcours'),chart):null,
        sessions.length?btn('Voir les séances',()=>browse('Historique des séances',sessions),{glyph:'chart'}):h('p',null,'Pas encore de séance terminée.')),
      h('section',{class:'kids-form'},h('p',null,challenges.length+' défi(s) terminé(s)'),
        expand(challenges.map(item=>historyButton(child,item)),7)),
      h('section',{class:'kids-form'},issues.length?expand(issues.map(item=>btn(item.card.reference+' · '+item.seen+' fois · '+item.errors+
        ' erreur(s)'+(item.timeouts?' · '+item.timeouts+' temps écoulé(s)':'')+(item.streak>=2?' · En progrès':''),()=>showDifficulty(item))),5):h('p',null,'Aucune question à revoir pour le moment.'),
        issues.some(item=>item.streak<2)?btn('Réviser les questions à revoir',()=>startReview(child,issues.filter(item=>item.streak<2).slice(0,5).map(item=>item.card)),
          {style:'primary',glyph:'play'}):null)
    ]);
    PV.modal.open({title:'Évolution de '+child.name,placement:'bottom',body:h('div',{class:'kids-form'},progressCard(child),pages.body)});
  }
  function expand(rows,limit){
    return [rows.slice(0,limit),rows.length>limit?h('details',null,h('summary',null,'Voir plus'),rows.slice(limit)):null];
  }
  function showDifficulty(item){
    const lines=item.attempts.map(attempt=>h('p',{class:'kids-note'},new Date(attempt.at).toLocaleDateString('fr-FR')+' · '+attempt.result));
    PV.modal.open({title:'Question à revoir',body:h('div',{class:'kids-form'},h('h3',null,item.card.question),
      h('p',null,item.seen+' fois rencontrée · '+item.errors+' erreur(s) · '+item.timeouts+' temps écoulé(s)'),
      item.unknown?h('p',{class:'kids-note'},item.unknown+' association(s) à revoir. Le détail par mot n’a pas été enregistré.'):null,
      citation(item.card),expand(lines,7))});
  }
  function startReview(child,cards){
    const key=E.storageKey();
    if(unlockedKey!==key||!read(null,key)?.profiles.some(item=>item.id===child.id)||!cards.length)return;
    match=null;run=E.review(child,cards);runKey=key;
    PV.modal.closeAll();PV.router.go(gamePath);
  }
  function historyButton(child,item){
    return btn(new Date(item.at).toLocaleDateString('fr-FR')+' · '+(item.kind==='defi'?
      (item.placement?item.placement.rank+' / '+item.placement.total:'Rang non enregistré'):item.kind==='revision'?'Révision':'Parcours')+
      ' · '+item.score+' pts · Niveau '+item.level,
      ()=>showSaved(child,item),{glyph:'chart'});
  }
  function localSetup(body,state,key){
    const level=levelSelect(3),timed=h('input',{type:'checkbox',checked:false});
    const format=h('select',{class:'select'},Object.entries(E.formats).map(([value,item])=>h('option',{value},item.label)));
    const selected=state.profiles.map(profile=>[profile.id,h('input',{type:'checkbox'})]);
    const guest=h('input',{class:'input',placeholder:'Pseudonyme',maxlength:22});
    const guests=[],list=h('div',{class:'kids-guest-list'});
    const message=h('p',{class:'kids-note',role:'status'},'Choisis de 2 à 8 joueurs.');
    function addGuest(){
      const name=guest.value.trim();
      if(!name)return;
      if(guests.length>=8){message.textContent='Huit joueurs maximum.';return;}
      if([...state.profiles,...guests].some(item=>item.name.toLocaleLowerCase('fr')===name.toLocaleLowerCase('fr'))){
        message.textContent='Ce pseudonyme est déjà dans la liste.';return;
      }
      const player={id:PV.util.uid('guest'),name,band:3,audio:true};
      guests.push(player);guest.value='';guest.focus();
      const badge=btn(name+' ×',()=>{guests.splice(guests.indexOf(player),1);badge.remove();});
      list.append(badge);
      message.textContent='Choisis de 2 à 8 joueurs.';
    }
    guest.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();addGuest();}});
    const recap=h('p',{class:'kids-note'});
    const currentPlayers=()=>{
      const ids=new Set(selected.filter(([,input])=>input.checked).map(([id])=>id));
      return (read(body,key)?.profiles||[]).filter(item=>ids.has(item.id)).concat(guests);
    };
    body.append(card(h('h2',null,'Défi sur cet appareil'),btn('Configurer le défi',configure,{style:'primary',glyph:'play'}),
      btn('Revenir aux profils',()=>{parentAction=null;parent();})));
    configure();
    function configure(){
      PV.biblePrograms.twoSteps({title:'Défi sur cet appareil',steps:['Participants','Règles'],
        first:h('section',{class:'kids-form'},selected.map(([id,input])=>check(state.profiles.find(item=>item.id===id).name,input)),
          h('div',{class:'kids-guest-add'},field('Ajouter un invité',guest),btn('Ajouter',addGuest,{glyph:'plus'})),list),
        second:h('section',{class:'kids-form'},recap,field('Niveau du défi',level),field('Format',format),check('Activer le chrono',timed)),
        next:()=>{
          if(guest.value.trim())addGuest();
          const players=currentPlayers();
          if(players.length<2||players.length>8){message.textContent='Il faut de 2 à 8 joueurs pour démarrer.';return false;}
          recap.textContent=players.map(item=>item.name).join(' · ');return true;
        },error:message,saveLabel:'Préparer le défi',save:()=>{
        if(unlockedKey!==key||E.storageKey()!==key)return;
        const players=currentPlayers();
        if(players.length<2||players.length>8){message.textContent='Il faut de 2 à 8 joueurs pour démarrer.';return;}
        match=E.createMatch(players,Number(level.value),format.value,timed.checked);
        if(!match){message.textContent='Questions insuffisantes à ce niveau.';return;}
        run=null;runKey=key;PV.router.go(gamePath);
        }});
    }
  }
  function remoteSetup(body,key){
    const name=h('input',{class:'input',maxlength:60,value:'Défi Bonus Kids',required:true});
    const level=levelSelect(3);
    const date=new Date(Date.now()+600000);
    date.setMinutes(date.getMinutes()-date.getTimezoneOffset());
    const startAt=h('input',{class:'input',type:'datetime-local',value:date.toISOString().slice(0,16),required:true});
    const capacity=h('input',{class:'input',type:'number',min:2,max:8,value:4,required:true});
    const formats=h('select',{class:'select'},Object.entries(E.formats).map(([value,item])=>h('option',{value},item.label)));
    const notice=h('p',{role:'status',class:'kids-note'});
    const recap=h('p',{class:'kids-note'});
    let busy=false;
    body.append(card(h('h2',null,'Défi à distance'),btn('Configurer l’invitation',configure,{style:'primary',glyph:'users'}),
      btn('Revenir aux profils',()=>{parentAction=null;parent();})));
    configure();
    function configure(){
      PV.biblePrograms.twoSteps({title:'Programmer un défi à distance',steps:['Partie','Invitation'],
        first:h('section',{class:'kids-form'},field('Niveau commun',level),field('Format',formats),field('Nombre de places',capacity)),
        second:h('section',{class:'kids-form'},recap,field('Nom du défi',name),field('Départ · heure locale',startAt)),
        error:notice,next:()=>{
          if(!capacity.checkValidity()){notice.textContent='Choisis de 2 à 8 places.';return false;}
          recap.textContent='Niveau '+level.value+' · '+E.formats[formats.value].label+' · '+capacity.value+' places';return true;
        },saveLabel:'Créer l’invitation',save:async()=>{
          if(busy||unlockedKey!==key||E.storageKey()!==key)return;
          const date=new Date(startAt.value);
          if(!name.value.trim()||!Number.isFinite(+date)||date<=Date.now()){
            notice.textContent='Indique le nom et une heure de départ future.';return;
          }
          busy=true;
          try{
            const room=await PV.online.api('kids_create',{name:name.value,level:Number(level.value),
              format:formats.value,capacity:Number(capacity.value),start:date.toISOString()});
            if(body.isConnected&&notice.isConnected)PV.router.go('/defi/kids/salle/'+room.id);
          }catch(error){notice.textContent=error.message;}
          finally{busy=false;}
        }});
    }
  }
  function exportChild(child){
    const url=URL.createObjectURL(new Blob([JSON.stringify(child,null,2)],{type:'application/json'}));
    const a=h('a',{href:url,download:'defi-bonus-kids-'+child.id+'.json'});
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function start(profile,level,format,timed){
    const key=E.storageKey(),state=read(null,key);
    const current=state?.profiles.find(item=>item.id===state.current&&item.id===profile.id);
    if(!current||level>E.progress(current).level){PV.ui.toast('Ce niveau du parcours est verrouillé.');return;}
    const created=E.create(current,level,format,timed);
    if(!created){PV.ui.toast('Questions insuffisantes à ce niveau.');return;}
    current.progress=E.progress(current);current.format=format;current.timed=timed;
    if(!store(state,key))return;
    match=null;run=created;runKey=key;
    run.limitAt=current.limit?Date.now()+current.limit*60000:0;
    PV.modal.closeAll();
    if(PV.router.path===gamePath)game();
    else PV.router.go(gamePath);
  }
  function clearClock(){
    clearInterval(tickHandle);
    tickHandle=null;startedAt=0;clockReady=false;
  }
  function clockText(ms){
    const seconds=Math.max(0,Math.ceil(ms/1000));
    return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  }
  function tick(){
    if(PV.router.path!==gamePath||!run){clearClock();return;}
    if(run.limitAt&&Date.now()>=run.limitAt){
      clearClock();
      run.limitReached=true;run.status='report';
      PV.voice.stopSpeaking();PV.modal.closeAll();
      game();return;
    }
    if(sessionLabel&&run.limitAt)sessionLabel.textContent=clockText(run.limitAt-Date.now());
    if(run.status!=='question'||!startedAt||!run.duration)return;
    const left=Math.max(0,remaining-(performance.now()-startedAt));
    clockLabel.textContent=clockText(left);
    if(!left)choose(null,true);
  }
  function pauseClock(){
    if(startedAt)remaining=Math.max(0,remaining-(performance.now()-startedAt));
    startedAt=0;
  }
  function resumeClock(){
    if(run?.status==='question'&&run.duration&&clockReady&&!document.hidden&&!PV.modal.stack.length&&!startedAt)startedAt=performance.now();
  }
  function leave(){
    const destination=run?.kind==='revision'?parentPath:homePath;
    if(match?.status==='report'||(!match&&(!run||run.status==='report'))){clearClock();run=null;match=null;PV.router.go(destination);return;}
    pauseClock();
    PV.modal.confirm({title:'Quitter cette partie ?',text:'Les parties terminées restent dans ton historique.',
      confirmLabel:'Quitter',cancelLabel:'Reprendre'}).then(ok=>{
      if(ok){clearClock();run=null;match=null;PV.router.go(destination);}
      else resumeClock();
    });
  }
  function pause(){
    pauseClock();
    PV.modal.open({title:'Petite pause',body:h('p',null,'Tu peux reprendre quand tu veux.'),
      footer:btn('Reprendre',()=>PV.modal.close(PV.modal.stack.at(-1)),{style:'primary',glyph:'play'}),
      onClose:resumeClock});
  }
  function choose(value,timeout=false){
    if(!run||run.status!=='question')return;
    pauseClock();
    E.answer(run,value,{remaining,timeout:timeout||(clockReady&&!!run.duration&&remaining<=0)});
    PV.voice.stopSpeaking();
    game();
  }
  function advance(){PV.voice.stopSpeaking();if(match)E.advanceMatch(match);else E.next(run);game();}
  function questionText(item){
    if(item.kind==='tf')return item.prompt+' La réponse proposée est '+item.statement+'. Vrai ou faux ?';
    if(item.kind==='cloze')return item.gap[0]+' mot manquant '+item.gap[1];
    if(item.kind==='picture')return item.prompt+' '+E.images[item.image];
    if(item.kind==='pairs')return item.prompt+' '+(item.prompts||item.cards.map(card=>card.question)).join(' ');
    return item.prompt;
  }
  function speak(text,done){
    return PV.voice.readQuestion(text,{force:true,scope:'kids',onDone:done});
  }
  function game(){
    clearClock();sessionLabel=null;
    if(match&&runKey===E.storageKey()&&match.status!=='play'){matchScreen();return;}
    const contestant=match?.active[match.turn];
    if(contestant)run=contestant.attempt;
    const profile=run&&runKey===E.storageKey()&&(contestant?.player||read(null,runKey)?.profiles.find(item=>item.id===run.profileId));
    if(!profile){run=null;PV.router.go(homePath,{replace:true});return;}
    const body=frame(contestant?.player.name||(run.kind==='revision'?'À revoir':'Mon parcours'),leave,{profile,action:run.status==='question'?
      btn('',pause,{glyph:'pause','aria-label':'Pause'}):null});
    if(run.status==='report'){
      if(!run.saved){
        try{run.saved=E.save(run,runKey);}catch{PV.ui.toast('Le bilan reste disponible dans cette partie.');}
      }
      showReport(body,profile,E.report(run));return;
    }
    if(run.limitAt)tickHandle=setInterval(tick,150);
    if(run.status==='round'){showRound(body);return;}
    const active=run,item=run.questions[run.cursor],format=E.formats[run.format];
    const no=run.cursor-format.rounds.slice(0,run.round).reduce((sum,n)=>sum+n,0)+1;
    clockLabel=h('span',{role:'timer','aria-label':'Temps restant'},clockText(run.duration*1000));
    body.append(h('div',{class:'kids-hud'},h('strong',null,run.kind==='revision'?'Révision':E.phases[run.round]),
      h('span',null,'Question '+no+' / '+(run.kind==='revision'?run.questions.length:format.rounds[run.round])),
      h('span',{class:'kids-score'},icon('star'),run.score+' pts'),run.duration&&run.status==='question'?clockLabel:null));
    if(run.status==='feedback'){
      const result=run.entries.at(-1);
      const correction=item.cards.map(entry=>entry.answer+'. '+entry.evidence).join(' ');
      const details=card(h('h2',null,result.timeout?'Temps écoulé':result.correct?'Bien trouvé !':'À découvrir'),
        h('p',{class:'kids-note'},result.correct?'+'+(result.base+result.speed+result.series)+' points'+
          (result.series?' · Série +30':'')+(result.speed?' · Rapidité +'+result.speed:''):'Lis la réponse et découvre le passage.'),
        item.cards.map(citation),h('div',{class:'kids-actions'},
          btn('Écouter la correction',()=>speak(correction),{glyph:'volume'}),
          btn('Continuer',advance,{style:'primary',glyph:'arrowRight'})));
      details.classList.add(result.correct?'kids-feedback-good':'kids-feedback-review');
      body.append(details);
      if(profile.audio)queueMicrotask(()=>{if(details.isConnected)speak(correction);});
      return;
    }
    const question=card(h('div',{class:'kids-section-row'},h('small',{class:'kids-type'},E.labels[item.kind]),
      btn('',()=>speak(questionText(item),ready),{'aria-label':'Écouter la question',glyph:'volume'})),
      h('h2',null,item.prompt));
    if(item.kind==='picture')question.append(h('img',{class:'kids-mystery',src:art+item.image+'.webp',alt:E.images[item.image]}));
    if(item.kind==='tf')question.append(h('p',{class:'kids-statement'},'Réponse proposée : '+item.statement));
    if(item.kind==='cloze')question.append(h('p',{class:'kids-statement'},item.gap[0],h('span',{class:'kids-gap','aria-label':'mot manquant'},'…'),item.gap[1]));
    question.append(questionControls(item,choose));
    body.append(question);
    if(run.limitAt){
      sessionLabel=h('span',{role:'timer','aria-label':'Temps de la séance'},clockText(run.limitAt-Date.now()));
      body.append(h('p',{class:'kids-session-time'},'Séance · ',sessionLabel));
    }
    remaining=run.duration*1000;
    if(run.duration&&!tickHandle)tickHandle=setInterval(tick,150);
    function ready(){if(run===active&&question.isConnected&&run.status==='question'){clockReady=true;resumeClock();}}
    if(profile.audio)queueMicrotask(()=>{if(question.isConnected&&run===active&&run.status==='question')speak(questionText(item),ready);});
    else ready();
  }
  function matchScreen(){
    const body=frame('Défi entre enfants',leave);
    const format=E.formats[match.format];
    if(match.status==='report'){
      const final=match.rounds.at(-1).rows;
      const winners=final.filter(row=>row.total===final[0].total&&row.points===final[0].points);
      body.append(h('section',{class:'kids-arena'},icon('trophy'),h('h2',null,winners.length>1?'Victoire partagée':'Bravo '+winners[0].player.name+' !'),
        h('p',null,winners.map(row=>row.player.name).join(' · '))));
      const remaining=match.rounds.slice(0,-1).reverse().flatMap((batch,index)=>batch.rows.map(row=>({...row,reached:2-index}))).filter((row,index,rows)=>
        !final.some(item=>item.player.id===row.player.id)&&rows.findIndex(item=>item.player.id===row.player.id)===index);
      const ranking=[...final.map(row=>({...row,reached:3})),...remaining];
      if(!match.saved){
        for(const {player,attempt} of match.contestants){
          const row=ranking.find(item=>item.player.id===player.id);
          attempt.placement={rank:rankOf(ranking,row),total:ranking.length};
        }
        try{match.saved=E.saveMany(match.contestants.map(item=>item.attempt),runKey);}
        catch{PV.ui.toast('Les bilans sont visibles dans cette partie.');}
      }
      body.append(scoreboard(ranking,null,true),card(h('h2',null,'Bilans individuels'),
        match.contestants.map(item=>btn(item.player.name,()=>showSaved(item.player,E.report(item.attempt)),{glyph:'book'}))),
        btn('Retour au Studio Kids',leave,{style:'primary',glyph:'arrowRight'}));
      return;
    }
    if(match.status==='round'){
      const round=match.rounds.at(-1);
      body.append(h('section',{class:'kids-arena'},icon('medal'),h('h2',null,E.phases[match.round]+' terminée')),
        scoreboard(round.rows,round.qualified),btn(match.round===2?'Voir le classement final':E.phases[match.round+1],advance,
          {style:'primary',glyph:'arrowRight'}));
      return;
    }
    if(match.status==='handoff'){
      const {player}=match.active[match.turn];
      const previous=format.rounds.slice(0,match.round).reduce((total,count)=>total+count,0);
      body.append(h('section',{class:'kids-arena'},h('span',{class:'kids-avatar','aria-hidden':'true'},Array.from(player.name)[0].toLocaleUpperCase('fr')),
        h('h2',null,player.name),h('p',null,'À toi de jouer !'),
        h('small',null,E.phases[match.round]+' · Question '+(match.cursor-previous+1)+' / '+format.rounds[match.round]),
        btn('Lancer',advance,{style:'primary',glyph:'play'})));
      return;
    }
    body.append(h('section',{class:'kids-arena'},icon(match.status==='launch'?'trophy':'medal'),
      h('h2',null,match.status==='launch'?'Les joueurs entrent en scène':E.phases[match.round]),
      h('p',null,'Niveau '+match.level+' · '+format.label+' · '+format.rounds[match.round]+' questions par joueur'),
      h('div',{class:'kids-players'},match.active.map(({player})=>h('span',null,player.name))),
      btn(match.status==='launch'?'Entrer dans le défi':'Commencer la manche',advance,{style:'primary',glyph:'play'})));
  }
  const rankOf=(rows,row)=>rows.findIndex(item=>item.total===row.total&&item.points===row.points&&item.reached===row.reached)+1;
  function scoreboard(rows,qualified,final=false){
    return card(h('h2',null,final?'Classement final':'Scores de la manche'),h('ol',{class:'kids-ranking'},rows.map(row=>{
      const rank=rankOf(rows,row);
      return h('li',null,h('b',null,rank),h('div',null,h('strong',null,row.player.name),
        final?null:h('small',null,row.points+' pts ce tour'+((row.qualified||qualified?.includes(row.player.id))?' · Qualifié':''))),
        h('strong',null,row.total+' pts'));
    })));
  }
  function remote(id){
    remoteCleanup?.();
    const body=frame('Défi Kids à distance',homePath);
    const content=h('div',{class:'kids-form'}),notice=h('p',{role:'status',class:'kids-note'});
    body.append(content,notice);
    let room,profileId,requesting=false,submitting=false,timer,clock,displayKey,offset=0,done=false,spokenSlot=-1;
    const input=()=>({id,profile:profileId});
    const localProfiles=()=>read(null)?.profiles||[];
    const localProfile=()=>localProfiles().find(item=>item.id===profileId);
    const link=()=>new URL(location.pathname+'#/defi/kids/salle/'+id,PV.util.publicOrigin()).href;
    function account(next){
      if(PV.online.account){next();return;}
      const auth=h('div',{class:'kids-form'});
      const panel=PV.modal.open({title:'Compte du parent',body:auth});
      PV.social.showAuth(auth,()=>{PV.modal.close(panel);if(body.isConnected)next();});
    }
    function reserve(){
      account(()=>{
        const key=E.storageKey(),state=read(body,key);
        if(!state)return;
        if(!state.profiles.length){pendingRoom=id;organize(null);return;}
        const target=h('div',{class:'kids-form'});
        const panel=PV.modal.open({title:'Valider un enfant',body:target,placement:'bottom'});
        const pick=()=>{
          PV.util.clear(target);
          const profiles=(read(target,key)?.profiles||[]).filter(child=>!(room.profiles||[]).includes(child.id));
          if(!profiles.length){target.append(h('p',null,'Tous les profils de cet appareil sont déjà inscrits.'));return;}
          const child=h('select',{class:'select'},profiles.map(item=>h('option',{value:item.id},item.name)));
          const allow=h('input',{type:'checkbox'}),status=h('p',{role:'status',class:'kids-note'});
          const enroll=btn('Réserver sa place',async()=>{
            if(!allow.checked||E.storageKey()!==key){status.textContent='Confirme l’autorisation pour ce profil.';return;}
            const chosen=profiles.find(item=>item.id===child.value);
            if(!chosen)return;
            enroll.disabled=true;
            try{
              await PV.online.api('kids_join',{id,profile:chosen.id,pseudo:chosen.name,accepted:true});
              if(!body.isConnected||E.storageKey()!==key)return;
              profileId=chosen.id;PV.modal.close(panel);poll();
            }catch(error){status.textContent=error.message;}
            finally{enroll.disabled=false;}
          },{style:'primary',glyph:'trophy'});
          target.append(field('Profil enfant',child),check('J’autorise cet enfant à participer.',allow),status,enroll);
        };
        pinScreen(target,state,key,pick);
      });
    }
    async function share(){
      const url=link();
      try{
        if(navigator.share){await navigator.share({title:room.title,url});return;}
        await navigator.clipboard.writeText(url);notice.textContent='Lien copié.';
      }catch(error){
        if(error.name!=='AbortError')PV.modal.open({title:'Lien d’invitation',body:h('input',{class:'input',readonly:true,value:url,onclick:event=>event.target.select()})});
      }
    }
    function saveRemote(){
      if(!room.history?.length||!localProfile())return;
      const rounds=E.phases.map((_,index)=>{
        const entries=room.history.filter(item=>item.round===index);
        return {index,correct:entries.filter(item=>item.correct).length,questions:entries.length,
          points:entries.reduce((total,item)=>total+item.base+item.series,0),qualified:false};
      }).filter(item=>item.questions);
      const attempt={id:'remote_'+id+'_'+profileId,kind:'defi',profileId,level:room.level,format:room.format,placement:room.placement,
        at:Date.parse(room.start),score:rounds.reduce((total,item)=>total+item.points,0),bestStreak:0,entries:room.history,rounds};
      try{E.save(attempt,E.storageKey());}catch{notice.textContent='Le bilan est visible dans cette salle.';}
      return attempt;
    }
    function clockTextForRoom(){
      if(!clock||!room?.deadline)return;
      const ms=Date.parse(room.deadline)-(Date.now()+offset);
      if(room.step!=='waiting'){clock.textContent=clockText(ms);return;}
      const seconds=Math.max(0,Math.ceil(ms/1000));
      const parts=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
      clock.querySelectorAll('strong').forEach((label,index)=>{label.textContent=String(parts[index]).padStart(2,'0');});
    }
    function render(){
      const key=JSON.stringify([room.step,room.slot,room.joined,room.answered,room.total,room.profiles,profileId,room.mine]);
      if(key===displayKey)return;
      displayKey=key;clock=null;
      PV.util.clear(content);
      const profiles=localProfiles().filter(item=>room.profiles?.includes(item.id));
      const picker=profiles.length>1?levelFreeProfiles(profiles):null;
      if(room.step==='waiting'){
        clock=h('div',{class:'kids-lobby-clock',role:'timer','aria-label':'Temps avant le départ'},
          ['Jours','Heures','Minutes','Secondes'].map(label=>h('div',null,h('strong'),h('small',null,label))));
        content.append(h('section',{class:'kids-arena'},icon('trophy'),h('h2',null,'Salle d’attente'),h('p',null,room.title),
          h('small',null,new Date(room.start).toLocaleString('fr-FR')),clock,h('p',null,room.total+' / '+room.capacity+' places réservées')),
          card(h('h2',null,'Niveau '+room.level+' · '+E.formats[room.format].label),
            h('p',null,'Mêmes questions et même temps pour tous. Le défi démarre à l’heure prévue avec au moins deux enfants.'),
            picker,room.joined?h('p',{class:'kids-note'},'Place confirmée pour '+localProfile()?.name+'.'):null,
            room.total<room.capacity?btn(room.joined?'Inscrire un autre enfant':'Valider la participation',reserve,{style:'primary',glyph:'check'}):null,
            room.mine?btn('Partager le lien',share,{glyph:'share'}):null));
      }else if(room.step==='cancelled'){
        content.append(card(h('h2',null,'Défi annulé'),h('p',null,'Il fallait au moins deux enfants inscrits au départ.')));
      }else if(room.step==='round'||room.step==='report'){
        const final=room.step==='report';
        content.append(h('section',{class:'kids-arena'},icon(final?'trophy':'medal'),
          h('h2',null,final?'Défi terminé':E.phases[room.round-1]+' terminée')));
        if(room.scores)content.append(scoreboard(room.scores.map(row=>({...row,player:{name:row.name}})),null,final));
        if(final){
          const attempt=saveRemote(),child=localProfile();
          if(attempt&&child)content.append(...reportContent(child,E.report(attempt)).slice(0,-1));
        }else{
          clock=h('span',{role:'timer','aria-label':'Prochaine manche'});
          content.append(card(h('p',null,E.phases[room.round]+' dans ',clock)));
        }
        if(picker)content.append(picker);
      }else if(room.question){
        const item=room.question;
        clock=h('span',{role:'timer','aria-label':'Temps restant'});
        content.append(h('div',{class:'kids-hud'},h('strong',null,E.phases[room.round-1]),
          h('span',null,'Question '+room.number+' / '+room.rounds[room.round-1]),clock));
        if(room.answered){content.append(card(h('h2',null,'Réponse enregistrée'),h('p',null,'La prochaine question démarre automatiquement.')));return;}
        const question=card(h('div',{class:'kids-section-row'},h('small',{class:'kids-type'},E.labels[item.kind]),
          btn('',()=>speak(questionText(item)),{glyph:'volume','aria-label':'Écouter la question'})),h('h2',null,item.prompt));
        if(item.kind==='picture')question.append(h('img',{class:'kids-mystery',src:art+item.image+'.webp',alt:E.images[item.image]}));
        if(item.kind==='tf')question.append(h('p',{class:'kids-statement'},'Réponse proposée : '+item.statement));
        if(item.kind==='cloze')question.append(h('p',{class:'kids-statement'},item.gap.join(' … ')));
        question.append(questionControls(item,submit));content.append(question);
        if(spokenSlot!==room.slot&&localProfile()?.audio){spokenSlot=room.slot;speak(questionText(item));}
      }else{
        content.append(card(h('h2',null,room.eliminated?'Ton défi est terminé':room.joined?'Manche en cours':'Inscriptions closes'),
          h('p',null,room.joined?'Le classement sera affiché à la fin de la manche.':'La partie a déjà démarré.'),picker,
          !PV.online.account?btn('Se connecter',()=>account(poll),{glyph:'lock'}):null));
      }
    }
    function levelFreeProfiles(profiles){
      const select=h('select',{class:'select'},[h('option',{value:''},'Choisir…'),...profiles.map(child=>
        h('option',{value:child.id,selected:child.id===profileId},child.name))]);
      select.addEventListener('change',()=>{profileId=select.value||undefined;spokenSlot=-1;poll();});
      return field('Profil de jeu',select);
    }
    async function submit(value){
      if(submitting||room.answered||Date.now()+offset>=Date.parse(room.deadline))return;
      submitting=true;
      const sent=room.slot;
      try{
        await PV.online.api('kids_answer',{...input(),slot:sent,value});
        if(done||sent!==room.slot)return;
        room.answered=true;PV.voice.stopSpeaking();render();
      }catch(error){if(!done)notice.textContent=error.message;}
      finally{submitting=false;poll();}
    }
    async function poll(){
      if(requesting||done)return;
      requesting=true;
      const selected=profileId,from=Date.now();
      try{
        const data=await PV.online.api('kids_view',input());
        if(done||selected!==profileId)return;
        offset=Date.parse(data.serverNow)-(from+Date.now())/2;
        room=data;
        if(!profileId&&room.profiles?.length===1&&localProfiles().some(item=>item.id===room.profiles[0])){
          profileId=room.profiles[0];return;
        }
        notice.textContent='';render();clockTextForRoom();
      }catch(error){if(!done)notice.textContent=error.message;}
      finally{requesting=false;}
    }
    const timerTick=setInterval(clockTextForRoom,250);
    timer=setInterval(poll,1700);
    remoteCleanup=()=>{done=true;clearInterval(timer);clearInterval(timerTick);remoteCleanup=null;};
    notice.textContent='Ouverture de l’invitation…';poll();
  }
  function questionControls(item,select){
    if(item.kind==='letters')return letterControls(item,select);
    if(item.kind==='pairs')return pairControls(item,select);
    return h('div',{class:'kids-choices'},item.options.map(value=>btn(value,()=>select(value))));
  }
  function letterControls(item,select){
    const used=[];
    const built=h('p',{class:'kids-letter-result','aria-live':'polite'},'Choisis les lettres.');
    const submit=btn('Valider le mot',()=>select(used.map(i=>item.letters[i]).join('')),{style:'primary',disabled:true});
    const letters=item.letters.map((letter,i)=>btn(letter,()=>{
      if(!used.includes(i)){used.push(i);refresh();}
    },{'aria-label':'Lettre '+letter}));
    function refresh(){
      built.textContent=used.map(i=>item.letters[i]).join(' ')||'Choisis les lettres.';
      letters.forEach((button,i)=>{button.disabled=used.includes(i);});
      submit.disabled=used.length!==letters.length;
    }
    return h('div',{class:'kids-form'},built,h('div',{class:'kids-letters'},letters),
      h('div',{class:'kids-actions'},btn('Effacer',()=>{used.length=0;refresh();}),submit));
  }
  function pairControls(item,select){
    const selected=[];
    const result=h('p',{role:'status',class:'kids-note'},'Choisis une question, puis son mot.');
    let active=0;
    const questions=item.prompts||item.cards.map(card=>card.question);
    const prompts=questions.map((question,i)=>btn(question,()=>{active=i;refresh();},{'aria-pressed':String(i===0)}));
    const options=item.options.map(value=>btn(value,()=>{
      const old=selected.indexOf(value);
      if(old>=0&&old!==active)delete selected[old];
      selected[active]=value;
      if(selected[1-active]===undefined)active=1-active;
      refresh();
    }));
    const submit=btn('Valider les deux paires',()=>select(selected),{style:'primary',disabled:true});
    function refresh(){
      prompts.forEach((button,i)=>{
        button.setAttribute('aria-pressed',String(i===active));
        button.textContent=questions[i]+(selected[i]?' · '+selected[i]:'');
      });
      const total=selected.filter(Boolean).length;
      result.textContent=total===2?'Tes deux paires sont prêtes.':total+' / 2 paires';
      submit.disabled=total!==2;
    }
    return h('div',{class:'kids-form'},h('div',{class:'kids-pairs'},prompts),h('div',{class:'kids-choices'},options),result,submit);
  }
  function citation(item){
    return h('article',{class:'kids-citation'},h('strong',null,item.answer),
      h('p',null,item.evidence),h('small',null,item.reference+' · Louis Segond 1910'),
      btn('Lire dans la Bible',()=>openBible(item),{glyph:'book'}),
      item.context?btn('Contexte · '+item.context.reference,()=>openBible({...item,start:item.context.start,end:item.context.start}),{glyph:'book'}):null);
  }
  function openBible(item){
    PV.bible.open({book:item.book,chapter:item.chapter,verse:item.start,start:item.start,end:item.end});
  }
  function showRound(body){
    const round=run.rounds.at(-1),last=round.index===2;
    body.append(card(h('h2',null,E.phases[round.index]+' terminée'),
      h('div',{class:'kids-award','aria-hidden':'true'},icon(round.qualified?'medal':'book')),
      h('p',{class:'kids-points'},round.correct+' / '+round.questions+' bonnes réponses'),
      h('p',null,round.points+' points ce tour · '+run.score+' au total'),
      h('p',{class:'kids-note'},last?'Tu as terminé la finale.':round.qualified?
        'Tu peux jouer la '+E.phases[round.index+1].toLocaleLowerCase('fr')+'.':
        'Le seuil était de '+round.target+' bonnes réponses. Retrouve les passages à relire dans ton bilan.'),
      btn(last||!round.qualified?'Voir mon bilan':E.phases[round.index+1],advance,{style:'primary',glyph:'arrowRight'})));
  }
  function showReport(body,profile,result){
    const current=read(null,runKey)?.profiles.find(item=>item.id===profile.id)||profile;
    if(result.kind==='revision'){
      body.append(...reportContent(profile,result).slice(0,-1),btn('Retour aux profils',leave,{style:'primary',glyph:'arrowRight'}));
      return;
    }
    body.append(...reportContent(profile,result),
      h('div',{class:'kids-actions'},btn('Continuer mon parcours',()=>start(current,E.progress(current).level,result.format,current.timed),{style:'primary',glyph:'refresh'}),
      btn('Retour au Studio Kids',leave,{glyph:'arrowRight'})));
  }
  function showSaved(profile,result){
    const body=h('div',{class:'kids-form'},reportContent(profile,result));
    PV.modal.open({title:'Bilan de '+profile.name,body});
  }
  function reportContent(profile,result){
    const visualize=entry=>E.byId.get(entry);
    const missed=[...new Set(result.entries.filter(entry=>!entry.correct).flatMap(entry=>entry.ids))].map(visualize).filter(Boolean);
    const example=visualize(result.entries[0]?.ids[0]);
    const tips=missed.length?missed:example?[example]:[];
    const rows=tips.map(item=>btn(item.reference,()=>PV.modal.open({title:'Je relis le passage',body:citation(item)}),{glyph:'book'}));
    const groups=[card(h('h2',null,result.champion?'Bravo '+profile.name+' !':'Mon bilan'),
      result.champion?h('p',{class:'kids-type'},icon('trophy'),' Finale terminée'):null,
      h('p',{class:'kids-points'},result.score+' points'),
      h('p',null,result.correct+' bonnes réponses sur '+result.entries.length),
      result.placement?h('p',{class:'kids-note'},'Classement · '+result.placement.rank+' sur '+result.placement.total):null,
      result.levelChange?h('p',{class:'kids-note'},result.levelChange>0?'Nouveau niveau ouvert · '+result.currentLevel:
        'Retour au niveau '+result.currentLevel+' · Le niveau '+result.level+' se rouvrira avec deux parties à 70 %.'):null,
      result.limitReached?h('p',{class:'kids-note'},'La durée prévue pour cette partie est atteinte.'):null,
      result.rounds.map(round=>h('div',{class:'kids-section-row'},h('span',null,E.phases[round.index]),h('b',null,round.points+' pts'))))];
    if(rows.length)groups.push(card(h('h2',null,missed.length?'À relire':'Une histoire à retrouver'),rows.slice(0,7),
      rows.length>7?h('details',null,h('summary',null,'Voir les autres passages'),rows.slice(7)):null));
    groups.push(btn('Découvrir le Parcours',()=>{
      if(PV.router.path===gamePath){run=null;clearClock();}
      PV.router.go('/parcours');
    },{glyph:'route'}));
    return groups;
  }
  window.addEventListener('hashchange',()=>{
    if(!location.hash.startsWith('#'+parentPath)){unlockedKey=null;parentAction=null;}
    if(!location.hash.startsWith('#'+gamePath))clearClock();
    if(!location.hash.startsWith('#'+homePath+'/salle/'))remoteCleanup?.();
  });
  document.addEventListener('visibilitychange',()=>{
    if(PV.router.path!==gamePath||run?.status!=='question')return;
    if(document.hidden)pauseClock();else resumeClock();
  });
  PV.kids={entry,home,parent,game,remote};
})(window.PV=window.PV||{});
