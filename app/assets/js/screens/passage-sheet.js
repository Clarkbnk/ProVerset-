/* Fiche commune à Bible, Avancer et aux corrections des jeux. */
(function (PV) {
  'use strict';
  const { h, icon, fmtDate } = PV.util;
  const S = PV.study;
  const modes = { reference:'Reconnaissance', recitation:'Restitution', words:'Mots du passage' };
  const sourceNames = { defi:'Défi', parcours:'Parcours', test_maitrise:'Test de maîtrise',
    engagement:'Évaluation d’engagement', rappel_autonome:'Rappel autonome' };
  const tones = { pending:'pending',weak:'weak',acquired:'acquired',mastered:'mastered' };
  const genre = book => book<=5?'Pentateuque':book<=17?'Livre historique':book<=22?'Livre poétique':
    book<=39?'Livre prophétique':book<=43?'Évangile':book===44?'Livre historique':book<=65?'Épître':'Livre prophétique';
  const btn = (label, run, glyph, gold = false) => h('button',{class:'passage-button '+(gold?'gold':'blue'),type:'button',onclick:run},
    glyph ? icon(glyph) : null,label);
  const panel = (...items) => h('section',{class:'passage-panel'},...items);
  const label = (state,override) => h('span',{class:'passage-badge '+(tones[state]||'neutral')},override||S.STATES[state]);
  const actionRow = (name, value, glyph, run) => h('button',{type:'button',class:'passage-row',onclick:run},
    icon(glyph),h('strong',null,name),h('span',null,value),icon('chevron'));

  function open(value, { origin = 'library', detailed = false } = {}) {
    const address = S.address(value);
    if (!address) return;
    if (['/defi/quiz','/defi/concentration'].includes(PV.router.path) && PV.play?.session && origin !== 'correction') return;
    const key = value.key || (value.id ? S.gameKey(value) : S.refKey(address));
    const body = h('div',{class:'passage-layout'});
    const footer = h('div',{class:'passage-controls'});
    let preview=!detailed;
    let previewDetail=false;
    let tab = 'essential';
    let detail = '';
    let justAdded = false;
    const position = { essential:0, follow:0 };
    let previewText;
    let fullText = '';
    let preserve;
    const entry = PV.modal.open({title:preview?value.ref:'Fiche du passage',className:'passage-sheet-wrap',body,footer,focus:false,
      onClose:() => { unsubscribe(); PV.voice.stopSpeaking(); }});
    const heading = entry.sheet.querySelector('.sheet-head h2');
    const edition=h('div',{class:'period passage-edition'},'Louis Segond 1910');
    heading.after(edition);
    const unsubscribe = PV.store.subscribe((_,reason) => {
      if (['bible-study','attempt','learning','engagement','spacing'].includes(reason) && entry.element.isConnected) {
        const top=entry.bodyWrap.scrollTop;
        draw();
        entry.bodyWrap.scrollTop=top;
      }
    });
    draw();
    if (preview) {
      PV.library.passage(address).then(passage => {
        if (!entry.element.isConnected) return;
        fullText = passage.text;
        if (previewText) previewText.textContent = fullText;
      }).catch(() => {});
    }

    function model() {
      const row = S.stored(key);
      const passage = { ...value,...row,...address,key,ref:row?.ref||value.ref,text:row?.text||value.excerpt||value.text };
      const related = S.overlaps(passage).map(item => ({
        item, relation:item.start===address.start&&item.end===address.end ? 'Extrait de la même référence' :
          item.start<=address.start&&item.end>=address.end ? 'Inclus dans'
          : address.start<=item.start&&address.end>=item.end ? 'Contient' : 'Chevauche'
      }));
      const id = row?.passageId || value.id;
      const plans = S.data().plans.filter(plan => plan.keys?.includes(key) ||
        (plan.ranges||[]).some(range=>range.book===address.book && range.start<=address.chapter && range.end>=address.chapter));
      const legacy = id ? PV.store.engagements.filter(plan => plan.passageIds?.includes(id)) : [];
      const agenda = S.data().tasks.filter(task=>task.passage?.key===key||plans.some(plan=>task.planId===plan.id));
      const memory = S.masteryProgress(row);
      const milestone=S.nextMilestone(row,memory);
      const sessions = row?.meditations || [];
      const linked = [...plans.map(plan=>({ plan,modern:true })),...legacy.map(plan=>({ plan,modern:false }))];
      const calls = {
        parcours:row?.attempts?.filter(test=>test.source==='parcours').length || 0,
        defi:row?.attempts?.filter(test=>test.source==='defi').length || 0,
        readings:S.data().readings.filter(read=>read.book===address.book&&read.chapter===address.chapter).length,
        practice:row?.practice||0
      };
      const tracked = !!(row?.status || Object.keys(row?.uses || {}).length || linked.length || agenda.length);
      return { row,passage,related,id,agenda,memory,milestone,sessions,linked,calls,tracked,
        hasFollow:!!(tracked||related.length||row?.attempts?.length||Object.values(calls).some(Boolean)) };
    }

    function move(next) {
      if (next===tab && !detail) return;
      if (!detail) position[tab]=entry.bodyWrap.scrollTop;
      detail=''; tab=next; draw();
      entry.bodyWrap.scrollTop=position[tab];
      body.querySelector('[aria-selected=true]')?.focus({preventScroll:true});
    }

    function show(next) {
      if (!detail) preserve=entry.bodyWrap.scrollTop;
      if(preview){previewDetail=true;preview=false;}
      detail=next;
      draw();
      entry.bodyWrap.scrollTop=0;
      body.querySelector('.passage-detail-back')?.focus({preventScroll:true});
    }

    function back() {
      if(previewDetail){preview=true;previewDetail=false;}
      detail='';draw();
      entry.bodyWrap.scrollTop=preserve||0;
      body.querySelector('[aria-selected=true]')?.focus({preventScroll:true});
    }

    function read(passage) {
      PV.bible.open({...passage,onClose:()=>{ if(entry.element.isConnected)draw(); }});
    }

    function train(m,assess = false) {
      const item = m.id ? PV.store.getPassage(m.id) : null;
      if (!item) return;
      const backRoute = PV.router.path.startsWith('/defi/') ? '/avancer' : PV.router.path;
      PV.modal.closeAll();
      if(assess) PV.play.startLearningRecall(item,{returnTo:backRoute});
      else PV.screens.trainingStart([item.id],backRoute);
    }

    function memorize(m,checked = false) {
      if (m.row?.uses.memorize) return;
      if (m.related.length && !checked) { show('relations'); return; }
      justAdded = true;
      S.add(m.passage,'memorize');
      PV.bibleHub.refresh();
      back();
      PV.ui.toast('Passage ajouté à mémoriser.');
    }

    function actions(m) {
      const state = m.row?.status;
      const next = m.id && PV.store.spacingFor(m.id)?.next;
      const review = Object.keys(m.row?.alerts||{}).length || next && next <= Date.now();
      const candidate = m.id && PV.store.getPassage(m.id);
      const canRecite = candidate?.modes?.dictee;
      const memory = !state ? ['Mémoriser',()=>memorize(m),'plus'] :
        state==='acquired' && canRecite ? ['Réciter sans aide',()=>train(m,true),'mic'] :
        state==='mastered' && !review ? ['Ouvrir dans la Bible',()=>read(m.passage),'book'] :
        [review?'Réviser ce passage':'S’entraîner',()=>train(m),'play'];
      const meditation = m.sessions.length ? ['Reprendre la méditation',()=>show('meditation'),'edit'] :
        [m.row?.uses.meditate?'Commencer la méditation':'Méditer',()=>PV.bibleHub.meditation(m.passage),'edit'];
      return { memory,meditation,canRecite };
    }

    function summary(m) {
      const passage=m.passage;
      const studyState=m.row?.status;
      const excerpt = Array.from(passage.text||'');
      const short=excerpt.length>205 ? excerpt.slice(0,202).join('').replace(/\s+\S*$/u,'')+'…' : passage.text;
      const title=h('div',{class:'passage-reference-head'},h('strong',null,passage.ref),studyState ? label(studyState) : null);
      const corpus=m.id&&PV.store.getPassage(m.id);
      const meta=[corpus?.book||passage.ref?.replace(/\s+\d+(?::.*)?$/,''),address.book<40?'Ancien Testament':'Nouveau Testament',genre(address.book)]
        .filter(Boolean);
      const nextPlan=m.linked.find(item=>!item.plan.archived&&item.plan.status!=='termine')||m.linked[0];
      const relation=m.related[0];
      const mixed=!studyState&&address.start!==address.end
        ? [...new Set(Object.entries(S.marks(address.book,address.chapter))
          .filter(([n])=>Number(n)>=address.start&&Number(n)<=address.end)
          .map(([,status])=>S.STATES[status]))] : [];
      const rows=[];
      if (Object.keys(m.row?.alerts||{}).length) rows.push(actionRow('Révision','À vérifier','refresh',()=>show('memory')));
      if (studyState) rows.push(actionRow('Mémorisation',label(studyState),'target',()=>show('memory')));
      if (nextPlan) rows.push(actionRow('Engagement',nextPlan.plan.title,'calendar',()=>show('plans')));
      if (m.row?.uses.meditate) rows.push(actionRow('Méditation',m.sessions.length ? m.sessions.length+' séance'+(m.sessions.length>1?'s':''):'À commencer','edit',()=>show('meditation')));
      if (mixed.length) rows.push(actionRow('États de la sélection',mixed.join(' · '),'layers',()=>show('relations')));
      if (m.agenda.length) rows.push(actionRow('Programmation',fmtDate(m.agenda[0].at),'bell',()=>show('plans')));
      return h('div',{class:'passage-content'},
        panel(h('button',{type:'button',class:'passage-reference',onclick:()=>read(passage)},
          h('span',{class:'passage-book-symbol'},icon('book')),h('span',{class:'passage-verse'},title,h('q',null,short)),icon('chevron')),
          h('div',{class:'passage-tags'},meta.map(text=>h('span',null,text)))),
        m.tracked || mixed.length ? panel(h('h3',null,icon('user'),'Ma situation avec ce passage'),rows.slice(0,3),
          relation ? btn(relation.relation+' '+relation.item.ref,()=>show('relations'),'layers') : null)
          : h('section',{class:'passage-panel passage-new'},
            h('div',{class:'passage-new-illustration','aria-hidden':'true'},icon('bulb')),
            h('div',{class:'passage-new-text'},h('h3',null,'Première découverte'),
              h('p',null,'Ce passage ne figure pas encore dans tes listes personnelles.'),
              relation ? btn(relation.relation+' '+relation.item.ref,()=>show('relations'),'layers') :
              m.calls.parcours ? btn('Rencontré dans Parcours · '+m.calls.parcours,()=>show('history'),'info') : null)));
    }

    function follow(m) {
      const { memory }=m;
      const cards=[];
      if (m.row?.status || memory.cycle.length) cards.push(panel(
        actionRow('Mémorisation','', 'target',()=>show('memory')),
        milestoneCard(m),
        metric('Reconnaissance',memory.reference),metric('Restitution',memory.recitation),
        h('small',null,memory.firstOral ? memory.days+' jour'+(memory.days>1?'s':'')+' depuis la première dictée réussie'
          : m.row?.status==='mastered'?'Maîtrise déjà établie':'La première dictée réussie démarre le délai de maîtrise.')));
      if (m.row?.uses.meditate) cards.push(panel(actionRow('Méditation',m.sessions.length ? m.sessions.length+' séance'+(m.sessions.length>1?'s':''):'À commencer','edit',()=>show('meditation')),
        m.sessions.length ? h('small',null,'Dernière séance · '+fmtDate(m.sessions.at(-1).at)) : null));
      if (m.linked.length || m.agenda.length) cards.push(panel(actionRow('Engagement',m.linked[0]?.plan.title||'Activité programmée','calendar',()=>show('plans'))));
      if (m.related.length) cards.push(panel(actionRow(m.related[0].relation,m.related[0].item.ref,'layers',()=>show('relations'))));
      if (Object.values(m.calls).some(Boolean)) cards.push(panel(actionRow('Autres activités','', 'chart',()=>show('history')),
        h('p',null,[m.calls.parcours?'Parcours · '+m.calls.parcours:'',m.calls.defi?'Défi · '+m.calls.defi:'',
          m.calls.practice?'Entraînements · '+m.calls.practice:'',m.calls.readings?'Lectures du chapitre · '+m.calls.readings:''].filter(Boolean).join(' • '))));
      return h('div',{class:'passage-content'},...cards,
        historyItems(m).length ? btn('Voir tout l’historique',()=>show('history'),'list') : null);
    }

    function metric(title,count) {
      return h('div',{class:'passage-metric'},h('span',null,title),PV.bibleHub.bar(Math.min(6,count),6,title),
        h('strong',null,Math.min(6,count)+' / 6'));
    }

    function milestoneCard(m) {
      const milestone=m.milestone;
      if (!milestone) return null;
      return h('div',{class:'passage-milestone'},h('strong',null,'Prochaine étape · '+milestone.next),
        h('p',null,milestone.label),milestone.step?h('small',null,milestone.step):null,
        m.row?.status==='weak'?h('small',null,'Il faut 8 réussites d’au moins 8/10 sur les 10 dernières évaluations pour passer à Acquis.'):null);
    }

    function historyItems(m) {
      const readings=S.data().readings.filter(read=>read.book===address.book&&read.chapter===address.chapter)
        .map(read=>({at:read.at,title:'Lecture du chapitre',description:read.source==='reader'?'Validée dans le lecteur':'Déclarée'}));
      return (m.row?.attempts||[]).map(test=>({at:test.at,title:sourceNames[test.source]||'Évaluation',description:modes[test.skill]+' · '+test.score+' / 10'}))
        .concat(m.sessions.map(item=>({at:item.at,title:'Méditation',description:'Séance enregistrée'})),readings,
          m.id ? PV.store.state.events.filter(ev=>ev.type==='learning'&&ev.passageId===m.id)
            .map(ev=>({at:ev.at,title:'Entraînement',description:ev.assisted?'Avec aide':''})) : [],
          m.row?.uses.memorize ? [{at:m.row.uses.memorize,title:'Ajout à mémoriser'}] : [])
        .sort((a,b)=>(b.at||0)-(a.at||0));
    }

    function details(m) {
      const state=m.row?.status;
      if (detail==='memory') {
        const stats=skill=> {
          const items=m.memory.cycle.filter(ev=>ev.skill===skill);
          const good=items.filter(ev=>ev.score>=(skill==='recitation'?9:8));
          return items.length ? h('p',null,modes[skill]+' · '+good.length+'/'+items.length+' ('+Math.round(good.length/items.length*100)+' %)') : null;
        };
        const a=actions(m);
        return [panel(m.row?.uses.memorize ? h('small',null,'Ajouté le '+fmtDate(m.row.uses.memorize)) : null,
          milestoneCard(m),
          metric('Reconnaissance',m.memory.reference),metric('Restitution',m.memory.recitation),
          stats('reference'),stats('recitation'),
          m.memory.firstOral ? h('p',null,'Première dictée réussie · '+fmtDate(m.memory.firstOral)) : null),
          btn(...a.memory,true),
          a.canRecite&&state!=='acquired' ? btn('Vérifier sans aide',()=>train(m,true),'mic') : null,
          state==='weak'&&S.pool().length>=S.MIN_POOL ? btn('Tester ma maîtrise',PV.biblePrograms.test,'target') : null];
      }
      if (detail==='meditation') return [panel(
        m.row?.uses.meditate?h('small',null,'Ajouté le '+fmtDate(m.row.uses.meditate)):null,
        ...m.sessions.slice().reverse().map(item=>h('details',null,h('summary',null,fmtDate(item.at)),
          [['Compréhension',item.understanding],['Action',item.application],['Prière',item.prayer]]
            .filter(([,text])=>text).map(([title,text])=>h('p',null,h('strong',null,title+' · '),text)))),
        m.agenda.find(task=>task.kind==='meditation'&&!task.done) ?
          h('p',null,'Prochaine méditation · '+fmtDate(m.agenda.find(task=>task.kind==='meditation'&&!task.done).at)) : null),
        btn('Ouvrir le carnet',()=>PV.meditations.open('follow',m.passage),'book'),
        btn('Nouvelle méditation',()=>PV.bibleHub.meditation(m.passage),'edit',true)];
      if (detail==='plans') return [
        ...m.linked.map(({plan,modern})=>panel(actionRow(plan.title||'Mon engagement',plan.end?fmtDate(plan.end):'', 'calendar',()=>{
          if(modern)PV.biblePrograms.detail(plan);else PV.router.go('/avancer/engagement/'+plan.id);
        }))),
        ...m.agenda.filter(task=>!task.done).map(task=>panel(actionRow(task.title,fmtDate(task.at),'bell',()=>PV.biblePrograms.taskDetail(task)))),
        btn('Ajouter à un engagement',()=>PV.biblePrograms.attach(S.add(m.passage)),'plus',true)];
      if (detail==='relations') return [
        ...m.related.map(({item,relation})=>panel(actionRow(relation,item.ref,'layers',()=>{PV.modal.close(entry,true);open(item,{origin});}),
          item.status ? label(item.status) : null)),
        !m.row?.uses.memorize ? btn('Mémoriser séparément',()=>memorize(m,true),'plus',true) : null];
      if (detail==='history') {
        const events=historyItems(m), list=h('div',{class:'passage-content'});
        const categories=[...new Set(events.map(event=>event.title))];
        function display(filter=''){
          PV.util.clear(list);
          PV.ui.appendPages(list,events.filter(item=>!filter||item.title===filter),item=>panel(h('strong',null,item.title),
            h('small',null,[item.at?fmtDate(item.at):'Date inconnue',item.description].filter(Boolean).join(' · '))));
        }
        display();
        return [categories.length>1?h('select',{class:'input','aria-label':'Filtrer l’historique',onchange:event=>display(event.target.value)},
          h('option',{value:''},'Toutes les activités'),categories.map(title=>h('option',{value:title},title))):null,list];
      }
      const offerAttachment = justAdded && !m.linked.length;
      const list=[
        ['Ouvrir dans la Bible',()=>read(m.passage),'book'],
        ...(offerAttachment?[actions(m).meditation]:[]),
        [m.row?.uses.favorite?'Retirer des favoris':'Ajouter aux favoris',()=>toggle(m,'favorite'),'star'],
        [m.row?.uses.reread?'Retirer de À relire':'Marquer à relire',()=>toggle(m,'reread'),'refresh'],
        ...(!offerAttachment?[[m.linked.length?'Voir le programme':'Ajouter à un engagement',
          ()=>m.linked.length ? show('plans') : PV.biblePrograms.attach(S.add(m.passage)),'target']]:[]),
        [m.agenda.some(task=>!task.done)?'Voir la programmation':'Programmer une activité',
          ()=>m.agenda.some(task=>!task.done)?show('plans'):PV.biblePrograms.schedule({passage:m.passage,kind:m.row?.uses?.memorize?'memorize':'reading'}),'calendar'],
        ['Partager',()=>PV.social.prepareQuote({...m.passage,reference:m.passage.ref,verse:m.passage.start}),'share']
      ];
      if (state==='mastered'&&!Object.keys(m.row?.alerts||{}).length) list.shift();
      return [...list.map(args=>btn(...args)),PV.voice.readButton(m.passage.text)];
    }

    function toggle(m,use) {
      if(m.row?.uses[use])S.removeUse(m.row,use);else S.add(m.passage,use);
      PV.bibleHub.refresh();
      back();
    }

    function openDetails(m) {
      position.preview=entry.bodyWrap.scrollTop;
      preview=false;
      tab=m.hasFollow?'follow':'essential';
      draw();
      entry.bodyWrap.scrollTop=0;
      body.querySelector('[aria-selected=true]')?.focus({preventScroll:true});
    }

    function backToPreview() {
      preview=true;
      detail='';
      draw();
      entry.bodyWrap.scrollTop=position.preview||0;
      body.querySelector('.passage-open-detail')?.focus({preventScroll:true});
    }

    function simple(m) {
      const passage=m.passage;
      const excerpt=value.excerpt||passage.text||'';
      const short=excerpt.length>160?excerpt.slice(0,157).replace(/\s+\S*$/u,'')+'…':excerpt;
      const memorized=!!m.row?.uses.memorize;
      const memorizedLabel=(S.STATES[m.row?.status]||'À mémoriser')+' ✓';
      const containing=!memorized&&m.related.find(link=>link.relation==='Inclus dans'&&link.item.status);
      const meditate=()=>PV.bibleHub.meditation(passage);
      const corpusText=m.id && PV.store.getPassage(m.id)?.text;
      previewText=h('div',{class:'passage-preview-scroll',tabindex:0,role:'region','aria-label':'Texte du passage',
        onscroll:event=>{ position.previewText=event.currentTarget.scrollTop; }},fullText||corpusText||value.text||passage.text||'');
      return h('div',{class:'passage-content passage-preview-content'},
        h('blockquote',{class:'passage-preview-quote','data-preview-size':short},previewText),
        containing?h('p',{class:'small'},'Inclus dans '+containing.item.ref+' · '+S.STATES[containing.item.status]):null,
        PV.voice.readButton(passage.text),
        h('div',{class:'passage-preview-actions'},
          memorized ? btn(memorizedLabel,()=>openDetails(m),'check',true) : btn('Mémoriser',()=>memorize(m),'target',true),
          btn('Méditer',meditate,'edit'),
          btn('Partager',()=>PV.social.prepareQuote({...passage,reference:passage.ref,verse:passage.start}),'share')),
        justAdded ? btn('Planifier la mémorisation',()=>PV.biblePrograms.schedule({passage,kind:'memorize'}),'calendar') : null,
        justAdded&&!m.linked.length ? btn('Ajouter à un engagement',()=>PV.biblePrograms.attach(S.add(passage)),'target') : null,
        h('button',{type:'button',class:'passage-row passage-open-detail',onclick:()=>openDetails(m)},
          icon('chart'),h('strong',null,'Voir la fiche du passage'),icon('chevron')));
    }

    function draw() {
      const m=model();
      const title=preview ? m.passage.ref : 'Fiche du passage';
      entry.sheet.setAttribute('aria-label',title);
      PV.util.clear(heading).append(...(preview?[]:[h('img',{src:'assets/branding/insigne.webp',alt:'',class:'passage-logo'})]),title);
      edition.hidden=!preview;
      entry.element.classList.toggle('passage-preview-wrap',preview);
      const foot=footer.parentElement;
      PV.util.clear(footer);
      if (preview) {
        PV.util.clear(body).append(simple(m));
        previewText.scrollTop=position.previewText||0;
        foot.hidden=false;
        footer.append(btn('Ouvrir dans la Bible',()=>read(m.passage),'book',true));
        return;
      }
      if(!m.hasFollow)tab='essential';
      const tabs=h('div',{class:'passage-tabs',role:'tablist','aria-label':'Vue du passage'},[['essential','Essentiel','target'],['follow','Suivi','chart']].map(([key,name,glyph])=>
        h('button',{type:'button',role:'tab','aria-selected':String(tab===key),disabled:key==='follow'&&!m.hasFollow,
          onclick:()=>move(key),onkeydown:event=>{
            if(!['ArrowLeft','ArrowRight'].includes(event.key)||!m.hasFollow)return;
            event.preventDefault();move(tab==='essential'?'follow':'essential');
          }},icon(glyph),name)));
      const names={memory:'Détail de mémorisation',meditation:'Méditations du passage',plans:'Programme et rappels',
        relations:'Passages associés',history:'Historique du passage',more:'Autres actions'};
      const view=detail ? h('div',{class:'passage-content'},
        h('button',{class:'passage-detail-back',type:'button',onclick:back},icon('arrowRight','flip'),'Retour à la fiche'),
        h('h3',null,names[detail]),details(m).filter(Boolean)) : (tab==='essential'?summary(m):follow(m));
      PV.util.clear(body).append(...(!detail&&!detailed?[h('button',{class:'passage-detail-back',type:'button',onclick:backToPreview},
        icon('arrowRight','flip'),'Retour à l’aperçu')]:[]),tabs,view);
      foot.hidden=!!detail||tab!=='essential';
      if(!foot.hidden){
        const {memory,meditation}=actions(m);
        const secondary=justAdded&&!m.linked.length ?
          ['Ajouter à un engagement',()=>PV.biblePrograms.attach(S.add(m.passage)),'target'] : meditation;
        footer.append(btn(...memory,true),h('div',{class:'passage-secondary'},
          btn(...secondary),btn('Autres actions',()=>show('more'),'list')));
      }
    }
    return entry;
  }

  PV.passageSheet={open};
})(window.PV);
