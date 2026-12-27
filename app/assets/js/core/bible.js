/* Le lecteur JYO s’ouvre au-dessus de la vue courante. */
(function (PV) {
  'use strict';
  const { h } = PV.util;
  let active;

  function destination(value) {
    if (value.catalogue) return { method:'catalogue' };
    if (!(value.bookIndex || value.book)) return { method:'read' };
    const target = PV.study.address(value);
    if (!target) return null;
    const passage = !value.chapterOnly && (value.start || value.verse || value.end);
    return { method:'navigate', book:target.book, chapter:target.chapter, verse:target.start,
      end:passage ? target.end : undefined };
  }

  function open(address = {}) {
    if (active?.dialog.open) {
      active.navigate(address);
      return;
    }
    const target = destination(address);
    if (!target) { PV.ui.toast('Cette référence biblique est indisponible.'); return; }
    if(PV.passes?.take('bible')===false)return;
    const params = new URLSearchParams();
    params.set('v-build','2.45.2');
    if (target.method === 'catalogue') params.set('open','catalogue');
    if (target.method === 'navigate') {
      params.set('b',target.book);
      params.set('c',target.chapter);
      params.set('v',target.verse);
      if (target.end !== undefined) params.set('e',target.end);
    }
    if (PV.online.account) params.set('profile', PV.online.account.id);
    const frame = h('iframe', { title: 'Lecteur de la Bible Louis Segond 1910', src: 'assets/reader/index.html?' + params });
    const preview=address.preview ? h('div',{class:'bible-reader-preview'},
      h('img',{src:'assets/branding/logo.webp',alt:'Pro Versets+'}),
      h('div',{class:'bible-shared-preview'},h('strong',null,address.preview.title),
        h('blockquote',null,address.preview.text),h('span',{role:'status'},'Ouverture de la Bible…')),
      h('button',{type:'button',class:'btn btn-ghost',onclick:()=>closeReader()},'Retour')) : null;
    const sheets=h('div',{class:'bible-sheet-layer'});
    const dialog = h('dialog', { class: 'pv-bible-dialog', 'aria-label': 'Lire dans la Bible' }, frame,preview,sheets);
    dialog.addEventListener('close',()=>PV.passes?.touchBible(),{once:true});
    let recentChapter = '';
    let closing = false;
    let ready = false;
    let pending;
    function send(bible,data={}) {
      if(dialog.open) frame.contentWindow.postMessage({bible,...data},location.origin);
    }
    function clearSheets() {
      for(const entry of PV.modal.stack.slice().reverse()) if(sheets.contains(entry.element)) PV.modal.close(entry,true);
    }
    function navigate(value) {
      const next=destination(value);
      if (!next) { PV.ui.toast('Cette référence biblique est indisponible.'); return; }
      clearSheets();
      if (ready) send(next.method,next);
      else pending=next;
      frame.focus({preventScroll:true});
    }
    active={dialog,navigate};
    function showMarks(id, book, chapter) {
      send('marks',{id,marks:PV.study.marks(book,chapter),completed:PV.study.cover(book,PV.study.data().cycle).has(chapter)});
    }
    function closeReader() {
      if (closing || !dialog.open) return;
      closing = true;
      clearSheets();
      if (!PV.experience.animated()) { dialog.close(); return; }
      const motion = dialog.animate([{opacity:1, translate:'0 0'}, {opacity:0, translate:'0 12px'}], {duration:150, fill:'forwards'});
      motion.finished.finally(() => dialog.close()).catch(() => {});
    }
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      const entry=PV.modal.stack.at(-1);
      if(entry && sheets.contains(entry.element)) PV.modal.close(entry);
      else closeReader();
    });
    const message = async event => {
      if (event.origin !== location.origin || event.source !== frame.contentWindow || !event.data?.bible) return;
      const data = event.data;
      if (data.bible === 'ready') {
        ready=true;
        if (pending) send(pending.method,pending);
        pending=null;
        return;
      }
      if (data.bible === 'close') closeReader();
      if (data.bible === 'search' && !closing && !frame.inert) {
        PV.bibleSearch.open({onRead:navigate});
        return;
      }
      if (data.bible === 'select' || data.bible === 'complete') {
        const value = PV.study.address(data);
        if (!value || value.book + '.' + value.chapter !== recentChapter) return;
        if (data.bible === 'complete') {
          if (PV.study.completeReading(value.book,value.chapter)) {
            PV.study.save();
            PV.online.activity({ id:'bible-completed:' + PV.study.data().cycle + ':' + recentChapter,
              kind:'reading',reference:recentChapter });
          }
          showMarks(recentChapter,value.book,value.chapter);
        } else {
          try {
            const passage = await PV.library.passage(value);
            if (!dialog.open || closing || frame.inert || recentChapter!==value.book+'.'+value.chapter) return;
            PV.bibleHub.passageSheet(passage);
          } catch (error) { PV.ui.toast(error.message); }
        }
        return;
      }
      if (data.bible === 'share') {
        dialog.close();
        PV.social.prepareQuote(data);
      }
      if (data.bible === 'review') {
        const verse = PV.store.allPassages().find(item => Number(item.bookIndex) === Number(data.book) &&
          Number(item.chapter) === Number(data.chapter) && (item.text.includes(data.text) || data.text.includes(item.excerpt)));
        if (verse) {
          PV.store.markToReview(verse.id);
          dialog.close();
          PV.ui.toast(verse.ref + ' ajouté à réviser.');
        } else {
          const saved = JSON.parse(localStorage.getItem('pv.bible.reviews') || '[]');
          const item = { book: data.book, chapter: data.chapter, verse: data.verse, text: data.text.slice(0, 500) };
          if (!saved.some(value => value.book === item.book && value.chapter === item.chapter && value.text === item.text)) {
            localStorage.setItem('pv.bible.reviews', JSON.stringify([...saved, item].slice(-200)));
          }
          dialog.close();
          PV.ui.toast('Passage ajouté à vos révisions bibliques.');
        }
      }
      if (data.bible === 'chapter') {
        const [bookNo,chapterNo] = String(data.id).split('.').map(Number);
        if (!PV.study.address({book:bookNo,chapter:chapterNo})) return;
        const changed=recentChapter!==data.id;
        recentChapter = data.id;
        preview?.remove();
        showMarks(data.id,bookNo,chapterNo);
        if (changed && PV.online.premium()) {
          try {
            const { notes } = await PV.online.api('reader_get', { chapter: data.id });
            if (dialog.open && notes !== null) frame.contentWindow.postMessage({ bible: 'cloud', id: data.id, notes }, location.origin);
          } catch {}
        }
      }
      if (data.bible === 'annotations' && Array.isArray(data.rows) && recentChapter === data.id) {
        const [bookNo,chapterNo] = recentChapter.split('.').map(Number);
        const nativeFavorites = data.rows.filter(item=>item.kind==='favorite' &&
          String(item.block_id).startsWith('v-' + recentChapter + '-'));
        try {
          const favorites = await Promise.all(nativeFavorites.map(item=>{
            const start=Number(item.block_id.split('-').at(-1));
            return PV.library.passage({book:bookNo,chapter:chapterNo,start}).catch(()=>null);
          }));
          for(const item of favorites.filter(Boolean)) if(!PV.study.stored(item.key)?.uses.favorite) PV.study.add(item,'favorite');
        } catch {}
        if (PV.online.premium()) {
          try { await PV.online.api('reader_save', { chapter: data.id, notes: data.rows }); }
          catch { PV.ui.toast('Modifications enregistrées sur cet appareil. Synchronisation indisponible.'); }
        }
      }
    };
    const unsubscribe=PV.store.subscribe((_,reason)=>{
      if(reason!=='bible-study'||!recentChapter)return;
      const [book,chapter]=recentChapter.split('.').map(Number);
      showMarks(recentChapter,book,chapter);
    });
    window.addEventListener('message', message);
    dialog.addEventListener('close', () => {
      clearSheets();
      unsubscribe();
      if(active?.dialog===dialog) active=null;
      window.removeEventListener('message', message);
      dialog.remove();
      address.onClose?.();
      PV.bibleHub.refresh();
    }, { once: true });
    PV.voice.stopSpeaking();
    document.body.append(dialog);
    dialog.showModal();
    if (PV.experience.animated()) dialog.animate([{opacity:0, translate:'0 12px'}, {opacity:1, translate:'0 0'}], {duration:190});
  }

  PV.bible = { open, close:()=>{if(active?.dialog.open) active.dialog.close();} };
})(window.PV);
