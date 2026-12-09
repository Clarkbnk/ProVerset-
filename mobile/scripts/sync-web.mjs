#!/usr/bin/env node
// Copie l'application web (../app) dans le module natif web-host, pour iOS et Android.
// Les sources web restent la seule vérité : l'application mobile en embarque une copie à chaque build.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const mobile = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(process.env.PV_WEB_DIR || join(mobile, '..', 'app'));
const targets = [
  join(mobile, 'modules', 'web-host', 'ios', 'www'),
  join(mobile, 'modules', 'web-host', 'android', 'src', 'main', 'assets', 'www'),
];

// Fichiers de développement inutiles dans l'application.
// sw.js est exclu : dans la WebView, les fichiers viennent déjà du paquet, un cache de service worker
// risquerait de servir une ancienne version après une mise à jour de l'application.
const excluded = new Set(['tools', 'docs', 'data_src', 'livrables', 'shots', 'server.mjs', 'sw.js', 'README.md']);

if (!existsSync(join(source, 'index.html'))) {
  console.error(`sync-web : index.html introuvable dans ${source}`);
  process.exit(1);
}

const keep = (path) => {
  const rel = relative(source, path);
  if (!rel) return true;
  const name = basename(path);
  if (name === '.DS_Store' || name === 'Thumbs.db') return false;
  return !excluded.has(rel.split(sep)[0]);
};

for (const target of targets) {
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true, filter: keep });
}

const html = readFileSync(join(targets[0], 'index.html'), 'utf8');
const version = html.match(/app\.js\?v=([\d.]+)/)?.[1] ?? 'inconnue';
const size = (dir) => {
  let total = 0;
  const walk = (p) => {
    const info = statSync(p);
    if (info.isDirectory()) for (const entry of readdirSync(p)) walk(join(p, entry));
    else total += info.size;
  };
  walk(dir);
  return total;
};
console.log(`sync-web : application web ${version} copiée (${(size(targets[0]) / 1048576).toFixed(1)} Mo) vers iOS et Android.`);
