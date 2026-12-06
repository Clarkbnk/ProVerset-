// PRO VERSETS+ — audit UX mobile automatisé (spécification du 30.11.2026)
// Mesure : débordement horizontal, textes < 12 px, cibles < 44 px, textes tronqués,
// éléments hors écran. Captures par largeur. Usage : node tools/audit.mjs [label]
import { spawn } from 'node:child_process';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'shots', 'audit');
const BASE = 'http://127.0.0.1:5183/index.html';
const PORT = 9337;
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PROFILE = join(process.env.TEMP || ROOT, 'pv-audit-profile');
const LABEL = process.argv[2] || 'mesure';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const VIEWPORTS = [
  { w: 320, h: 568, name: '320x568' },
  { w: 360, h: 800, name: '360x800' },
  { w: 390, h: 844, name: '390x844' },
  { w: 430, h: 932, name: '430x932' }
];

const SCREENS = [
  { id: 'focus', route: '/focus?demo=1', prep: 'demo' },
  { id: 'avancer', route: '/avancer', prep: 'demo' },
  { id: 'defi', route: '/defi', prep: 'demo' },
  { id: 'parcours', route: '/parcours', prep: 'demo' },
  { id: 'progression', route: '/progression', prep: 'demo' },
  { id: 'modes', route: '/defi/modes', prep: 'demo' },
  { id: 'quiz-mots', route: '/defi/modes', prep: 'quiz-mots', wait: 1600 },
  { id: 'quiz-blocs', route: '/defi/modes', prep: 'quiz-blocs', wait: 1600 }
];

const METRICS = `(() => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
  const txt = (el) => (el.textContent || '').replace(/\\s+/g, ' ').trim();
  const small = [], smallT = [], clips = [], outside = [];
  document.querySelectorAll('body *').forEach((el) => {
    if (!vis(el)) return;
    const r = el.getBoundingClientRect();
    const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (own) {
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 12) small.push({ t: txt(el).slice(0, 48), fs: Math.round(fs * 10) / 10, cls: String(el.className).slice(0, 32) });
      if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== 'visible') {
        clips.push({ t: txt(el).slice(0, 40), cls: String(el.className).slice(0, 32) });
      }
      if (r.right > vw + 1 || r.left < -1) {
        outside.push({ t: txt(el).slice(0, 30), cls: String(el.className).slice(0, 28), l: Math.round(r.left), r: Math.round(r.right) });
      }
    }
    if (el.matches('button, a, [role="button"], input, select')) {
      if (r.height < 44 || r.width < 44) {
        smallT.push({ t: txt(el).slice(0, 26), cls: String(el.className).slice(0, 34), h: Math.round(r.height), w: Math.round(r.width) });
      }
    }
  });
  return {
    vw, vh,
    overflowX: document.documentElement.scrollWidth - vw,
    small, smallT, clips, outside,
    counts: { small: small.length, targets: smallT.length, clips: clips.length, outside: outside.length }
  };
})()`;

async function waitFor(fn, timeout = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { const v = await fn(); if (v) return v; } catch (e) {}
    await sleep(200);
  }
  throw new Error('timeout');
}

class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const c = new CDP(ws);
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && c.pending.has(m.id)) {
        const { resolve, reject } = c.pending.get(m.id);
        c.pending.delete(m.id);
        m.error ? reject(new Error(m.error.message)) : resolve(m.result);
      }
    };
    return c;
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  close() { try { this.ws.close(); } catch (e) {} }
}

await rm(PROFILE, { recursive: true, force: true }).catch(() => {});
await mkdir(OUT, { recursive: true });
const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, 'about:blank'], { stdio: 'ignore' });

await waitFor(async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
  return r.ok ? r.json() : null;
});

const report = [];
const onlyScreen = process.env.AUDIT_SCREEN || null;
const onlyVp = process.env.AUDIT_VP || null;
for (const vp of VIEWPORTS.filter((v) => !onlyVp || v.name === onlyVp)) {
  for (const sc of SCREENS.filter((s) => !onlyScreen || s.id === onlyScreen)) {
    const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
    const cdp = await CDP.connect(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 2, mobile: true });
    await cdp.send('Page.navigate', { url: `${BASE}#${sc.route}` });

    for (let k = 0; k < 90; k++) {
      const r = await cdp.send('Runtime.evaluate', { expression: "!!(window.PV && document.getElementById('view') && document.getElementById('view').children.length)", returnByValue: true }).catch(() => null);
      if (r && r.result && r.result.value) break;
      await sleep(150);
    }
    await sleep(700);
    if (sc.route.includes('demo=1')) await sleep(1200);
    await cdp.send('Runtime.evaluate', { expression: "document.querySelectorAll('.guide-overlay').forEach(e=>e.remove())" }).catch(() => {});

    if (sc.prep === 'quiz-mots' || sc.prep === 'quiz-blocs') {
      const script = `(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));
        document.querySelector('.mode-item').click();await w(300);
        [...document.querySelectorAll('.chip')].find(c=>c.textContent.includes('Mots')).click();await w(300);
        [...document.querySelectorAll('.btn')].find(x=>x.textContent.includes('Lancer la partie')).click();await w(700);
        ${sc.prep === 'quiz-blocs' ? "PV.play.session.cursor=1;" : ''}
        document.getElementById('lancerBtn').click();await w(1500);})()`;
      await cdp.send('Runtime.evaluate', { expression: script, awaitPromise: true }).catch(() => {});
      await sleep(sc.wait || 1500);
    }

    const m = await cdp.send('Runtime.evaluate', { expression: METRICS, returnByValue: true });
    const data = m.result && m.result.value ? m.result.value : { error: true };
    data.viewport = vp.name;
    data.screen = sc.id;
    report.push(data);

    const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    await writeFile(join(OUT, `${LABEL}-${sc.id}-${vp.name}.png`), Buffer.from(shot.data, 'base64'));
    cdp.close();
    await fetch(`http://127.0.0.1:${PORT}/json/close/${target.id}`).catch(() => {});
  }
}

await writeFile(join(ROOT, 'tools', `audit-${LABEL}.json`), JSON.stringify(report, null, 1), 'utf8');
const totals = report.reduce((a, r) => ({
  small: a.small + (r.counts ? r.counts.small : 0),
  targets: a.targets + (r.counts ? r.counts.targets : 0),
  clips: a.clips + (r.counts ? r.counts.clips : 0),
  outside: a.outside + (r.counts ? r.counts.outside : 0),
  overflow: a.overflow + (r.overflowX > 0 ? 1 : 0)
}), { small: 0, targets: 0, clips: 0, outside: 0, overflow: 0 });
console.log(JSON.stringify(totals));
proc.kill();

