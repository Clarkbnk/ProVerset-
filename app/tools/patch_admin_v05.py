# -*- coding: utf-8 -*-
"""Import administratif V05 : format source/extrait, fusion sans destruction, sauvegarde."""
import io
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, "assets", "js", "screens", "admin.js")
src = io.open(PATH, encoding="utf-8").read()


def rep(old, new, count=1):
    global src
    assert old in src, old[:80]
    src = src.replace(old, new, count)


rep("  const REQUIRED = ['book', 'chapter', 'start', 'end', 'text', 'category'];",
    "  const REQUIRED = ['book', 'chapter', 'start', 'end', 'text', 'category'];\n  const REQUIRED_V05 = ['id', 'book', 'chapter', 'start', 'end', 'source', 'excerpt', 'level', 'dictee', 'reference', 'mots'];\n  const BACKUP_KEY = 'pv.corpus.backup.v1';")

rep("""    const sep = detectSeparator(lines[0]);
    const header = lines[0].split(sep).map((c) => normalizeText(c));
    const missing = REQUIRED.filter((r) => !header.includes(r));""",
"""    const sep = detectSeparator(lines[0]);
    const header = lines[0].split(sep).map((c) => normalizeText(c));
    if (header.includes('source') && header.includes('excerpt')) return parseV05(lines, sep, header);
    const missing = REQUIRED.filter((r) => !header.includes(r));""")

rep("""  function buildPassages(valid) {
    return valid.map((r, i) => ({""",
"""  /** Format V05 : texte source intégral, extrait joué, statuts par mode. */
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
          text: r.source, wordCount: r.source.split(/\\s+/).length,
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
    return valid.map((r, i) => ({""")

rep("""  function applyCorpus(valid) {
    if (!valid.length) return;
    const list = buildPassages(valid);
    try {
      localStorage.setItem(CSV_KEY, JSON.stringify({ importedAt: Date.now(), count: list.length, passages: list }));
    } catch (e) {
      toast('Import impossible : stockage saturé.');
      return;
    }
    PV.store.setCorpus(list);
    toast(`Corpus importé : ${list.length} passages.`);
    PV.router.render();
  }""",
"""  function applyCorpus(valid) {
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
  }""")

rep("      PV.store.setCorpus(window.PV_CORPUS || []);", "      PV.store.setCorpus(window.PV_CORPUS_V05 || []);")
rep("          : 'Corpus livré : 500 passages Louis Segond 1910 (voir docs/DROITS.md).'),",
    "          : 'Corpus livré : 700 passages Louis Segond 1910, édition V05 (voir docs/DROITS.md).'),")
rep("        'Colonnes : book;chapter;start;end;text;category;themes;keywords;difficulty. Séparateur ; , ou tabulation.'),",
    "        'Format V05 : id;book;chapter;start;end;source;excerpt;level;dictee;reference;mots;category;themes. ' + 'Ancien format encore accepté. Séparateur ; , ou tabulation. Import par fusion, sans suppression.'),")

io.open(PATH, "w", encoding="utf-8").write(src)
print("admin patch ok")
