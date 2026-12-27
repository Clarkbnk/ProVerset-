// Une séquence tactile possède un seul responsable, même si le navigateur
// produit à la fois des événements Pointer, Touch et un clic de compatibilité.
export type VerseRange = { start: number; end?: number };
type Target = { verse: number; number: boolean };
type Press = Target & {
  source:'touch'|'pointer'; id:number; x:number; y:number;
  started:number; timer?:number; held:boolean;
};

export function listenToVerses(root:HTMLElement, count:number,
  current:()=>VerseRange|null, select:(range:VerseRange|null)=>void,
  open:(start:number,end:number)=>void) {
  const delay=480;
  let press:Press|null=null;
  let ignoreClick=false;

  function targetOf(target:EventTarget|null):Target|null {
    const el=target instanceof Element?target:target instanceof Node?target.parentElement:null;
    if(!el) return null;
    const number=el.closest<HTMLElement>('[data-verse-number]');
    const block=el.closest<HTMLElement>('[data-bible-range="selected"]');
    const verse=Number(number?.dataset.verseNumber || block?.dataset.bookBlock?.split('-').at(-1));
    return Number.isInteger(verse) && verse>0 && verse<=count ? {verse,number:!!number}:null;
  }
  function mark(verse:number) {
    const range=current();
    if(!range || range.end) select({start:verse});
    else select({start:Math.min(range.start,verse),end:Math.max(range.start,verse)});
  }
  function activate(target:Target) {
    const range=current();
    if(range?.end && target.verse>=range.start && target.verse<=range.end) open(range.start,range.end);
    else if(target.number) {
      select(null);
      open(target.verse,target.verse);
    }
  }
  function cancel() {
    if(press) {
      clearTimeout(press.timer);
      press=null;
      ignoreClick=true;
    }
  }
  function hold(p:Press) {
    if(p!==press || p.held || !p.number) return;
    p.held=true;
    ignoreClick=true;
    mark(p.verse);
  }
  function begin(source:Press['source'],id:number,x:number,y:number,target:EventTarget|null) {
    cancel();
    ignoreClick=false;
    const verse=targetOf(target);
    if(!verse)return;
    const p:Press={...verse,source,id,x,y,started:performance.now(),held:false};
    press=p;
    if(p.number) p.timer=window.setTimeout(()=>hold(p),delay);
  }
  function move(x:number,y:number) {
    if(press && Math.hypot(x-press.x,y-press.y)>12) cancel();
  }
  function finish(event:Event,x:number,y:number) {
    move(x,y);
    const p=press;
    if(!p)return;
    clearTimeout(p.timer);
    // Certains navigateurs retardent les temporisateurs pendant le contact.
    if(performance.now()-p.started>=delay) hold(p);
    press=null;
    if(!p.held && p.source==='pointer')return; // Le clic de la souris suivra.
    if(event.cancelable)event.preventDefault();
    ignoreClick=true;
    if(!p.held)activate(p);
  }
  const startTouch=(e:TouchEvent)=>{
    if(e.touches.length!==1){cancel();return;}
    const t=e.touches[0];
    begin('touch',t.identifier,t.clientX,t.clientY,e.target);
  };
  const moveTouch=(e:TouchEvent)=>{
    if(press?.source!=='touch')return;
    if(e.touches.length!==1 || e.touches[0].identifier!==press.id){cancel();return;}
    move(e.touches[0].clientX,e.touches[0].clientY);
  };
  const endTouch=(e:TouchEvent)=>{
    if(press?.source!=='touch')return;
    const t=Array.from(e.changedTouches).find(t=>t.identifier===press?.id);
    if(t)finish(e,t.clientX,t.clientY);
    else cancel();
  };
  const down=(e:PointerEvent)=>{
    if(!e.isPrimary || e.button!==0){cancel();return;}
    if(e.pointerType==='touch' && press?.source==='touch')return;
    begin('pointer',e.pointerId,e.clientX,e.clientY,e.target);
  };
  const moving=(e:PointerEvent)=>{
    if(press?.source==='pointer' && e.pointerId===press.id)move(e.clientX,e.clientY);
  };
  const up=(e:PointerEvent)=>{
    if(press?.source==='pointer' && e.pointerId===press.id)finish(e,e.clientX,e.clientY);
  };
  const cancelPointer=(e:PointerEvent)=>{
    if(press?.source==='pointer' && e.pointerId===press.id)cancel();
  };
  const click=(e:MouseEvent)=>{
    const target=targetOf(e.target);
    if(!target)return;
    e.preventDefault();
    if(ignoreClick && e.detail!==0)return;
    activate(target);
  };
  const keydown=(e:KeyboardEvent)=>{
    if(e.key==='Escape' && current()){cancel();select(null);return;}
    const target=targetOf(e.target);
    if(!target?.number || !['Enter',' '].includes(e.key) || e.repeat)return;
    e.preventDefault();
    if(e.shiftKey)mark(target.verse);
    else activate(target);
  };
  const menu=(e:MouseEvent)=>{if(targetOf(e.target))e.preventDefault();};
  const listeners=new AbortController();
  const options={capture:true,signal:listeners.signal};
  root.addEventListener('touchstart',startTouch,{...options,passive:true});
  root.addEventListener('touchmove',moveTouch,{...options,passive:true});
  root.addEventListener('touchend',endTouch,{...options,passive:false});
  root.addEventListener('touchcancel',cancel,options);
  root.addEventListener('pointerdown',down,options);
  root.addEventListener('pointermove',moving,options);
  root.addEventListener('pointerup',up,options);
  root.addEventListener('pointercancel',cancelPointer,options);
  root.addEventListener('click',click,options);
  root.addEventListener('keydown',keydown,options);
  root.addEventListener('contextmenu',menu,options);
  window.addEventListener('blur',cancel,options);
  return ()=>{listeners.abort();cancel();};
}
