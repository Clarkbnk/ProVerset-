// PRO VERSETS+ — captures d'écran via le protocole DevTools (sans dépendance)
// Usage : node tools/shot.mjs [baseUrl] [outDir]
import { spawn } from 'node:child_process';
import { writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.argv[2] || 'http://127.0.0.1:5183/index.html';
const OUT = process.argv[3] || join(ROOT, 'shots');
const PORT = 9333;
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
await mkdir(OUT, { recursive: true });
const PROFILE = await mkdtemp(join(OUT, 'edge-profile-'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeout = 15000, step = 200) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try { const v = await fn(); if (v) return v; } catch (e) {}
    await sleep(step);
  }
  throw new Error('timeout');
}

class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.listeners = new Map(); }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const cdp = new CDP(ws);
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && cdp.pending.has(msg.id)) {
        const { resolve, reject } = cdp.pending.get(msg.id);
        cdp.pending.delete(msg.id);
        msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
      } else if (msg.method) {
        (cdp.listeners.get(msg.method) || []).forEach((fn) => fn(msg.params));
      }
    };
    return cdp;
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
  close() { try { this.ws.close(); } catch (e) {} }
}

async function main() {
  await mkdir(OUT, { recursive: true });

  const proc = spawn(EDGE, [
    '--headless=new', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check',
    '--disable-crash-reporter', '--disable-breakpad', '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, 'about:blank'
  ], { stdio: 'ignore', detached: false });

  const version = await waitFor(async () => {
    const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
    return r.ok ? r.json() : null;
  }, 20000);
  console.log('Edge', version.Browser);

  const STUDIO4 = "(async()=>{const s=PV.sessionEngine.build({mode:'amis',level:'moyen',playerNames:['David','Sarah','Paul','Marie'],questionsPerPlayer:5,rounds:3,seed:11});s.players.forEach((p,i)=>p.score=[38,35,29,24][i]);s.cursor=1;PV.play.play.session=s;PV.router.go('/defi/studio');await new Promise(r=>setTimeout(r,500));})()";
  const CONC_RECIT = "(async()=>{const s=PV.sessionEngine.build({mode:'amis',level:'moyen',playerNames:['David','Sarah'],questionsPerPlayer:5,rounds:1,seed:5});s.turns[0].question={type:'recitation',passageId:'jean-3-16'};s.players[0].score=38;s.players[1].score=35;s.cursor=0;PV.play.play.session=s;PV.router.go('/defi/studio');await new Promise(r=>setTimeout(r,350));document.getElementById('lancerBtn').click();await new Promise(r=>setTimeout(r,6200));})()";
  const CONC_REF = "(async()=>{const s=PV.sessionEngine.build({mode:'amis',level:'moyen',playerNames:['Sarah','David'],questionsPerPlayer:5,rounds:1,seed:5});s.turns[1].question={type:'reference',passageId:'philippiens-4-13'};s.players[0].score=35;s.players[1].score=38;s.cursor=1;PV.play.play.session=s;PV.router.go('/defi/studio');await new Promise(r=>setTimeout(r,350));document.getElementById('lancerBtn').click();await new Promise(r=>setTimeout(r,4700));})()";
  const RESULT = "(async()=>{const s=PV.sessionEngine.build({mode:'amis',level:'moyen',playerNames:['David','Sarah'],questionsPerPlayer:5,rounds:1,seed:5});s.turns[0].question={type:'recitation',passageId:'jean-3-16'};s.players[0].score=38;s.players[1].score=35;s.cursor=0;s.combo={p1:2};PV.play.play.session=s;PV.router.go('/defi/studio');await new Promise(r=>setTimeout(r,350));document.getElementById('lancerBtn').click();await new Promise(r=>setTimeout(r,12000));})()";
  const RANK = "(async()=>{const s=PV.sessionEngine.build({mode:'amis',level:'moyen',playerNames:['David','Sarah','Paul','Marie'],questionsPerPlayer:5,rounds:3,seed:11});s.players.forEach((p,i)=>p.score=[42,39,34,30][i]);s.cursor=s.phases[0].turnList.length;PV.play.play.session=s;PV.router.go('/defi/classement');await new Promise(r=>setTimeout(r,500));})()";
  const FINALE = "(async()=>{const s=PV.sessionEngine.build({mode:'amis',level:'moyen',playerNames:['David','Sarah','Paul','Marie'],questionsPerPlayer:5,rounds:3,seed:11});s.players.forEach((p,i)=>p.score=[42,39,34,30][i]);s.cursor=s.turns.length;s.state='finale';PV.play.play.session=s;PV.router.go('/defi/classement');await new Promise(r=>setTimeout(r,700));})()";

  const shots = [
    {name:'reconstruction-partie-parfaite',route:'/parcours',wait:1000,waitAfter:1100,script:"(async function journey() {\n  const assert = (condition, message) => { if (!condition) throw Error(message); };\n  const waitFor = async (fn) => {\n    for (let i=0;i<100;i++) {\n      const value=fn();\n      if (value) return value;\n      await new Promise(r=>setTimeout(r,50));\n    }\n    throw Error('Écran attendu indisponible : '+ location.hash);\n  };\n  const button=(label,scope=document)=>Array.from(scope.querySelectorAll('button')).find(el=>el.textContent.trim()===label && !el.disabled);\n  PV.modal.closeAll();\n  PV.store.setPref('diagnosticDone',true);\n  document.querySelectorAll('.guide-overlay').forEach(el=>el.remove());\n  document.querySelector('.ph-track:nth-child(2)').click();\n  const balance=PV.store.tribesState('motsref');\n  balance.balance=9;\n  PV.store.save();\n  document.querySelector('.ph-play').click();\n  (await waitFor(()=>button('Jouer'))).click();\n  for(let i=0;i<5;i++) {\n    (await waitFor(()=>document.querySelector('#lancerBtn:not([disabled])'))).click();\n    await waitFor(()=>document.querySelector('.qbook'));\n    assert(document.querySelector('.qring[data-global]'),'Chronomètre global absent');\n    assert(!document.querySelector('.qhint'),'Aide en Parcours');\n    const question=PV.quiz.state;\n    if(question.kind==='mots') {\n      for(const answer of question.targets) (await waitFor(()=>button(answer,document.querySelector('.qpanel')))).click();\n    } else {\n      const options=question.passage.refOptions;\n      for(const answer of [options.book,options.chapter,options.verse]) {\n        (await waitFor(()=>button(String(answer),document.querySelector('.qpanel')))).click();\n      }\n    }\n    const badge=await waitFor(()=>document.querySelector('.result-top .q-badge'));\n    assert(badge.textContent.trim()==='Question '+(i+1)+' / 5','Mauvais numéro en résultat : '+badge.textContent);\n    (await waitFor(()=>document.querySelector('.result-actions .btn-continue'))).click();\n  }\n  await waitFor(()=>document.querySelector('.unlock-art iframe'));\n  const session=PV.play.session;\n  assert(session.results.length===5 && session.players[0].score===50,'Partie parfaite différente de 100/100');\n  assert(PV.store.tribesState('motsref').balance===12,'Gain mal conservé');\n  assert(PV.store.tribesState('dictee').balance===0,'Mélange des voies');\n  assert(PV.store.evidences.length===0,'Le quiz a créé une preuve de mémoire');\n  assert(PV.store.sessions.filter(record=>record.matchId===session.id).length===1,'Session enregistrée plusieurs fois');\n  const frame=document.querySelector('.unlock-art iframe');\n  await waitFor(()=>frame.contentWindow?.__gameState?.());\n  const canvas=frame.contentDocument.querySelector('canvas');\n  assert(canvas && frame.contentWindow.__gameState().phase!=='title','Scène 3D intégrée absente');\n  return {questions:session.results.length,score:session.players[0].score*2,stars:12,tribe:'Siméon',errors:PV.lastError||null};\n})()"},
    { name: '01-focus', route: '/focus?demo=1', wait: 1800 },
    { name: '02-avancer', route: '/avancer', wait: 900 },
    { name: '03-defi', route: '/defi', wait: 900 },
    { name: '04-progression', route: '/progression', wait: 1200 },
    { name: '05-avancer-recherche', route: '/avancer/recherche', wait: 900 },
    { name: '06-avancer-entrainement', route: '/avancer/entrainement', wait: 900, click: '.train-toolbar .btn-primary' },
    { name: '07-defi-modes', route: '/defi/modes', wait: 800 },
    { name: '08-studio', route: '/defi?sim=1', wait: 700, waitAfter: 500, script: STUDIO4 },
    { name: '09-concentration-recitation', route: '/defi?sim=1', wait: 700, waitAfter: 400, script: CONC_RECIT },
    { name: '10-concentration-reference', route: '/defi?sim=1', wait: 700, waitAfter: 400, script: CONC_REF },
    { name: '11-resultat', route: '/defi?sim=1', wait: 700, waitAfter: 400, script: RESULT },
    { name: '12-classement', route: '/defi', wait: 700, waitAfter: 400, script: RANK },
    { name: '13-finale', route: '/defi', wait: 700, waitAfter: 400, script: FINALE },
    { name: '14-engagement-wizard', route: '/avancer/engagement/nouveau', wait: 800 },
    { name: '15-progression-drill', route: '/progression', wait: 1000, script: "document.querySelectorAll('.pv-block .btn-quiet')[0].click()" },
    { name: '16-progression-analyser', route: '/progression/analyser', wait: 1000 },
    { name: '17-focus-vide', route: '/focus', wait: 700, clearStorage: true },
    { name: '18-progression-vide', route: '/progression', wait: 700 },
    { name: '19-defi-vide', route: '/defi', wait: 700 },
    { name: '20-seance', route: '/avancer', wait: 900, script: "(async()=>{const b=document.querySelector('.duo .panel');if(b)b.click();await new Promise(r=>setTimeout(r,700));})()" },
    { name: '21-admin', route: '/admin', wait: 900 },
    { name: '22-guide', route: '/focus?demo=1', wait: 1600, keepGuide: true },
    { name: '23-avancer', route: '/avancer', wait: 900 },
    { name: '24-collection', route: '/progression/collection', wait: 1100 },
    { name: '25-parametres', route: '/parametres', wait: 1000 },
    { name: '26-passage', route: '/avancer/passage/jean-3-16', wait: 1000 }
    ,{ name: '27-mots', route: '/defi', wait: 900, waitAfter: 700, script: "(async()=>{PV.games.startWords('moyen');await new Promise(r=>setTimeout(r,500));const ts=PV.games.state.targets;ts.forEach(t=>{const b=[...document.querySelectorAll('.word-btn')].find(x=>x.textContent.trim()===t);if(b)b.click();});await new Promise(r=>setTimeout(r,200));const v=[...document.querySelectorAll('.game-actions .btn')].find(x=>x.textContent.includes('Vérifier'));if(v)v.click();await new Promise(r=>setTimeout(r,300));})()" }
    ,{ name: '28-blocs', route: '/defi', wait: 900, waitAfter: 600, script: "(async()=>{PV.games.startBlocks('moyen');await new Promise(r=>setTimeout(r,600));})()" }
    ,{ name: '29-parcours', route: '/parcours', wait: 1000 }
    ,{ name: '30-parcours-root', route: '/parcours', wait: 1100 }
    ,{ name: '31-modes-text', route: '/defi/modes', wait: 900, waitAfter: 600, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());await w(200);document.querySelector('.mode-item').click();await w(300);[...document.querySelectorAll('.chip')].find(c=>c.textContent.includes('Mots')).click();await w(350);})()" }
    ,{ name: '32-quiz-mots', route: '/defi/modes', wait: 900, waitAfter: 500, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());await w(200);document.querySelector('.mode-item').click();await w(300);[...document.querySelectorAll('.chip')].find(c=>c.textContent.includes('Mots')).click();await w(300);[...document.querySelectorAll('.btn')].find(x=>x.textContent.includes('Lancer la partie')).click();await w(700);document.getElementById('lancerBtn').click();await w(1500);const q=PV.quiz.state;q.targets.slice(0,2).forEach(t=>{const b=[...document.querySelectorAll('.word-btn')].find(x=>x.textContent.trim()===t);if(b)b.click();});await w(300);})()" }
    ,{ name: '47-parcours-home', route: '/parcours', wait: 900, waitAfter: 900, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());PV.modal.closeAll();PV.store.setPref('diagnosticDone',true);PV.store.setPref('parcoursTrack','dictee');const st=PV.store.tribesState('dictee');st.balance=35;st.tribeIndex=2;st.maxTribe=2;PV.router.go('/focus');await w(250);PV.router.go('/parcours');await w(700);})()" }
    ,{ name: '45-question-mots', route: '/parcours', wait: 900, waitAfter: 800, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());PV.modal.closeAll();PV.store.setPref('diagnosticDone',true);PV.store.setPref('parcoursTimer',false);PV.store.setPref('parcoursTrack','motsref');const s=PV.sessionEngine.build({mode:'solo',level:'moyen',questionsPerPlayer:5,rounds:1,seed:11,track:'motsref',gameMode:'text',parcours:true,tribe:0,hub:'parcours'});PV.play.start(s);await w(700);document.getElementById('lancerBtn').click();await w(1400);PV.quiz.state.options.slice(0,2).forEach((o,i)=>{const b=[...document.querySelectorAll('.qwordbtn')].find(x=>x.textContent.trim()===o.w);if(b&&i<1)b.click();});await w(300);})()" }
    ,{ name: '46-question-blocs', route: '/parcours', wait: 900, waitAfter: 800, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());PV.modal.closeAll();PV.store.setPref('diagnosticDone',true);PV.store.setPref('parcoursTrack','motsref');const s=PV.sessionEngine.build({mode:'solo',level:'moyen',questionsPerPlayer:5,rounds:1,seed:11,track:'motsref',gameMode:'text',parcours:true,tribe:0,hub:'parcours'});s.cursor=1;PV.play.play.session=s;PV.play.play.lastResult=null;PV.router.go('/defi/quiz');await w(900);})()" }
    ,{ name: '42-feuille-de-route', route: '/avancer', wait: 1000, waitAfter: 400, script: "(async()=>{PV.modal.closeAll();PV.store.setPref('diagnosticDone',true);PV.router.go('/focus');await new Promise(r=>setTimeout(r,250));PV.router.go('/avancer');await new Promise(r=>setTimeout(r,350));})()" }
    ,{ name: '43-admin-v05', route: '/admin', wait: 1000, waitAfter: 400, script: "(async()=>{PV.modal.closeAll();PV.store.setPref('diagnosticDone',true);PV.router.go('/parametres');await new Promise(r=>setTimeout(r,250));PV.router.go('/admin');await new Promise(r=>setTimeout(r,350));})()" }
    ,{ name: '44-n4-limite', route: '/parcours', wait: 900, waitAfter: 700, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());PV.modal.closeAll();PV.store.setPref('diagnosticDone',true);const s=PV.sessionEngine.build({mode:'solo',level:'pro',questionsPerPlayer:5,rounds:1,seed:41,track:'dictee',parcours:true,tribe:10});PV.play.start(s);await w(900);})()" }
    ,{ name: '39-onboarding', route: '/focus', wait: 900, waitAfter: 500, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());PV.store.setPref('diagnosticDone',false);PV.onboarding.start(true);await w(400);})()" }
    ,{ name: '40-sceaux', route: '/progression', wait: 900, waitAfter: 600, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());PV.modal.closeAll();PV.store.setPref('diagnosticDone',true);const d=Date.now();PV.store.state.evidences=[];PV.store.addEvidence({passageId:'PV26-0001',kind:'recitation',at:d-20*86400000});PV.store.addEvidence({passageId:'PV26-0001',kind:'recitation',at:d-10*86400000});PV.store.addEvidence({passageId:'PV26-0001',kind:'recitation',at:d});PV.store.addEvidence({passageId:'PV26-0002',kind:'recitation',at:d-3*86400000});PV.router.go('/focus');await w(300);PV.router.go('/progression');await w(500);})()" }
    ,{ name: '41-chrono', route: '/parcours', wait: 900, waitAfter: 500, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());PV.modal.closeAll();PV.store.setPref('diagnosticDone',true);PV.store.setPref('parcoursTimer',true);PV.router.go('/parcours');await w(500);document.querySelector('.pc-play').click();for(let i=0;i<20&&![...document.querySelectorAll('.btn')].some(x=>x.textContent.trim()==='Jouer');i++)await w(150);[...document.querySelectorAll('.btn')].find(x=>x.textContent.trim()==='Jouer').click();for(let i=0;i<30&&!document.getElementById('lancerBtn');i++)await w(150);document.getElementById('lancerBtn').click();await w(1600);})()" }
    ,{ name: '36-parcours-voies', route: '/parcours', wait: 1200 }
    ,{ name: '37-quiz-officiel', route: '/parcours', wait: 900, waitAfter: 900, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());PV.store.setPref('parcoursTrack','motsref');PV.play.start(PV.sessionEngine.build({mode:'solo',level:'moyen',questionsPerPlayer:5,rounds:1,seed:11,track:'motsref',gameMode:'text',parcours:true,tribe:0}));await w(800);document.getElementById('lancerBtn').click();await w(1600);})()" }
    ,{ name: '38-correction-source', route: '/parcours', wait: 900, waitAfter: 900, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());PV.store.setPref('parcoursTrack','motsref');PV.play.start(PV.sessionEngine.build({mode:'solo',level:'moyen',questionsPerPlayer:5,rounds:1,seed:11,track:'motsref',gameMode:'text',parcours:true,tribe:0}));await w(800);document.getElementById('lancerBtn').click();await w(1600);const st=PV.quiz.state;st.targets.forEach(t=>{const b=[...document.querySelectorAll('.word-btn')].find(x=>x.textContent.trim()===t);if(b)b.click();});[...document.querySelectorAll('.btn')].find(x=>x.textContent.trim()==='Vérifier').click();await w(900);})()" }
    ,{ name: '34-deblocage', route: '/parcours', wait: 900, waitAfter: 900, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<40&&typeof PV==='undefined';i++)await w(150);document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());const st=PV.store.tribesState();st.balance=118;st.tribeIndex=1;st.maxTribe=1;const s=PV.sessionEngine.build({mode:'solo',level:'moyen',questionsPerPlayer:5,rounds:1,seed:5,parcours:true,tribe:1});PV.play.play.session=s;for(let i=0;i<5;i++){PV.sessionEngine.applyResult(s,{score:10,fidelity:100,type:'recitation',transcript:'',expected:''},{})}PV.router.go('/defi/classement');await w(900);})()" }
    ,{ name: '35-descente', route: '/parcours', wait: 900, waitAfter: 900, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<40&&typeof PV==='undefined';i++)await w(150);document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());const st=PV.store.tribesState();st.balance=108;st.tribeIndex=2;st.maxTribe=2;const s=PV.sessionEngine.build({mode:'solo',level:'moyen',questionsPerPlayer:5,rounds:1,seed:6,parcours:true,tribe:2});PV.play.play.session=s;for(let i=0;i<5;i++){PV.sessionEngine.applyResult(s,{score:0,fidelity:0,type:'recitation',transcript:'',expected:''},{})}PV.router.go('/defi/classement');await w(900);})()" }
    ,{ name: '33-quiz-blocs', route: '/defi/modes', wait: 900, waitAfter: 500, script: "(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));document.querySelectorAll('.guide-overlay').forEach(e=>e.remove());await w(200);document.querySelector('.mode-item').click();await w(300);[...document.querySelectorAll('.chip')].find(c=>c.textContent.includes('Mots')).click();await w(300);[...document.querySelectorAll('.btn')].find(x=>x.textContent.includes('Lancer la partie')).click();await w(700);const s=PV.play.session;s.cursor=1;PV.router.go('/defi/quiz');await w(900);})()" }
  ];

  const only = process.argv[4] ? new RegExp(process.argv[4]) : null;
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    if (only && !only.test(s.name)) continue;
    const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
    const cdp = await CDP.connect(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: +(process.env.SHOT_W || 390), height: +(process.env.SHOT_H || 844), deviceScaleFactor: 2, mobile: (process.env.SHOT_MOBILE || '1') === '1'
    });
    const loaded = new Promise((res) => cdp.on('Page.loadEventFired', res));
    await cdp.send('Page.navigate', { url: `${BASE}#${s.route}` });
    await Promise.race([loaded, sleep(5000)]);

    // Attendre que l'écran soit réellement rendu (corpus volumineux au premier chargement)
    for (let k = 0; k < 40; k++) {
      const r = await cdp.send('Runtime.evaluate', {
        expression: "!!(document.getElementById('view') && document.getElementById('view').children.length)",
        returnByValue: true
      }).catch(() => null);
      if (r && r.result && r.result.value) break;
      await sleep(150);
    }

    // Captures suivantes : éviter de recharger la page pour conserver l'état de démonstration
    await sleep(s.wait || 800);
    if (s.clearStorage) {
      await cdp.send('Runtime.evaluate', { expression: 'localStorage.clear()' }).catch(() => {});
      await cdp.send('Page.reload', {}).catch(() => {});
      await sleep(1800);
    }
    if (s.script) {
      const check = await cdp.send('Runtime.evaluate', { expression: s.script, awaitPromise: true, returnByValue: true });
      if (check.exceptionDetails) throw Error(check.exceptionDetails.exception?.description || check.exceptionDetails.text);
      if (check.result.value) console.log(JSON.stringify(check.result.value));
      await sleep(s.waitAfter || 1300);
    }
    if (s.click) {
      await cdp.send('Runtime.evaluate', { expression: `document.querySelector('${s.click}')?.click()` });
      await sleep(700);
    }
    await cdp.send('Runtime.evaluate', { expression: "document.querySelectorAll('.toast').forEach(t=>t.remove())" });
    if (!s.keepGuide) {
      await cdp.send('Runtime.evaluate', { expression: "document.querySelectorAll('.guide-overlay').forEach(e=>e.remove())" }).catch(() => {});
    }
    await sleep(120);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    await writeFile(join(OUT, s.name + '.png'), Buffer.from(data, 'base64'));
    console.log('✓', s.name);
    cdp.close();
    await fetch(`http://127.0.0.1:${PORT}/json/close/${target.id}`).catch(() => {});
  }

  proc.kill();
  await sleep(300);
}

main().catch(async (err) => {
  console.error('Erreur captures :', err.message);
  process.exit(1);
});












