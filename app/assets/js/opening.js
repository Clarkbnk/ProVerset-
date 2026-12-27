/* Pro Versets+ • trois ouvertures, une même illustration en 720 × 1280. */
(function(){
  'use strict';
  const pi=Math.PI,sin=Math.sin,cos=Math.cos;
  const unit=n=>Math.max(0,Math.min(1,n));
  function ease(t,a,b){const v=unit((t-a)/(b-a));return v*v*(3-2*v)}
  const pulse=(t,a,b)=>sin(pi*unit((t-a)/(b-a)));
  function make(canvas,art,mode){
    const c=canvas.getContext('2d',{alpha:false});
    const h=720*canvas.height/canvas.width,mid=(h-1280)*.46;
    const track=h*.834-mid;
    const sheet=document.createElement('canvas');
    sheet.width=720;sheet.height=1280;
    const b=sheet.getContext('2d');
    b.drawImage(art,0,0,720,1280);
    // La piste est dessinée à chaque image. Interpoler le fond sous la piste du JPEG.
    const sky=b.getImageData(0,1000,720,128);
    for(let y=1;y<127;y++)for(let x=105;x<610;x++){
      const j=x*4,idx=j+y*2880;
      const w=ease(x,105,163)*ease(x,610,552)*ease(y,0,26)*ease(y,127,102);
      for(let k=0;k<3;k++)sky.data[idx+k]+=w*((sky.data[j+k]*(127-y)+sky.data[127*2880+j+k]*y)/127-sky.data[idx+k]);
    }
    b.putImageData(sky,0,1000);
    // Les courbes d’angle restent au bord de l’écran, le livre conserve ses proportions.
    function artFrame(){
      c.drawImage(sheet,0,0,720,365,0,-mid,720,365+mid);
      c.drawImage(sheet,0,365,720,480,0,365,720,480);
      c.drawImage(sheet,0,845,720,435,0,845,720,435+h-1280-mid);
    }
    const book=new Path2D('M165 645L224 497L242 492L251 474Q300 453 355 487Q355 464 379 467L410 467Q425 467 425 480Q446 464 479 470L491 488L505 520L503 512L552 644Q431 613 365 654L349 654Q276 613 165 645Z');
    const ribbon=new Path2D('M358 635 C363 603 400 590 452 573 C540 545 559 511 501 497');
    const plus=new Path2D('M499 412L525 412L523 441L551 442L549 465L521 465L518 491L494 490L496 463L467 462L469 440L497 440Z');
    const underline=new Path2D('M145 755Q346 700 575 755Q373 726 145 755');
    const word=new Path2D('M98 729L115 651L288 651L289 663L567 663L567 719L280 719L270 729Z');
    function glow(x,y,r,color,p=1,aspect=1){
      if(p<=.003)return;
      c.save();c.translate(x,y);c.scale(1,aspect);c.globalCompositeOperation='lighter';c.globalAlpha*=unit(p);
      const g=c.createRadialGradient(0,0,0,0,0,r);
      g.addColorStop(0,color);g.addColorStop(.24,color+'85');g.addColorStop(.6,color+'26');g.addColorStop(1,color+'00');
      c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
    }
    function star(x,y,r,p,warm=true){
      if(p<.01)return;
      c.save();c.translate(x,y);c.scale(r*p,r*p);c.globalAlpha*=p;
      glow(0,0,2.2,warm?'#ffae24':'#249fff',.74);
      c.beginPath();c.moveTo(-1.36,0);
      for(const [a,b] of [[0,-1],[1.36,0],[0,1],[-1.36,0]])c.quadraticCurveTo(0,0,a,b);
      c.fillStyle=warm?'#fffaca':'#e5ffff';c.fill();c.restore();
    }
    function rays(x,y,t,p,warm){
      if(p<=.002)return;
      c.save();c.translate(x,y);c.rotate(t*.28);c.globalCompositeOperation='lighter';c.globalAlpha*=p;
      for(let i=0;i<36;i++){
        const l=145+172*(.5+.5*sin(i*32.42)),w=3+19*(.5+.5*cos(111*i));
        c.rotate(2*pi/36);
        const g=c.createLinearGradient(0,16,0,l);
        g.addColorStop(0,warm?'#ffcb68a0':'#59cfffba');
        g.addColorStop(1,warm?'#ffcb6800':'#238cff00');c.fillStyle=g;
        c.beginPath();c.moveTo(0,0);c.lineTo(-w,l);c.lineTo(w,l);c.closePath();c.fill();
      }
      c.restore();
    }
    function veil(alpha){
      if(alpha<=0)return;
      c.save();c.globalAlpha=alpha;
      const g=c.createRadialGradient(355,596,0,355,596,510);
      g.addColorStop(0,'#05367b');g.addColorStop(.63,'#04245b');g.addColorStop(1,'#04245b00');
      c.fillStyle=g;c.fillRect(0,75,720,1040);c.restore();
    }
    function reveal(path,opacity,x=0,y=0,scale=1){
      if(opacity<=0)return;
      c.save();c.globalAlpha=unit(opacity);c.translate(360+x,590+y);c.scale(scale,scale);c.translate(-360,-590);
      c.clip(path);c.drawImage(sheet,0,0);c.restore();
    }
    function sweep(x,p){
      if(p<=.01)return;
      c.save();const shine=new Path2D(book);shine.addPath(word);shine.addPath(plus);c.clip(shine);
      c.globalCompositeOperation='screen';c.globalAlpha=p;
      const g=c.createLinearGradient(x-56,560,x+56,589);
      g.addColorStop(0,'#eeffff00');g.addColorStop(.5,'#dcffffb8');g.addColorStop(1,'#eeffff00');
      c.fillStyle=g;c.fillRect(60,400,580,350);c.restore();
    }
    function dust(t,q,warm){
      if(q<=.01)return;
      c.save();c.globalAlpha=q;
      for(let i=1;i<=35;i++){
        const a=2.4*i,r=165+121*(sin(31*i+1)+1)/2;
        const x=360+r*cos(a)+10*sin(2*pi*t+i),y=623+.83*r*sin(a)-114*t*(1+(i%3)*.3);
        const p=(.5+.5*sin(i*33+t*12))*.84;
        if(i%7===0)star(x,y,9,p,warm);
        else{glow(x,y,5,warm?'#ffbf44':'#51ceff',p);c.fillStyle=warm?'#ffe4a2':'#defbff';c.beginPath();c.arc(x,y,p*1.85,0,pi*2);c.fill()}
      }
      c.restore();
    }
    function beam(path,f,q,color,total){
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha=q;c.lineCap='round';
      c.setLineDash([Math.max(.1,total*f),2000]);c.lineWidth=3.5;c.shadowColor=color;c.shadowBlur=13;
      c.strokeStyle=color;c.stroke(path);c.lineWidth=1.6;c.strokeStyle='white';c.stroke(path);c.restore();
    }
    // Feuille courbe. Chaque bande suit la rotation du dos vers le bord libre.
    function page(u,scale){
      if(u<=0||u>=1)return;
      const a=pi*ease(u,0,1),lift=sin(a),alpha=ease(u,0,.08)*ease(u,1,.87);
      c.save();c.globalAlpha*=alpha;
      const bands=38,mesh=[];
      let x=0,z=0;
      for(let j=0;j<=bands;j++){
        const s=j/bands,angle=a+.55*lift*(.42-s);
        if(j){x+=cos(angle)/bands;z+=sin(angle)/bands}
        const proj=1/(1-.19*z),fall=sin(s*pi);
        const corner=(w,y)=>[358+w*x*proj,620+(y-620)*proj-21*z-13*fall];
        mesh.push({top:corner(116*scale,493-9*s),low:corner(154*scale,633-22*s),angle});
      }
      glow(355,560,168,'#ffce72',lift*.23);
      c.lineWidth=1.25;c.lineJoin='round';
      for(let j=1;j<=bands;j++){
        const prev=mesh[j-1],v=mesh[j];
        const shade=unit(.95-.33*lift+.22*sin(v.angle*3)+.12*cos(j/bands*5));
        const light=unit(shade+.22*sin(j/bands*pi));
        c.fillStyle=c.strokeStyle='rgb('+[171+83*light,195+59*light,229+24*shade].map(Math.round).join(',')+')';
        c.beginPath();c.moveTo(...prev.top);c.lineTo(...v.top);c.lineTo(...v.low);c.lineTo(...prev.low);c.closePath();c.fill();c.stroke();
      }
      const last=mesh[bands];
      c.strokeStyle='#ffe7a1';c.lineWidth=1.7;c.beginPath();c.moveTo(...last.top);c.lineTo(...last.low);c.stroke();
      c.restore();
    }
    function progress(value,t){
      const x=171,y=track-7,w=378;
      const round=(left,top,width,height,r,style)=>{c.fillStyle=style;c.beginPath();c.roundRect(left,top,width,height,r);c.fill()};
      c.save();c.shadowColor='#001131';c.shadowBlur=5;round(x,y,w,15,8,'#7aabe7');c.shadowBlur=0;
      round(x+1.7,y+1.7,w-3.4,11.6,6,'#072354');
      const length=(w-6)*value;
      if(length>0){
        const g=c.createLinearGradient(0,y+2,0,y+13);['#fffcd7','#ffea56','#ffb203','#db8401'].forEach((color,i)=>g.addColorStop(i/3,color));
        c.shadowColor='#ffae21';c.shadowBlur=6;round(x+3,y+2.6,length,9.8,6,g);c.shadowBlur=0;
        const edge=x+3+length;
        glow(edge-4,track,58,'#ffb724',.67,.44);glow(edge-7,track,48,'#fff38d',.8,.14);
        if(value>.98)star(edge-3,track,11,pulse(t,.83,1));
      }
      c.restore();
    }
    const rise=new Path2D('M20 198 Q140 148 313 -4');
    const base=new Path2D('M354 1252 Q550 1243 718 1049');
    const trail=new Path2D('M145 755 Q343 713 575 755');
    const arc=new Path2D('M-36 904 C100 912 312 807 358 635 C383 571 638 565 501 497');
    return function frame(t,load){
      t=unit(t);
      const s=canvas.width/720;c.setTransform(s,0,0,s,0,mid*s);
      artFrame();
      const end=ease(t,.65,.96);
      if(mode===1){
        const q=ease(t,.03,.65);
        veil(1-q);
        const l=pulse(t,0,.84);
        glow(359,638,356,'#087df7',l*.68);
        rays(358,633,t,l*.72,false);
        glow(358,637,90,'#bcefff',l*.67);
        star(358,635,42,l*.85,false);
        glow(361,741,147,'#ffae23',pulse(t,.34,.93),.28);
        sweep(-40+857*ease(t,.31,.82),.58*pulse(t,.3,.87));
        star(510,451,29,pulse(t,.55,.96));
        dust(t,l*.64,false);
      }else if(mode===2){
        veil(1-ease(t,.49,.81));
        const q=ease(t,.01,.37),gold=pulse(t,.04,.84);
        glow(350,607,302,'#087cef',.66*gold);
        reveal(book,q,0,22*(1-q),.91+.09*q);
        const name=ease(t,.2,.53);
        reveal(word,name,0,10*(1-name));reveal(underline,name);
        reveal(plus,ease(t,.46,.64));
        beam(arc,ease(t,.02,.58),gold*.8,'#ffbf38',760);
        const f=ease(t,.355,.6);
        beam(ribbon,f,gold,'#ffb316',278);
        beam(trail,ease(t,.28,.68),pulse(t,.25,.86),'#ffae25',440);
        const k=ease(t,.27,.69);
        star(145+k*430,755-83*k*(1-k),19,pulse(t,.27,.7));
        glow(503,493,128,'#ffa211',pulse(t,.42,.8)*.78);
        star(510,451,54,pulse(t,.45,.8));
        star(593,692,29,pulse(t,.55,.9));
        dust(t,pulse(t,.03,.97),true);
        sweep(66+660*ease(t,.46,.92),.84*pulse(t,.43,.94));
      }else{
        veil(1-ease(t,.58,.84));
        glow(355,572,330,'#1482ff',.74*pulse(t,0,.87));
        rays(358,620,t,pulse(t,.17,.85)*.6,true);
        const q=ease(t,0,.24);
        reveal(book,q,0,32*(1-q),.84+.16*q);
        const name=ease(t,.43,.69);
        reveal(word,name,0,20*(1-name));reveal(underline,name);reveal(plus,ease(t,.47,.68));
        page((t-.10)/.38,.95);page((t-.21)/.40,1);page((t-.33)/.37,.98);
        glow(357,630,159,'#ffca50',pulse(t,.2,.77)*.57,.53);
        star(358,635,28,pulse(t,.51,.81));
        star(510,450,25,pulse(t,.56,.96));
        dust(t,pulse(t,.20,.9)*.72,true);
      }
      if(!end||end<1){
        c.save();c.scale(1,(365+mid)/365);c.translate(0,-mid*365/(365+mid));
        beam(rise,ease(t,0,.64),pulse(t,0,.88)*.45,'#31ccff',390);c.restore();
        c.save();c.translate(0,h-1280-mid);beam(base,ease(t,.14,.85),.46*pulse(t,.08,.97),'#24bdff',462);c.restore();
      }
      progress(load??(.12*ease(t,0,.18)+.49*ease(t,.07,.55)+.26*ease(t,.39,.73)+.13*ease(t,.68,.91)),t);
    };
  }
  window.PVOpening={make,durations:[2400,2800,3000]};

  const splash=document.getElementById('pv-splash');
  if(!splash || /^#\/(lien\/|pass\/|activation\/|cadeau|mes-cadeaux|auth|accueil|compte|bible(?:[/?]|$))/.test(location.hash))return;
  const image=splash.querySelector('img'),canvas=splash.querySelector('canvas');
  const preview=Number(new URLSearchParams(location.search).get('ouverture'));
  const modes=PVOpening.durations.map((_,i)=>i+1);
  const lastKey='pv.opening.last';
  function pickOpening(){
    if(modes.includes(preview))return preview;
    let last;
    try{last=Number(localStorage.getItem(lastKey))}catch{/* stockage indisponible */}
    const choices=modes.filter(id=>id!==last);
    return choices[Math.floor(Math.random()*choices.length)];
  }
  const mode=pickOpening();
  const duration=PVOpening.durations[mode-1];
  let ready=false,failed=false,start,draw,raf,safety,done=false;
  function close(fade=false){
    if(done)return;
    done=true;
    clearTimeout(safety);
    cancelAnimationFrame(raf);
    if(fade&&splash.animate){
      splash.animate([{opacity:1},{opacity:0}],{duration:180,fill:'forwards'}).finished
        .then(()=>splash.remove(),()=>splash.remove());
    }else splash.remove();
  }
  function fallback(){
    failed=true;
    image.hidden=false;
    canvas.hidden=true;
    if(ready)close();
  }
  function tick(now){
    if(done)return;
    try{
      const t=unit((now-start)/duration);
      // La barre ne se termine qu’après l’initialisation effective de l’application.
      draw(t,ready?undefined:.88*ease(t,0,1));
      if(ready&&t===1)close(true);
      else if(t<1)raf=requestAnimationFrame(tick);
    }catch{fallback()}
  }
  PVOpening.finish=reduced=>{
    ready=true;
    if(reduced||failed||document.hidden)return close();
    safety=setTimeout(()=>close(),duration+500);
    if(draw){
      cancelAnimationFrame(raf);
      raf=requestAnimationFrame(tick);
    }
  };
  splash.addEventListener('click',()=>{if(ready)close()});
  if(matchMedia('(prefers-reduced-motion:reduce)').matches||!image.decode)return fallback();
  image.decode().then(()=>{
    if(done)return;
    canvas.hidden=false;
    canvas.height=Math.round(720*canvas.clientHeight/Math.max(1,canvas.clientWidth));
    if(canvas.height>2048||canvas.height<1100)return fallback();
    draw=make(canvas,image,mode);
    image.hidden=true;
    start=performance.now();
    tick(start);
    if(!failed&&mode!==preview){
      try{localStorage.setItem(lastKey,String(mode))}catch{/* tirage libre en navigation privée */}
    }
  }).catch(fallback);
})();
