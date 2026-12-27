import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import BookReader from '@jyo/app/book-reader';
import type { BookDocument } from '@jyo/lib/book-model';
import '@jyo/app/design.css';
import '@jyo/app/pdf-reader.css';
import '@jyo/app/jyo.css';
import '@jyo/app/book-reader.css';
import '@jyo/app/editorial.css';
import '@jyo/app/private-books.css';
import '@jyo/app/gifts.css';
import './panel.css';

type Book = { id: number; name: string; chapters: number };
type Address = { book: number; chapter: number; verse?: number; end?: number; edge?: string };
type VerseRange = { start: number; end?: number };
type Segment = { block_id: string };
const query = new URLSearchParams(location.search);
const profile = query.get('profile');
const storagePrefix = 'pv.bible.' + (profile && /^[a-f\d-]{36}$/i.test(profile) ? profile + '.' : '');
const locationKey = storagePrefix + 'location';
const cache = new Map<number, Promise<string[][]>>();
const read = (key: string, fallback: any) => {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
};
const save = (key: string, value: any) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const send = (method: string, data: object = {}) => { if (parent !== window) parent.postMessage({ bible: method, ...data }, location.origin); };
async function json(path: string) {
  const response = await fetch('bible/' + path);
  if (!response.ok) throw Error('Lecture indisponible');
  return response.json();
}
function chapters(book: number) {
  if (!cache.has(book)) cache.set(book, json(book + '.json').catch(error => { cache.delete(book); throw error; }));
  return cache.get(book)!;
}

function App() {
  const [books, setBooks] = useState<Book[]>([]);
  const [address, navigate] = useState<Address>(() => query.has('b')
    ? { book: Number(query.get('b')), chapter: Number(query.get('c')) || 1, verse: Number(query.get('v')) || 1, end: Number(query.get('e')) || undefined }
    : read(locationKey, { book: 1, chapter: 1 }));
  const [catalogue, showCatalogue] = useState(query.get('open') === 'catalogue');
  const [error, setError] = useState(false);
  const [attempt, reload] = useState(0);
  const [locationRevision, setLocationRevision] = useState(0);
  const [loaded, setLoaded] = useState<{ book: number; chapters: string[][] }>();
  const book = books.find(item => item.id === address.book);
  const chapter = Math.max(1, Math.min(book?.chapters || 1, address.chapter));
  const verses = loaded?.book === book?.id ? loaded?.chapters[chapter - 1] : undefined;
  const id = `${address.book}.${chapter}`;
  const doc = useMemo<BookDocument>(() => ({ version: 1, origin: 'TEXT', pages: [{ number: 1, width: 600, height: 840,
    blocks: (verses || []).map((text, index) => ({ id: `v-${id}-${index + 1}`, type: 'text', align: 'left',
      runs: [{ text: `${index + 1} `, bold: true, size: 13, family: 'serif' }, { text, family: 'serif', size: 20 }] })) }] }), [id, verses]);
  useEffect(() => { let active = true; json('index.json').then(data => { if (active) setBooks(data); }, () => { if (active) setError(true); }); return () => { active = false; }; }, [attempt]);
  useEffect(() => {
    if (!book) return;
    let active = true;
    setError(false);
    chapters(book.id).then(chapters => { if (active) setLoaded({ book: book.id, chapters }); }, () => { if (active) setError(true); });
    return () => { active = false; };
  }, [book, attempt]);
  const close = () => parent !== window ? send('close') : location.assign('/#/avancer');
  const go = (next: Address) => { navigate(next); showCatalogue(false); };
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin!==location.origin || event.source!==parent) return;
      if (event.data?.bible==='catalogue') { showCatalogue(true); return; }
      if (event.data?.bible==='read') { showCatalogue(false); return; }
      if (event.data?.bible!=='navigate') return;
      const { book,chapter,verse,end } = event.data;
      if (![book,chapter,verse].every(Number.isInteger)) return;
      go({book,chapter,verse,end});
      setLocationRevision(value=>value+1);
    };
    window.addEventListener('message',receive);
    send('ready');
    return ()=>window.removeEventListener('message',receive);
  },[]);
  if (error) return <div className="bible-catalogue"><p>La Bible n’a pas pu être chargée.</p><button onClick={() => { setError(false); reload(attempt + 1); }}>Réessayer</button><button onClick={close}>Retour</button></div>;
  if (catalogue) return <div className="bible-catalogue"><header><button onClick={close}>Retour</button><img src="../branding/logo.webp" alt="Pro Versets+" /></header>
    <div className="bible-catalogue-hero"><h1>Bible Louis Segond 1910</h1><img src="../img/relief/studio-book.webp" alt="" /></div>
    {parent!==window&&<button className="bible-catalogue-search" onClick={()=>send('search')}><span aria-hidden="true"/> Rechercher un passage, un mot, un thème…</button>}
    <button onClick={() => showCatalogue(false)}>Reprendre la lecture</button>
    <label>Livre<select value={address.book} onChange={event => navigate({ book: Number(event.target.value), chapter: 1 })}>
      {books.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
    <label>Chapitre<select value={chapter} onChange={event => navigate({ book: address.book, chapter: Number(event.target.value) })}>
      {Array.from({ length: book?.chapters || 0 }, (_, index) => <option key={index}>{index + 1}</option>)}</select></label>
    <button className="bible-read" disabled={!book} onClick={() => go({ book: book!.id, chapter, verse: 1 })}>Lire {book?.name} {chapter}</button></div>;
  if (!book || !verses) return <div className="bible-catalogue"><p role="status">Ouverture de la Bible…</p><button onClick={close}>Retour</button></div>;
  const neighbours = (delta: number) => {
    const item = books.find(item => item.id === book.id + delta);
    if (chapter + delta >= 1 && chapter + delta <= book.chapters) return `${book.id}.${chapter + delta}`;
    return item ? `${item.id}.${delta > 0 ? 1 : item.chapters}` : '';
  };
  function selectPassage(text: string, segments: Segment[]) {
    const numbers = segments.map(segment => Number(segment.block_id.split('-').at(-1))).filter(Number.isFinite);
    if (!numbers.length) return;
    const start = Math.min(...numbers), end = Math.max(...numbers);
    send('select', { book:book!.id, chapter, start, end, text });
  }
  return <BibleChapter key={id+':'+locationRevision} id={id} title={book.name + ' ' + chapter} doc={doc} address={address} count={verses.length}
    chapters={Array.from({ length: book.chapters }, (_, index) => ({ id: `${book.id}.${index + 1}`, title: 'Chapitre ' + (index + 1), accessible: true }))}
    previous={neighbours(-1)} next={neighbours(1)} onClose={close} onCatalogue={() => showCatalogue(true)} onNavigate={(key, edge) => {
      const [book, chapter] = key.split('.').map(Number); go({ book, chapter, edge });
    }} onShare={selectPassage}/>;
}

function BibleChapter({ id, title, doc, address, count, chapters, previous, next, onClose, onCatalogue, onNavigate, onShare }: any) {
  const key = storagePrefix + id;
  const [annotations, setAnnotations] = useState(() => read(key + '.notes', []));
  const [marks, setMarks] = useState<Record<number,string>>({});
  const [completed, setCompleted] = useState(false);
  const [range, setRange] = useState<VerseRange | null>(null);
  const suppressVerseClick = useRef(false);
  useEffect(() => {
    let locallyChanged = false;
    const receive = (event: MessageEvent) => {
      if (event.source !== parent || event.origin !== location.origin || event.data?.id !== id) return;
      if (event.data.bible === 'cloud' && Array.isArray(event.data.notes) && !locallyChanged) {
        setAnnotations(event.data.notes); save(key + '.notes', event.data.notes);
      }
      if (event.data.bible === 'marks') {
        setMarks(event.data.marks || {});
        setCompleted(!!event.data.completed);
      }
    };
    const update = () => { locallyChanged = true; };
    window.addEventListener('message', receive);
    window.addEventListener('pv-bible-edited', update);
    send('chapter', { id });
    return () => { window.removeEventListener('message', receive); window.removeEventListener('pv-bible-edited', update); };
  }, [id, key]);
  useEffect(() => {
    const root=document.getElementById('root');
    if (!root) return;
    const decorate=()=>{
      for(const block of root.querySelectorAll<HTMLElement>('[data-book-block]')) {
        const verse=Number(block.dataset.bookBlock?.split('-').at(-1));
        const status=marks[verse];
        if(status) block.dataset.bibleState=status; else delete block.dataset.bibleState;
        const marked=address.end && address.verse && verse>=address.verse && verse<=address.end;
        if(marked) block.dataset.bibleShared='true'; else delete block.dataset.bibleShared;
        if(range?.end && verse>=range.start && verse<=range.end) block.dataset.bibleRange='selected';
        else if(range?.start===verse) block.dataset.bibleRange='anchor';
        else delete block.dataset.bibleRange;
        const number=block.firstElementChild as HTMLElement | null;
        if(!number || Number(block.dataset.offset || 0)>0 || number.textContent?.trim()!==String(verse))continue;
        const statusLabel: Record<string,string> = {pending:'À mémoriser',weak:'À renforcer',acquired:'Acquis',mastered:'Maîtrisé'};
        number.classList.add('bible-verse-number');
        number.dataset.verseNumber=String(verse);
        number.tabIndex=0;
        number.setAttribute('role','button');
        const label='Voir la fiche du verset '+verse+(statusLabel[status]?' · '+statusLabel[status]:'');
        number.title=label;
        number.setAttribute('aria-label',label);
        number.setAttribute('aria-pressed',String(range?.start===verse && !range.end));
      }
    };
    const observer=new MutationObserver(decorate);
    observer.observe(root,{childList:true,subtree:true});
    decorate();
    return ()=>observer.disconnect();
  },[id,marks,address.end,address.verse,range]);
  useEffect(()=>{
    const root=document.getElementById('root');
    if(!root)return;
    let press: {id:number;verse:number;x:number;y:number;at:number} | null=null;
    const numberAt=(target:EventTarget|null)=>{
      const verse=Number(target instanceof Element && target.closest<HTMLElement>('[data-verse-number]')?.dataset.verseNumber);
      return Number.isInteger(verse) && verse>=1 && verse<=count ? verse : 0;
    };
    const openVerses=(start:number,end=start)=>send('select',{book:address.book,chapter:address.chapter,start,end});
    const holdVerse=(verse:number)=>{
      if (!range || range.end) { setRange({ start:verse }); return; }
      const start=Math.min(range.start,verse), end=Math.max(range.start,verse);
      setRange({start,end});
      openVerses(start,end);
    };
    const down=(event:PointerEvent)=>{
      const verse=numberAt(event.target);
      if (!event.isPrimary) { press=null; return; }
      suppressVerseClick.current=false;
      press=verse && event.button===0 ? {id:event.pointerId,verse,x:event.clientX,y:event.clientY,at:event.timeStamp} : null;
    };
    const move=(event:PointerEvent)=>{
      if (press?.id!==event.pointerId || Math.hypot(event.clientX-press.x,event.clientY-press.y)<12) return;
      press=null;
      suppressVerseClick.current=true;
    };
    const cancel=()=>{ press=null; };
    const up=(event:PointerEvent)=>{
      const held=press;
      press=null;
      if (!held || event.pointerId!==held.id || held.verse!==numberAt(event.target) || event.timeStamp-held.at<500) return;
      suppressVerseClick.current=true;
      event.preventDefault();
      holdVerse(held.verse);
    };
    const click=(event:MouseEvent)=>{
      const verse=numberAt(event.target);
      if(!verse)return;
      event.preventDefault();
      if (suppressVerseClick.current) { suppressVerseClick.current=false; return; }
      if(window.getSelection()?.toString())return;
      setRange(null);
      openVerses(verse);
    };
    const keydown=(event:KeyboardEvent)=>{
      if (event.key==='Escape' && range && !range.end) { setRange(null);return; }
      const verse=numberAt(event.target);
      if(!verse || !['Enter',' '].includes(event.key) || event.repeat)return;
      event.preventDefault();
      if(event.shiftKey)holdVerse(verse);
      else { setRange(null);openVerses(verse); }
    };
    const menu=(event:MouseEvent)=>{ if(numberAt(event.target))event.preventDefault(); };
    root.addEventListener('pointerdown',down,true);
    root.addEventListener('pointermove',move,true);
    root.addEventListener('pointercancel',cancel,true);
    root.addEventListener('pointerup',up,true);
    root.addEventListener('click',click,true);
    root.addEventListener('keydown',keydown,true);
    root.addEventListener('contextmenu',menu,true);
    return ()=>{
      root.removeEventListener('pointerdown',down,true);
      root.removeEventListener('pointermove',move,true);
      root.removeEventListener('pointercancel',cancel,true);
      root.removeEventListener('pointerup',up,true);
      root.removeEventListener('click',click,true);
      root.removeEventListener('keydown',keydown,true);
      root.removeEventListener('contextmenu',menu,true);
    };
  },[address.book,address.chapter,count,range]);
  const initial = useState(() => address.verse || address.edge ? { block_id: `v-${id}-${Math.min(count, address.verse || (address.edge === 'end' ? count : 1))}`, offset: 0, exact: true } : read(key + '.position', {}))[0];
  const progress = (value: any) => {
    save(key + '.position', value);
    save(locationKey, { book: address.book, chapter: address.chapter });
  };
  const complete = () => {
    setCompleted(true);
    send('complete', { id, book:address.book, chapter:address.chapter });
  };
  const neighbour = (id: string) => id ? { id, accessible: true } : undefined;
  return <><BookReader doc={doc} title={title} workTitle="Bible Louis Segond 1910 · ProVersets+" closeUrl="/#/avancer"
    imageUrl={() => ''} chapterId={id} initial={initial} chapters={chapters} previous={neighbour(previous)} next={neighbour(next)}
    annotations={annotations} onAnnotations={rows => {
      window.dispatchEvent(new Event('pv-bible-edited'));
      setAnnotations(rows); save(key + '.notes', rows); send('annotations', { id, rows });
    }}
    onProgress={progress} onMark={progress} onFinish={() => { complete(); if(next) onNavigate(next, 'start'); }}
    onNavigate={onNavigate} onClose={onClose} onShare={onShare} actions={<>
      <button onClick={onCatalogue}>Livres de la Bible</button>
      <button onClick={()=>send('select',{book:address.book,chapter:address.chapter,start:1,end:count})}>Actions sur le chapitre</button>
      <button onClick={complete} disabled={completed}>{completed?'Chapitre terminé':'Marquer le chapitre comme terminé'}</button>
    </>}/>{range && !range.end && <div className="bible-verse-range">
      <span role="status">Départ au verset {range.start}. Maintiens un autre numéro.</span>
      <button type="button" onClick={()=>setRange(null)}>Annuler</button>
    </div>}</>;
}

createRoot(document.getElementById('root')!).render(<App/>);
