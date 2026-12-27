/* Recherche biblique, saisie segmentée et import de références. */
(function (PV) {
  'use strict';
  const { h, icon } = PV.util;
  const S=PV.study, L=PV.library;
  const ocrAssets=new URL('assets/ocr/',document.baseURI);
  let ocrScript;

  const canAdd=(row,destination)=>!row?.uses.memorize||(destination==='declared'&&row.status==='pending');

  function open({ onSelect, onRead, initial = '', browse = false, multiple = false, destination='memorize' } = {}) {
    // Une recherche lancée dans le lecteur garde sa propre navigation, même au-dessus d’Avancer.
    const previewFirst = !onRead && !onSelect && !multiple && /^\/avancer(?:\/|$)/.test(PV.router.path);
    const results=h('div',{class:'bible-list'});
    const selected=new Map();
    const input=h('input',{type:'search',class:'input',value:initial,
      'aria-label':'Rechercher dans la Bible',placeholder:'Jean 3:16, berger, Matthieu…',enterkeyhint:'search'});
    const voice=h('button',{type:'button',class:'bible-round','aria-label':'Dicter la recherche',onclick:dictate},icon('mic'));
    const booksField=h('select',{class:'input','aria-label':'Limiter à un livre'},h('option',{value:''},'Tous les livres'));
    const testament=h('select',{class:'input','aria-label':'Limiter à un testament'},h('option',{value:''},'Toute la Bible'),
      h('option',{value:'AT'},'Ancien Testament'),h('option',{value:'NT'},'Nouveau Testament'));
    const mode=h('select',{class:'input','aria-label':'Type de recherche'},
      ...[['auto','Mots, expression ou idée'],['exact','Mot ou expression exacte'],['prefix','Début de phrase'],['theme','Thème']]
        .map(([key,label])=>h('option',{value:key},label)));
    const status=h('p',{role:'status',class:'bible-search-status'});
    const category=h('select',{class:'input','aria-label':'Catégorie'},
      h('option',{value:''},'Toutes les catégories'),
      [...new Set(PV.store.allPassages().map(passage=>passage.category).filter(Boolean))]
        .sort((a,b)=>a.localeCompare(b,'fr')).map(name=>h('option',{value:name},name)));
    const actionLabel=destination==='declared'?'Ajouter à renforcer':'Ajouter à mémoriser';
    const add=PV.bibleHub.action(actionLabel,saveSelection,'plus',true);
    add.disabled=true;
    let books, generation=0, timer, mic, parsed;
    const entry=PV.modal.open({title:'Rechercher dans la Bible',className:'bible-sheet bible-search-sheet',
      initialFocus:input,body:h('div',{class:'bible-form'},
        h('form',{class:'bible-field-with-action',onsubmit:event=>{event.preventDefault();chooseTop();}},input,voice),
        h('details',{open:browse},h('summary',null,'Filtres de recherche'),h('div',{class:'bible-form'},booksField,testament,mode,browse?category:null)),
        status,results),footer:multiple?add:null,
      onClose:()=>{generation++;clearTimeout(timer);mic?.abort();unsubscribe();}});
    const unsubscribe=PV.store.subscribe((_,reason)=>{
      if(reason==='bible-study'&&(onRead||previewFirst))update();
    });
    input.addEventListener('input',event=>{
      if (books && !event.isComposing && event.inputType==='insertText' && event.data===' ' && input.selectionStart===input.value.length) {
        const separator=L.referenceSeparator(input.value,books);
        if(separator) input.value=input.value.trimEnd()+separator;
      }
      update();
    });
    for (const field of [booksField,testament,mode,category]) field.addEventListener('change',update);
    L.books().then(list=>{
      if (!entry.element.isConnected) return;
      books=list; booksField.append(...list.map(item=>h('option',{value:item.id},item.name))); update();
    }).catch(error=>{status.textContent=error.message;});

    function dictate() {
      if (mic) { mic.stop(); return; }
      if (!PV.voice.available()) { status.textContent='La dictée de recherche est indisponible sur ce navigateur.';input.focus();return; }
      const stop=()=>{mic=null;voice.setAttribute('aria-pressed','false');};
      voice.setAttribute('aria-pressed','true');
      mic=PV.voice.listen({onTranscript:value=>{ input.value=value;update(); },
        onEnd:value=>{stop(); if (value) { input.value=value;update(); } },
        onError:()=>{mic?.abort();stop();status.textContent='Microphone indisponible. Tu peux écrire ta recherche.';}});
      if (mic.isDemo) { mic.abort();stop(); }
    }

    function chooseTop() {
      if (!books) return;
      if (parsed?.chapter && !parsed.error) { show(parsed); return; }
      if (parsed?.books?.length===1) { segment(parsed.books[0]); return; }
      if (parsed?.error && parsed.book) { segment(parsed.book,parsed); return; }
      const first=results.querySelector('button');
      if (first && results.children.length===1) first.click();
      else update();
    }

    function select(value) {
      if (onSelect) { PV.modal.close(entry);onSelect(value); }
      else if(multiple) {
        const key=value.key || (value.id ? S.gameKey(value) : S.refKey(value));
        if(!canAdd(S.stored(key),destination)){PV.ui.toast('Ce passage est déjà dans ta liste.');return;}
        if(selected.has(key))selected.delete(key);else selected.set(key,{...value,...S.address(value),key});
        for(const item of results.querySelectorAll('[data-passage-key]'))
          item.setAttribute('aria-pressed',String(selected.has(item.dataset.passageKey)));
        add.disabled=!selected.size;
        add.textContent=selected.size?'Ajouter '+selected.size+' passage(s)':actionLabel;
      }
      else if(previewFirst) PV.bibleHub.passageSheet(value);
      else { PV.modal.close(entry); (onRead || PV.bible.open)(value); }
    }

    function previewText(text, highlight) {
      if (!highlight) return text;
      const words = highlight.split(' ').filter(word=>word.length>=3);
      const parts = text.split(/([\p{L}\p{M}\p{N}]+)/u);
      return parts.map((part,index)=>index%2 && words.some(word=>S.compact(part)===word)
        ? h('mark',{class:'bible-result-match'},part) : part);
    }

    function result(value, highlight = '', summary) {
      const key=value.key || (value.id ? S.gameKey(value) : S.refKey(S.address(value)));
      const state=S.stored(key)?.status || S.overlaps(value).find(row=>row.start<=value.start&&row.end>=value.end)?.status;
      const text=summary||value.excerpt||value.text;
      const content=[h('strong',null,value.ref),text?h('span',null,previewText(text,highlight)):null,
        state?h('small',null,S.STATES[state]):null];
      if(!previewFirst && !multiple && !onSelect) return h('article',{class:'bible-result bible-reader-result'},content,
        h('div',{class:'bible-actions'},PV.bibleHub.action('Lire dans la Bible',()=>select(value),'book',true),
          PV.bibleHub.action('Voir la fiche',()=>PV.bibleHub.passageSheet(value),'list')));
      return h('button',{type:'button',class:'bible-result',onclick:()=>select(value),
        'data-passage-key':key,'aria-pressed':multiple?String(selected.has(key)):null},
        content);
    }

    async function saveSelection() {
      const values=[...selected.values()];
      const overlaps=values.filter(item=>S.overlaps(item).length||values.some(other=>other.key!==item.key&&
        other.book===item.book&&other.chapter===item.chapter&&other.start<=item.end&&other.end>=item.start));
      if(overlaps.length && !await PV.modal.confirm({title:'Passages qui se recoupent',
        text:overlaps.map(item=>item.ref).join(', ')+' · Suivre ces sélections séparément ?',confirmLabel:'Ajouter séparément'}))return;
      confirmAdded(entry,values,destination);
    }

    async function show(a) {
      try {
        const value=await L.passage({...a,book:a.book.id||a.book});
        if (entry.element.isConnected) select(value);
      } catch(error) { status.textContent=error.message; }
    }

    function bookButton(book) {
      return h('button',{type:'button',class:'bible-result',onclick:()=>segment(book)},
        h('strong',null,book.name),h('small',null,book.chapters+' chapitres'),icon('chevron'));
    }

    function update() {
      clearTimeout(timer);
      const id=++generation;
      if (!books) return;
      const q=input.value.trim();
      PV.util.clear(results);
      status.textContent='';
      const incomplete = /[:\-]$/.test(q) && L.parse(q.slice(0,-1),books)?.chapter;
      parsed=incomplete ? null : L.parse(q,books);
      if (category.value) {
        const plain=S.compact(q);
        const selectedBooks=Number(booksField.value);
        const matches=PV.store.allPassages().filter(item=>item.category===category.value &&
          (!selectedBooks||item.bookIndex===selectedBooks) && (!testament.value||item.testament===testament.value) &&
          (!plain||S.compact(item.ref+' '+item.text+' '+item.category).includes(plain)));
        status.textContent=matches.length+' passage(s) dans cette catégorie.';
        PV.ui.appendPages(results,matches,value=>result(value));return;
      }
      if (!q) { status.textContent='Saisis un livre, une référence, un mot ou une expression.';return; }
      if (incomplete) { status.textContent=q.endsWith(':')?'Saisis le numéro du verset.':'Saisis le dernier verset.';return; }
      if (parsed?.error) {
        status.textContent=parsed.error;
        results.append(PV.bibleHub.action('Corriger la référence',()=>segment(parsed.book,parsed),'edit'));return;
      }
      if (parsed?.chapter) {
        if(onRead) {
          const reference=parsed;
          L.passage({...reference,book:reference.book.id}).then(value=>{
            if(id!==generation)return;
            const sample=value.chapterOnly?value.text.slice(0,170)+(value.text.length>170?'…':''):value.text;
            results.append(result(value,'',sample));
          }).catch(error=>{if(id===generation)status.textContent=error.message;});
          return;
        }
        results.append(h('button',{type:'button',class:'bible-result',onclick:()=>show(parsed)},
          h('strong',null,parsed.book.name+' '+parsed.chapter+(parsed.chapterOnly?'':':'+parsed.start+(parsed.end!==parsed.start?'–'+parsed.end:''))),
          h('small',null,previewFirst?'Voir la fiche':parsed.chapterOnly?'Ouvrir le chapitre':'Consulter le passage'),icon('chevron')));return;
      }
      if (parsed?.books?.length) PV.ui.appendPages(results,parsed.books,bookButton);
      if (q.length<2 || parsed?.books?.length===1 && !booksField.value && !testament.value) return;
      timer=setTimeout(async()=>{
        status.textContent='Recherche dans la Bible…';
        try {
          const found=await L.search(q,{book:Number(booksField.value),testament:testament.value,mode:mode.value,active:()=>id===generation});
          if (id!==generation) return;
          status.textContent=found.total ? found.total+' résultat(s)'+(found.total>100?' · les 100 plus proches':'') : 'Aucun passage trouvé.';
          if (found.unavailable) status.textContent+=' Certains livres sont indisponibles hors ligne.';
          if(found.items.length)results.append(PV.ui.appendPages(h('div',{class:'bible-list'}),found.items,value=>result(value,S.compact(q.split(/\s+[—–-]\s+/)[0]))));
        } catch(error) { if(id===generation)status.textContent=error.message; }
      },190);
    }

    function segment(book, prev = {}) {
      let step='chapter';
      const value=h('input',{type:'text',inputmode:'numeric',enterkeyhint:'next',pattern:'[0-9]+',class:'input'});
      const label=h('label',null,h('span',null,'Chapitre'),value);
      const output=h('p',{role:'status'});
      const error=h('p',{role:'alert'});
      const next=PV.bibleHub.action('Suivant',submit,'arrowRight',true);
      const preview=PV.bibleHub.action('Ouvrir le livre',()=>openHere(),'book');
      const back=PV.bibleHub.action('Changer de livre',()=>PV.modal.close(dialog));
      let chapter=prev.chapter || 0,start=0;
      value.addEventListener('input',()=>{error.textContent='';});
      const dialog=PV.modal.open({title:book.name,className:'bible-sheet',initialFocus:value,body:h('div',{class:'bible-form'},
        h('form',{onsubmit:event=>{event.preventDefault();submit();}},label),output,error,
        h('div',{class:'bible-actions'},back,preview)),footer:next});
      if (prev.chapter) { step='start'; setStep(); }
      else output.textContent='Ce livre compte '+book.chapters+' chapitres.';
      if (prev.error) error.textContent=prev.error;

      function setStep() {
        label.firstElementChild.textContent={chapter:'Chapitre',start:'Premier verset',end:'Dernier verset (facultatif)'}[step];
        preview.textContent={chapter:'Ouvrir le livre',start:'Voir le chapitre',end:'Voir ce verset seulement'}[step];
        back.textContent={chapter:'Changer de livre',start:'Changer de chapitre',end:'Changer le premier verset'}[step];
        back.onclick=()=>{
          if(step==='chapter')PV.modal.close(dialog);
          else { step=step==='end'?'start':'chapter';setStep(); }
        };
        next.textContent=step==='end'?'Voir le passage':'Suivant';
        value.value='';value.enterKeyHint=step==='end'?'go':'next';value.focus();
        error.textContent='';
        output.textContent=step==='chapter'?'Ce livre compte '+book.chapters+' chapitres.':
          book.name+' '+chapter+' · '+PV.versification[book.id-1][chapter-1]+' versets';
      }
      function submit() {
        const raw=value.value.trim(), number=Number(raw);
        if (!raw && step==='end') { openHere();return; }
        if (!/^\d+$/.test(raw) || number<1) {error.textContent='Saisis un numéro valide.';return;}
        if(step==='chapter') {
          if(number>book.chapters){error.textContent=book.name+' compte '+book.chapters+' chapitres.';return;}
          chapter=number;step='start';setStep();return;
        }
        const total=PV.versification[book.id-1][chapter-1];
        if(number>total){error.textContent=book.name+' '+chapter+' se termine au verset '+total+'.';return;}
        if(step==='start'){start=number;step='end';setStep();return;}
        if(number<start){error.textContent='Le dernier verset doit suivre le premier.';return;}
        openHere(number);
      }
      function openHere(end) {
        const count=PV.versification[book.id-1][(chapter || 1)-1];
        PV.modal.close(dialog);
        show({ book,chapter:chapter||1,start:step==='end'?start:1,end:end||(step==='end'?start:count),chapterOnly:step!=='end' });
      }
    }
  }

  async function scanImage(file, notify) {
    if (!file.type.startsWith('image/') || file.size>15000000) throw Error('Choisis une image de moins de 15 Mo.');
    if ('TextDetector' in window) {
      const image=await createImageBitmap(file);
      try { const found=await new window.TextDetector().detect(image);
        if (found.length) return found.map(line=>line.rawValue).join('\n');
      } catch {} finally { image.close(); }
    }
    ocrScript ||= new Promise((resolve,reject)=>{
      const script=h('script',{src:new URL('tesseract.min.js',ocrAssets).href});
      script.onload=()=>resolve(window.Tesseract);
      script.onerror=()=>{ocrScript=null;script.remove();reject(Error('Le lecteur photo n’est pas accessible. Colle les références ici.'));};
      document.head.append(script);
    });
    const tesseract=await ocrScript;
    let worker, timeout, expired=false;
    const operation=async()=>{
      worker=await tesseract.createWorker('fra',1,{
        workerPath:new URL('worker.min.js',ocrAssets).href,workerBlobURL:false,
        corePath:new URL('tesseract-core-lstm.wasm.js',ocrAssets).href,langPath:ocrAssets.href.replace(/\/$/,''),
        logger:msg=>{ if(msg.status==='recognizing text')notify('Lecture de la photo · '+Math.round(msg.progress*100)+' %'); }
      });
      if(expired){await worker.terminate();return '';}
      const result=await worker.recognize(file);return result.data.text;
    };
    try {
      return await Promise.race([operation(),new Promise((_,reject)=>{
        timeout=setTimeout(()=>reject(Error('La lecture de la photo prend trop de temps. Réessaie ou colle les références.')),26000);
      })]);
    } finally {
      expired=true;clearTimeout(timeout);
      if(worker)await worker.terminate().catch(()=>{});
    }
  }

  function confirmAdded(entry,values,destination) {
    const rows=values.filter(item=>canAdd(S.stored(item.key),destination)).map(item=>S.add(item,destination)).filter(Boolean);
    PV.modal.close(entry);PV.bibleHub.refresh();
    if(!rows.length){PV.ui.toast('Les passages sont déjà dans ta liste.');return;}
    PV.ui.actionSheet(rows.length+' passage(s) ajouté(s)',[
      ['play','M’entraîner sur cette sélection',()=>PV.screens.trainingStart(rows.map(row=>row.passageId).filter(Boolean),PV.router.path)],
      ['target','Ajouter à un engagement',()=>PV.biblePrograms.attachPassages(rows)]
    ]);
  }

  function importRefs(photo=false,destination='memorize') {
    if(photo&&PV.passes?.allow(1)===false)return;
    const input=h('textarea',{class:'input',rows:5,maxlength:12000,'aria-label':'Références à importer',
      placeholder:'Jean 3:16\nPsaumes 23:1\nRomains 8:28'});
    const results=h('div',{class:'bible-list'});
    const status=h('p',{role:'status'});
    const image=h('input',{type:'file',accept:'image/*','aria-label':'Photo contenant des références',onchange:readImage});
    const inspect=PV.bibleHub.action('Vérifier les références',analyze,'search',true);
    const apply=PV.bibleHub.action('Ajouter les passages cochés',save,'plus',true);
    apply.disabled=true;
    let rows=[], revision=0;
    input.oninput=()=>{revision++;rows=[];apply.disabled=true;PV.util.clear(results);status.textContent='';};
    const entry=PV.modal.open({title:photo?'Importer une photo':'Importer des références',className:'bible-sheet',
      body:h('div',{class:'bible-form'},photo?h('label',null,'Photo à lire sur cet appareil',image):null,input,inspect,status,results),footer:apply,
      onClose:()=>{revision++;}});
    async function readImage() {
      if(!image.files[0])return;
      const id=++revision;
      image.disabled=true;status.textContent='Préparation de la lecture de la photo…';
      try {
        const text=await scanImage(image.files[0],label=>{if(id===revision)status.textContent=label;});
        if(id!==revision)return;
        input.value=text;await analyze();
      } catch(error){if(id===revision)status.textContent=error.message;}
      finally{image.disabled=false;}
    }
    async function analyze() {
      const id=++revision;
      PV.util.clear(results);rows=[];apply.disabled=true;status.textContent='Vérification…';
      try {
        const list=await L.books(), invalid=[], known=new Set();
        const entries=input.value.split(/\n|[;|]+|,(?=\s*[A-Za-z])/u).map(value=>value.trim().replace(/^[•*—-]\s*/,'')).filter(Boolean).slice(0,100);
        const candidates=await Promise.all(entries.map(async line=>{
          const parsed=L.parse(line,list);
          if (!parsed?.chapter || parsed.error) { invalid.push(line);return null; }
          try { return await L.passage({...parsed,book:parsed.book.id}); } catch { invalid.push(line);return null; }
        }));
        if(id!==revision || !entry.element.isConnected)return;
        const labels=[];
        for(const value of candidates.filter(Boolean)) {
          if(known.has(value.key))continue;
          known.add(value.key);
          const old=S.stored(value.key), overlap=S.overlaps(value).length;
          const already=!canAdd(old,destination);
          const check=h('input',{type:'checkbox',checked:!already&&!overlap,disabled:already,
            onchange:()=>{apply.disabled=!rows.some(row=>row.check.checked);}});
          rows.push({value,check});
          labels.push(h('label',{class:'bible-inline'},check,h('span',null,h('strong',null,value.ref),
            h('small',null,already?'Déjà dans ma liste':overlap?'Chevauche un passage existant':value.text.slice(0,120)))));
        }
        PV.ui.appendPages(results,labels,item=>item);
        status.textContent=rows.length+' référence(s) reconnue(s)'+(invalid.length?' · à corriger : '+invalid.slice(0,5).join(', '):'');
        apply.disabled=!rows.some(row=>row.check.checked);
      } catch(error){if(id===revision)status.textContent=error.message;}
    }
    function save(){
      confirmAdded(entry,rows.filter(row=>row.check.checked).map(row=>row.value),destination);
    }
  }

  PV.bibleSearch={open,importRefs};
})(window.PV);
