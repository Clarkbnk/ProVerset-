/* PRO VERSETS+ — espace administrateur : corpus, import vérifié, sauvegardes
   Réservé à l'administrateur : accessible depuis Paramètres (#/admin). */
(function (PV) {
  'use strict';
  const { h, icon, normalizeText, plural } = PV.util;
  const { toast } = PV.ui;

  const CSV_KEY = 'pv.corpus.v1';
  const SEPARATORS = [';', ',', '\t'];
  const REQUIRED = ['book', 'chapter', 'start', 'end', 'text', 'category'];
  const REQUIRED_V05 = ['id', 'book', 'chapter', 'start', 'end', 'source', 'excerpt', 'level', 'dictee', 'reference', 'mots'];
  const BACKUP_KEY = 'pv.corpus.backup.v1';

  let parsed = null; // { rows, errors, valid }

  function detectSeparator(line) {
    for (const s of SEPARATORS) {
      if (line.split(s).length > 2) return s;
    }
    return ';';
  }

  function slug(s) {
    return normalizeText(s).replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  }

  /** Analyse un CSV de corpus, avec rapport d'erreurs ligne par ligne. */
  function parseCsv(text) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length);
    if (lines.length < 2) return { rows: [], errors: [{ line: 0, message: 'Fichier vide ou sans en-tête.' }], valid: [] };
    const sep = detectSeparator(lines[0]);
    const header = lines[0].split(sep).map((c) => normalizeText(c));
    if (header.includes('source') && header.includes('excerpt')) return parseV05(lines, sep, header);
    const missing = REQUIRED.filter((r) => !header.includes(r));
    if (missing.length) {
      return { rows: [], errors: [{ line: 1, message: `Colonnes manquantes : ${missing.join(', ')}` }], valid: [] };
    }
    const idx = (k) => header.indexOf(k);
    const valid = [];
    const errors = [];
    const seen = new Set();
    for (let i = 1; i < lines.length; i++) {
      const cells = lines[i].split(sep).map((c) => c.trim());
      const get = (k) => (idx(k) >= 0 ? cells[idx(k)] || '' : '');
      const row = {
        line: i + 1,
        book: get('book'),
        chapter: parseInt(get('chapter'), 10),
        start: parseInt(get('start'), 10),
        end: parseInt(get('end') || get('start'), 10),
        text: get('text'),
        category: get('category'),
        themes: get('themes') ? get('themes').split(/[,|]/).map((s) => s.trim()).filter(Boolean) : [],
        keywords: get('keywords') ? get('keywords').split(/[,|]/).map((s) => s.trim().toLowerCase()).filter(Boolean) : [],
        difficulty: parseInt(get('difficulty'), 10) || 2
      };
      const problems = [];
      if (!PV.scoring.BOOK_ORDER.includes(row.book)) problems.push(`livre inconnu « ${row.book} »`);
      if (!Number.isInteger(row.chapter) || row.chapter < 1) problems.push('chapitre invalide');
      if (!Number.isInteger(row.start) || row.start < 1) problems.push('verset initial invalide');
      if (!Number.isInteger(row.end) || row.end < row.start) problems.push('verset final invalide');
      if (row.end - row.start > 5) problems.push('plage > 6 versets');
      if (!row.text || row.text.length < 12) problems.push('texte absent ou trop court');
      if (!PV.CATEGORIES.includes(row.category)) problems.push(`catégorie inconnue « ${row.category} »`);
      if (![1, 2, 3].includes(row.difficulty)) row.difficulty = 2;
      const id = `${slug(row.book)}-${row.chapter}-${row.start}` + (row.end !== row.start ? `-${row.end}` : '');
      if (seen.has(id)) problems.push('doublon de référence');
      seen.add(id);
      if (problems.length) errors.push({ line: row.line, message: problems.join(' · '), row });
      else valid.push(Object.assign({ id }, row));
    }
    return { rows: lines.length - 1, errors, valid };
  }

  /** Format V05 : texte source intégral, extrait joué, statuts par mode. */
  function parseV05(lines, sep, header) {
    const missing = REQUIRED_V05.filter((r) => !header.includes(r));
    if (missing.length) {
      return { rows: 0, errors: [{ line: 1, message: 'Colonnes V05 manquantes : ' + missing.join(', ') }], valid: [] };
    }
    const idx = (k) => header.indexOf(k);
    const valid = [];
    const errors = [];
    const seen = new Set();
    for (let i = 1; i < lines.length; i++) {
      const cells = lines[i].split(sep).map((c) => c.trim());
      const get = (k) => (idx(k) >= 0 ? cells[idx(k)] || '' : '');
      const yes = (v) => ['oui', '1', 'true', 'publie', 'publié'].includes(normalizeText(v));
      const row = {
        line: i + 1, v05: true,
        id: get('id'), book: get('book'),
        chapter: parseInt(get('chapter'), 10),
        start: parseInt(get('start'), 10),
        end: parseInt(get('end') || get('start'), 10),
        source: get('source'), excerpt: get('excerpt'),
        level: parseInt(get('level'), 10),
        dictee: yes(get('dictee')), reference: yes(get('reference')), mots: yes(get('mots')),
        category: get('category') || 'Foi et confiance',
        themes: get('themes') ? get('themes').split(/[,|;]/).map((s) => s.trim()).filter(Boolean) : []
      };
      const problems = [];
      if (!row.id || !/^[A-Za-z0-9_-]+$/.test(row.id)) problems.push('identifiant invalide');
      if (!PV.scoring.BOOK_ORDER.includes(row.book)) problems.push('livre inconnu');
      if (!Number.isInteger(row.chapter) || row.chapter < 1) problems.push('chapitre invalide');
      if (!Number.isInteger(row.start) || row.start < 1) problems.push('verset initial invalide');
      if (!Number.isInteger(row.end) || row.end < row.start) problems.push('verset final invalide');
      if (!row.source || row.source.length < 12) problems.push('texte source absent');
      if (!row.excerpt) problems.push('extrait absent');
      if (row.source && row.excerpt && row.source.indexOf(row.excerpt) < 0) problems.push('extrait non contigu au texte source');
      if (![1, 2, 3, 4].includes(row.level)) problems.push('niveau hors 1..4');
      if (!row.dictee && !row.reference && !row.mots) problems.push('aucun mode publié');
      if (seen.has(row.id)) problems.push('identifiant en double');
      seen.add(row.id);
      if (problems.length) errors.push({ line: row.line, message: problems.join(' · '), row });
      else valid.push(row);
    }
    return { rows: lines.length - 1, errors, valid, v05: true };
  }

  function buildPassages(valid) {
    if (valid.length && valid[0].v05) {
      return valid.map((r) => {
        const start = r.source.indexOf(r.excerpt);
        const v = (window.PV_CORPUS_META_V05 && window.PV_CORPUS_META_V05.version) || 'v05-700';
        return {
          id: r.id, rank: 0, book: r.book, bookIndex: PV.scoring.BOOK_ORDER.indexOf(r.book) + 1,
          chapter: r.chapter, start: r.start, end: r.end,
          verses: r.end - r.start + 1,
          text: r.source, wordCount: r.source.split(/\s+/).length,
          ref: r.book + ' ' + r.chapter + ':' + r.start + (r.end !== r.start ? '-' + r.end : ''),
          translation: 'ls1910', testament: PV.scoring.testamentOf(r.book),
          category: r.category, themes: r.themes.slice(0, 3), keywords: [],
          difficulty: r.level, level: r.level, popularity: 0,
          extract: { start: start, end: start + r.excerpt.length },
          excerpt: r.excerpt, correction: '<u>' + r.excerpt + '</u>',
          modes: { dictee: r.dictee, reference: r.reference, mots: r.mots },
          status: {
            dictee: r.dictee ? 'PUBLIABLE' : 'REVUE EDITORIALE',
            reference: r.reference ? 'PUBLIABLE' : 'DESACTIVE',
            mots: r.mots ? 'PUBLIABLE' : 'REVUE EDITORIALE'
          },
          refOptions: null, motsData: null,
          origin: 'IMPORT ADMIN ' + v,
          search: normalizeText(r.book + ' ' + r.chapter + ' ' + r.start + ' ' + r.source + ' ' + r.category)
        };
      });
    }
    return valid.map((r, i) => ({
      id: r.id,
      rank: i + 1,
      book: r.book,
      bookIndex: PV.scoring.BOOK_ORDER.indexOf(r.book) + 1,
      chapter: r.chapter,
      start: r.start,
      end: r.end,
      ref: `${r.book} ${r.chapter}:${r.start}` + (r.end !== r.start ? `-${r.end}` : ''),
      text: r.text,
      translation: 'admin',
      translationLabel: 'Import administrateur',
      testament: PV.scoring.testamentOf(r.book),
      category: r.category,
      themes: r.themes.slice(0, 3),
      keywords: r.keywords.slice(0, 4),
      difficulty: r.difficulty,
      wordCount: r.text.split(/\s+/).length,
      search: normalizeText(`${r.book} ${r.chapter} ${r.start} ${r.text} ${r.category}`)
    }));
  }

  function storedCorpus() {
    try { const raw = localStorage.getItem(CSV_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }

  function render() {
    PV.app.renderHeader({});
    const view = document.getElementById('view');
    PV.util.clear(view);
    const adminCorpus = storedCorpus();
    const all = PV.store.allPassages();

    const wrap = h('div', null,
      h('div', { class: 'row-between', style: { marginBottom: '10px' } },
        h('button', { class: 'btn btn-quiet', onclick: () => PV.router.back('/parametres') }, icon('arrowRight', 'flip'), 'Paramètres'),
        h('span', { class: 'badge plain' }, icon('lock'), 'Administrateur')
      ),
      h('h1', { style: { fontSize: 'var(--fs-xl)' } }, 'Administration'),
      h('p', { class: 'explain', style: { marginTop: '4px' } }, 'Corpus, droits et sauvegardes. Ces actions ne sont pas destinées aux joueurs.'),
      h('div', { class: 'admin-note', style: { marginTop: '12px' } },
        h('span', { html: icon('info') }),
        h('span', null, 'L’import est réservé à l’administrateur : il remplace le corpus utilisé par l’application sur cet appareil. Les scores et la maîtrise déjà acquis sont conservés.'))
    );

    // État du corpus
    wrap.appendChild(h('div', { class: 'section-label' }, 'Corpus actif'));
    wrap.appendChild(h('div', { class: 'panel flat', style: { padding: '14px' } },
      h('div', { class: 'split-kpi', style: { marginTop: '0' } },
        PV.ui.statChip('Passages', String(all.length)),
        PV.ui.statChip('Source', adminCorpus ? 'Importé' : 'Livré')),
      h('p', { class: 'tiny dim', style: { marginTop: '8px' } },
        adminCorpus
          ? `Corpus importé le ${PV.util.fmtDate(adminCorpus.importedAt)} · ${adminCorpus.count} passages.`
          : 'Corpus livré : 700 passages Louis Segond 1910, édition V05 (voir docs/DROITS.md).'),
      h('div', { class: 'action-row', style: { marginTop: '10px' } },
        h('button', { class: 'btn btn-ghost btn-sm', onclick: exportCorpus }, icon('download'), 'Exporter le corpus'),
        adminCorpus
          ? h('button', { class: 'btn btn-danger btn-sm', onclick: resetCorpus }, 'Revenir au corpus livré')
          : null)
    ));

    // Import CSV
    wrap.appendChild(h('div', { class: 'section-label' }, 'Importer un corpus (CSV)'));
    wrap.appendChild(h('div', { class: 'panel flat', style: { padding: '14px' } },
      h('p', { class: 'tiny dim' },
        'Format V05 : id;book;chapter;start;end;source;excerpt;level;dictee;reference;mots;category;themes. ' + 'Ancien format encore accepté. Séparateur ; , ou tabulation. Import par fusion, sans suppression.'),
      h('label', { class: 'btn btn-primary btn-block', style: { marginTop: '10px', cursor: 'pointer' } },
        icon('download'), 'Choisir un fichier CSV',
        h('input', {
          type: 'file', accept: '.csv,.txt', class: 'sr-only',
          onchange: (e) => loadFile(e.target.files[0])
        })),
      h('div', { id: 'csvReport', style: { marginTop: '12px' } })
    ));

    // Sauvegardes
    wrap.appendChild(h('div', { class: 'section-label' }, 'Sauvegardes de progression'));
    wrap.appendChild(h('div', { class: 'panel flat', style: { padding: '14px' } },
      h('p', { class: 'tiny dim' }, 'Importer une sauvegarde remplace les données de cet appareil. Action administrative.'),
      h('div', { class: 'action-row', style: { marginTop: '10px' } },
        h('button', { class: 'btn btn-ghost btn-sm', onclick: () => PV.screens.transverse.exportData() }, icon('download'), 'Exporter'),
        h('label', { class: 'btn btn-ghost btn-sm', style: { cursor: 'pointer' } },
          'Importer une sauvegarde',
          h('input', {
            type: 'file', accept: '.json', class: 'sr-only',
            onchange: (e) => importBackup(e.target.files[0])
          }))
      ),
      h('p', { class: 'tiny dim', style: { marginTop: '8px' } }, 'Les joueurs ne voient plus l’import : il est réservé à cet espace.'),
      PV.store.releaseBackupJSON() ? h('button', { class:'btn btn-ghost btn-sm',
        onclick:() => PV.screens.transverse.exportData(PV.store.releaseBackupJSON()) },
      icon('download'), 'Exporter la sauvegarde avant cette mise à jour') : null,
      (function () {
        const b = PV.store.backupInfo && PV.store.backupInfo();
        if (!b) return h('p', { class: 'tiny dim', style: { marginTop: '8px' } }, 'Aucune sauvegarde pré-migration sur cet appareil.');
        return h('div', { style: { marginTop: '10px' } },
          h('p', { class: 'tiny dim' }, 'Sauvegarde pré-migration du ' + PV.util.fmtDate(b.at) + ' · ' + b.attempts + ' tentatives.'),
          h('button', {
            class: 'btn btn-danger btn-sm',
            onclick: () => PV.modal.confirm({
              title: 'Restaurer la sauvegarde pré-migration ?',
              text: 'Les données actuelles de cet appareil seront remplacées par la sauvegarde. Action irréversible.',
              confirmLabel: 'Restaurer', danger: true
            }).then((ok) => {
              if (!ok) return;
              const r = PV.store.restoreBackup();
              toast(r.ok ? 'Sauvegarde restaurée.' : 'Restauration impossible : ' + r.reason);
              PV.router.render();
            })
          }, icon('refresh'), 'Restaurer la sauvegarde pré-migration'));
      })()
    ));

    view.appendChild(wrap);
  }

  function loadFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      parsed = parseCsv(String(reader.result));
      renderReport();
    };
    reader.readAsText(file, 'utf-8');
  }

  function renderReport() {
    const box = document.getElementById('csvReport');
    if (!box) return;
    PV.util.clear(box);
    if (!parsed) return;
    const okCount = parsed.valid.length;
    box.appendChild(h('div', { class: 'row-between', style: { marginBottom: '8px' } },
      h('span', { class: 'small' }, `${okCount} / ${parsed.rows} lignes valides`),
      h('span', { class: 'badge ' + (parsed.errors.length ? 'weak' : 'mastered') },
        parsed.errors.length ? `${parsed.errors.length} erreur(s)` : 'Aucune erreur')
    ));

    const preview = h('div', { class: 'csv-preview' },
      h('table', null,
        h('thead', null, h('tr', null, ['Ligne', 'Référence', 'Catégorie', 'Statut'].map((t) => h('th', null, t)))),
        h('tbody', null, [
          ...parsed.errors.slice(0, 8).map((e) => h('tr', { class: 'err' },
            h('td', null, String(e.line)),
            h('td', null, e.row ? `${e.row.book} ${e.row.chapter}:${e.row.start}` : '—'),
            h('td', null, e.row ? e.row.category : '—'),
            h('td', null, e.message))),
          ...parsed.valid.slice(0, 6).map((r) => h('tr', null,
            h('td', null, String(r.line)),
            h('td', null, `${r.book} ${r.chapter}:${r.start}`),
            h('td', null, r.category),
            h('td', null, 'OK')))
        ])
      )
    );
    box.appendChild(preview);

    if (okCount) {
      box.appendChild(h('button', {
        class: 'btn btn-primary btn-block', style: { marginTop: '10px' },
        onclick: () => applyCorpus(parsed.valid)
      }, icon('check'), `Importer ${okCount} passages`));
    }
  }

  function applyCorpus(valid) {
    if (!valid.length) return;
    const imported = buildPassages(valid);
    const current = PV.store.allPassages();
    // sauvegarde du corpus actif avant toute écriture
    try {
      localStorage.setItem(BACKUP_KEY, JSON.stringify({ at: Date.now(), count: current.length, passages: current }));
    } catch (e) {
      toast('Import annulé : sauvegarde impossible (stockage saturé).');
      return;
    }
    // fusion par identifiant : aucune suppression, les champs non importés sont conservés
    const byId = new Map(current.map((p) => [p.id, p]));
    for (const p of imported) {
      const old = byId.get(p.id);
      byId.set(p.id, old ? Object.assign({}, old, p, { legacyId: old.legacyId, rank: old.rank || p.rank }) : p);
    }
    const merged = Array.from(byId.values());
    try {
      localStorage.setItem(CSV_KEY, JSON.stringify({ importedAt: Date.now(), count: merged.length, passages: merged }));
    } catch (e) {
      toast('Import impossible : stockage saturé.');
      return;
    }
    PV.store.setCorpus(merged);
    const added = imported.filter((p) => !current.some((c) => c.id === p.id)).length;
    toast('Import terminé : ' + imported.length + ' lignes, ' + added + ' ajout(s), ' + merged.length + ' passages au total.');
    PV.router.render();
  }

  function resetCorpus() {
    PV.modal.confirm({
      title: 'Revenir au corpus livré ?',
      text: 'Le corpus importé sera retiré de cet appareil. Les scores et la maîtrise restent inchangés.',
      confirmLabel: 'Restaurer',
      danger: true
    }).then((ok) => {
      if (!ok) return;
      try { localStorage.removeItem(CSV_KEY); } catch (e) {}
      PV.store.setCorpus(window.PV_CORPUS_V05 || []);
      toast('Corpus livré restauré.');
      PV.router.render();
    });
  }

  function exportCorpus() {
    const payload = {
      exportedAt: new Date().toISOString(),
      count: PV.store.allPassages().length,
      passages: PV.store.allPassages()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: 'pro-versets-plus-corpus.json' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Corpus exporté.');
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const ok = await PV.modal.confirm({
        title: 'Importer cette sauvegarde ?',
        text: 'Les données actuelles de progression seront remplacées.',
        confirmLabel: 'Importer'
      });
      if (!ok) return;
      try {
        PV.store.importJSON(reader.result);
        toast('Sauvegarde importée.');
        PV.router.go('/focus');
      } catch (e) {
        toast(e.message || 'Fichier invalide.');
      }
    };
    reader.readAsText(file);
  }

  PV.screens = PV.screens || {};
  PV.screens.admin = render;
  PV.admin = { parseCsv, buildPassages };
  PV.screens.adminTools = { parseCsv, buildPassages, storedCorpus };
})(window.PV = window.PV || {});

