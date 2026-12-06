// PRO VERSETS+ — export des logos SVG vers PNG (fond transparent, 2×)
// Usage : node tools/render_logo.mjs
import { spawn } from 'node:child_process';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 9335;
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PROFILE = join(process.env.TEMP || ROOT, 'pv-logo-profile');
const TMP = join(ROOT, 'tmp-render.html');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const JOBS = [
  { svg: 'assets/brand/logo-emblem.svg', out: 'emblem-1024.png', w: 1024, h: 1024 },
  { svg: 'assets/brand/logo-emblem.svg', out: 'emblem-512.png', w: 512, h: 512 },
  { svg: 'assets/brand/logo-emblem.svg', out: 'emblem-256.png', w: 256, h: 256 },
  { svg: 'assets/brand/logo-horizontal.svg', out: 'horizontal-1680x400.png', w: 1680, h: 400 },
  { svg: 'assets/brand/logo-app.svg', out: 'app-512.png', w: 512, h: 512 },
  { svg: 'assets/brand/logo-app.svg', out: 'app-192.png', w: 192, h: 192 },
  { svg: 'assets/brand/logo-app.svg', out: 'app-180.png', w: 180, h: 180 },
  { svg: 'assets/brand/logo-mono.svg', out: 'mono-512.png', w: 512, h: 512 }
];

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
const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, 'about:blank'], { stdio: 'ignore' });

await waitFor(async () => {
  const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
  return r.ok ? r.json() : null;
});

for (const job of JOBS) {
  const svg = await readFile(join(ROOT, job.svg), 'utf8');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;padding:0;background:transparent;width:${job.w}px;height:${job.h}px;overflow:hidden}
    svg{width:${job.w}px;height:${job.h}px;display:block}
  </style></head><body>${svg.replace(/width="[^"]*"/, `width="${job.w}"`).replace(/height="[^"]*"/, `height="${job.h}"`)}</body></html>`;
  await writeFile(TMP, html, 'utf8');

  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const cdp = await CDP.connect(target.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: job.w, height: job.h, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:5183/tmp-render.html?x=${Date.now()}` });
  await sleep(700);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', omitBackground: true, captureBeyondViewport: false });
  await writeFile(join(ROOT, 'assets', 'brand', job.out), Buffer.from(data, 'base64'));
  console.log('✓', job.out);
  cdp.close();
  await fetch(`http://127.0.0.1:${PORT}/json/close/${target.id}`).catch(() => {});
}

await rm(TMP, { force: true }).catch(() => {});
proc.kill();

