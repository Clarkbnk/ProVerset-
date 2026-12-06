(() => {
  const canvas = document.querySelector('canvas');
  const context = canvas.getContext('2d');
  const logo = new Image();
  if (window.GAME?.assets?.logo) logo.src = window.GAME.assets.logo;
  let phase = 'title', time = 0, started, fps = 60;
  const words = ['Éternel', 'bienveillance', 'persévérance'];
  let filled = 0, changed = performance.now(), automatic = false;
  let reactionAt = 0;
  function select() {
    changed = performance.now();
    if (phase === 'title') { phase = 'playing'; started = changed; return; }
    if (phase !== 'playing') return;
    filled++;
    if (filled === words.length) { phase = 'reacting'; reactionAt = changed; }
  }
  canvas.addEventListener('click', select);
  window.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') select(); });
  window.__autoplay = () => { automatic = true; if (phase === 'title') select(); return {}; };
  window.__gameState = () => ({ phase:phase==='reacting'?'playing':phase, reaction:phase==='reacting', time, score: Math.min(filled, words.length), hearts: 3, fps, world: {w:720,h:1280}, hero:{x:360,y:570}, enemies:[], pickups:[] });
  function card(x,y,width,height,fill) {
    const bevel = context.createLinearGradient(x,y,x,y+height);
    bevel.addColorStop(0,'#60abeb'); bevel.addColorStop(.36,fill); bevel.addColorStop(1,'#11263f');
    context.save(); context.shadowColor='#000c23aa'; context.shadowBlur=20; context.shadowOffsetY=8;
    context.beginPath(); context.roundRect(x,y,width,height,28);
    context.fillStyle=fill==='#f6ce78'?fill:bevel; context.fill(); context.restore();
    context.strokeStyle='#9fceee77'; context.lineWidth=1; context.stroke();
  }
  function text(copy, x, y, color, font) { context.fillStyle=color; context.font=font; context.fillText(copy,x,y); }
  function render(now) {
    if (phase === 'playing') {
      time = (now - started) / 1000;
      if (automatic && now - changed > 650) select();
    }
    if (phase === 'reacting' && now - reactionAt >= 620) phase = 'ended';
    const width=canvas.clientWidth || 720, height=canvas.clientHeight || 1280;
    if (canvas.width!==width || canvas.height!==height) {canvas.width=width; canvas.height=height;}
    context.setTransform(width/720,0,0,height/1280,0,0);
    const navy=context.createLinearGradient(0,0,720,1280);
    navy.addColorStop(0,'#224985'); navy.addColorStop(1,'#06152e');
    context.fillStyle=navy; context.fillRect(0,0,720,1280);
    const light=context.createRadialGradient(360,120,10,360,120,260);
    light.addColorStop(0,'#effaff'); light.addColorStop(1,'#69abf000');
    context.fillStyle=light; context.fillRect(0,0,720,330);
    if (logo.naturalWidth) {
      const width=280, height=width*logo.naturalHeight/logo.naturalWidth;
      context.drawImage(logo, (720-width)/2, 48, width, height);
    } else text('Pro Versets+',56,115,'#f4cc78','bold 47px Georgia');
    text('Construction de la réponse',56,285,'#fff','36px sans-serif');
    context.beginPath(); context.arc(620,226,31,0,Math.PI*2); context.fillStyle='#081d3d'; context.fill();
    context.beginPath(); context.arc(620,226,31,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,1-time/4));
    context.strokeStyle=time>3?'#ffbd58':'#80c9ff'; context.lineWidth=4; context.stroke();
    text(String(Math.max(0,Math.ceil(4-time))),612,235,'#fff','24px sans-serif');
    const t=Math.min(1,(now-changed)/220);
    card(45,330,630,170+Math.min(3,filled)*18,'#18325a');
    for (let index=0; index<3; index++) {
      const active=index<filled, word=words[index];
      const emphasis=active && index===filled-1?(1-t)*7:0;
      card(70,354+index*58,active?155+word.length*15:125,48+emphasis,active?'#f6ce78':'#223e67');
      if(active) text(word,87,387+index*58,'#172742','bold 29px sans-serif');
    }
    card(45,675,630,205,'#24406a');
    if (phase === 'reacting') {
      const amount = (now-reactionAt)/620;
      context.save(); context.globalAlpha = Math.sin(Math.PI*amount);
      const sweep = context.createRadialGradient(100+520*amount,772,5,100+520*amount,772,185);
      sweep.addColorStop(0,'#ffe688'); sweep.addColorStop(1,'#ffdf7500');
      context.fillStyle=sweep; context.fillRect(48,675,624,205);
      text('Parfait !',274,785,'#fff3cb','bold 40px Georgia'); context.restore();
    } else text(phase==='title'?'Toucher pour commencer':phase==='ended'?'Correction · réponse complète':'Toucher pour choisir un mot',72,766,'#fff','32px sans-serif');
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
})();
