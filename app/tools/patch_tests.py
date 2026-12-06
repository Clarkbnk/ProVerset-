# -*- coding: utf-8 -*-
"""Met à jour tools/test.mjs pour le corpus V05, les deux voies et les preuves."""
import io
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, "tools", "test.mjs")
src = io.open(PATH, encoding="utf-8").read()

src = src.replace(
    "  'assets/js/engine/session.js',\n  'assets/js/data/corpus.js'",
    "  'assets/js/engine/session.js',\n  'assets/js/data/corpus.js',\n  'assets/js/data/corpus700.js'"
)
src = src.replace("PV.store.setCorpus(sandbox.PV_CORPUS);", "PV.store.setCorpus(sandbox.PV_CORPUS_V05);")

START_CORPUS = "// ---------- Corpus ----------"
START_REF = "// ---------- Références vocales ----------"
START_ENR = "// ---------- Corpus enrichi (addendum v2) ----------"
START_REP = "// ---------- Rapport ----------"

i0 = src.index(START_CORPUS)
i1 = src.index(START_REF)
i2 = src.index(START_ENR)
i3 = src.index(START_REP)

CORPUS = """// ---------- Corpus V05 (700 passages, protocole 01 éd. 02) ----------
const all = PV.store.allPassages();
eq('corpus V05 : 700 passages', all.length, 700);
const ids = all.map((p) => p.id);
eq('corpus V05 : identifiants uniques', new Set(ids).size, 700);
ok('corpus V05 : identifiants PV26', ids.every((id) => /^PV26-\\d{4}$/.test(id)));
eq('corpus V05 : 500 anciens identifiants appariés', all.filter((p) => p.legacyId).length, 500);
ok('corpus V05 : extrait contigu à la source', all.every((p) => p.excerpt && p.text.slice(p.extract.start, p.extract.end) === p.excerpt));
ok('corpus V05 : un seul soulignement correct par correction', all.every((p) => {
  const m = p.correction.match(/<u>([\\s\\S]*?)<\\/u>/g) || [];
  return m.length === 1 && m[0].replace(/<\\/?u>/g, '') === p.excerpt;
}));
ok('corpus V05 : quatre niveaux présents', [1, 2, 3, 4].every((l) => all.some((p) => p.level === l)));
eq('corpus V05 : dictée publiée', all.filter((p) => p.modes.dictee).length, 562);
eq('corpus V05 : référence publiée', all.filter((p) => p.modes.reference).length, 508);
eq('corpus V05 : mots publiés', all.filter((p) => p.modes.mots).length, 561);
eq('corpus V05 : N4 réellement actif (alerte)', all.filter((p) => p.level === 4 && p.modes.dictee).length, 3);
ok('corpus V05 : les passages en revue ne sont pas publiés', all.every((p) =>
  p.status.dictee === 'PUBLIABLE' || p.modes.dictee === false));
ok('corpus V05 : référence = 5 options réelles et distinctes', all.filter((p) => p.modes.reference).every((p) => {
  const ro = p.refOptions;
  if (!ro) return false;
  const five = (a) => Array.isArray(a) && a.length === 5 && new Set(a.map(String)).size === 5;
  return five(ro.books) && five(ro.chapters) && five(ro.verses)
    && ro.books.map(String).includes(String(ro.book))
    && ro.chapters.map(String).includes(String(ro.chapter))
    && ro.verses.map(String).includes(String(ro.verse));
}));
ok('corpus V05 : mots = 10 propositions et clés dans l\\'extrait', all.filter((p) => p.modes.mots).every((p) => {
  const md = p.motsData;
  if (!md || md.options.length !== 10 || new Set(md.options).size !== 10) return false;
  const norm = (t) => PV.util.normalizeText(t);
  const ex = norm(p.excerpt);
  let pos = -1;
  return md.keys.slice(0, 5).every((k) => {
    const at = ex.indexOf(norm(k), pos + 1);
    if (at < 0) return false;
    pos = at;
    return md.options.includes(k);
  });
}));

"""

ENRICH = """// ---------- Parcours : seuils cumulés et deux voies ----------
vm.runInContext(read('assets/js/engine/tribes.js'), sandbox, { filename: 'tribes.js' });
const T = sandbox.PV.tribes;
eq('tribus : 12 paliers, Juda dernier', [T.TRIBES.length, T.TRIBES[11].name], [12, 'Juda']);
eq('tribus : ordre figé', T.TRIBES.map((t) => t.name), ['Ruben', 'Siméon', 'Lévi', 'Benjamin', 'Gad', 'Aser', 'Nephtali', 'Issacar', 'Zabulon', 'Dan', 'Joseph', 'Juda']);
eq('tribus : seuils de fin validés', T.TRIBES.map((t) => t.end), [12, 26, 42, 59, 78, 100, 126, 157, 194, 238, 290, 342]);
eq('tribus : entrées cumulées', [T.TRIBES[0].entry, T.TRIBES[1].entry, T.TRIBES[11].entry], [0, 12, 290]);
eq('tribu pour 0/11/12/342', [T.tribeForBalance(0), T.tribeForBalance(11), T.tribeForBalance(12), T.tribeForBalance(342)], [0, 0, 1, 11]);
eq('barème : statut non validé', T.STAR_SCALE.status, 'À VALIDER');
eq('bonus désactivé', T.bonusStars(3, 2), 0);
const promo = T.applyGame({ balance: 9 }, { score100: 100 });
eq('franchissement : 9 + 3 = 12 → Siméon', [promo.balance, promo.tribeIndex, promo.promotion.tribe], [12, 1, 'Siméon']);
const noPromo = T.applyGame({ balance: 8 }, { score100: 100 });
eq('pas de franchissement sous le seuil', [noPromo.balance, noPromo.tribeIndex], [11, 0]);
const noDrop = T.applyGame({ balance: 300 }, { score100: 0 });
eq('aucune rétrogradation activée', [noDrop.tribeIndex, noDrop.demotion.happened], [11, false]);
const prog = T.progressToNext({ balance: 6, tribeIndex: 0 });
eq('progression vers la fin de Ruben', [prog.remaining, prog.end], [6, 12]);

// ---------- Deux voies indépendantes + preuves ----------
PV.store.applyTribes({ balance: 30, tribeIndex: 2, maxTribe: 2, stars: 1, bonus: 0, at: Date.now() }, null, 'motsref');
eq('voies : Dictée inchangée', PV.store.tribesState('dictee').balance, 0);
eq('voies : Mots & référence à 30', PV.store.tribesState('motsref').balance, 30);
const ev1 = PV.store.addEvidence({ passageId: 'PV26-0001', kind: 'recitation', at: Date.now() });
const ev2 = PV.store.addEvidence({ passageId: 'PV26-0001', kind: 'recitation', at: Date.now() + 1000 });
ok('preuve : une seule par jour', ev1.added === true && ev2.added === false);
const d0 = Date.now() - 20 * 86400000;
PV.store.addEvidence({ passageId: 'PV26-0002', kind: 'recitation', at: d0 });
PV.store.addEvidence({ passageId: 'PV26-0002', kind: 'recitation', at: d0 + 3 * 86400000 });
const ev3 = PV.store.addEvidence({ passageId: 'PV26-0002', kind: 'recitation', at: d0 + 10 * 86400000 });
eq('preuve : trois jours sur dix → Ancré', ev3.seal.seal, 'ancre');

// ---------- Distribution et éligibilité ----------
const wFacile = PV.sessionEngine.weightsFor('solo', 'facile');
ok('distribution : somme des probabilités = 1', Math.abs(wFacile.reduce((a, b) => a + b, 0) - 1) < 1e-9);
eq('distribution : solo facile 70/30/0/0', wFacile.map((x) => Math.round(x * 100)), [70, 30, 0, 0]);
eq('distribution : solo maîtrise 10/20/45/25', PV.sessionEngine.weightsFor('solo', 'maitrise').map((x) => Math.round(x * 100)), [10, 20, 45, 25]);
eq('matrice Juda : 0/0/20/80', T.MATRIX[11], [0, 0, 20, 80]);
const q4 = PV.sessionEngine.pickQuestions(all, 3, { seed: 3, weights: [0, 0, 0, 1] });
ok('distribution : tirage niveau 4', q4.length === 3 && q4.every((q) => q.passageLevel === 4));
const textSess = PV.sessionEngine.build({ mode: 'solo', level: 'moyen', questionsPerPlayer: 5, rounds: 1, seed: 2, gameMode: 'text', track: 'motsref' });
ok('jeu sans dictée : formats mots/blocs alternés', textSess.turns.every((t, i) => t.question.kind === (i % 2 === 0 ? 'mots' : 'blocs')));
ok('jeu sans dictée : passages publiés pour le mode', textSess.turns.every((t) => {
  const p = PV.store.getPassage(t.question.passageId);
  return t.question.kind === 'mots' ? p.modes.mots : p.modes.reference;
}));
const voiceSess = PV.sessionEngine.build({ mode: 'solo', level: 'moyen', questionsPerPlayer: 5, rounds: 1, seed: 2, track: 'dictee' });
ok('jeu vocal : aucun format sans dictée', voiceSess.turns.every((t) => t.question.kind === null));
ok('jeu vocal : modes publiés', voiceSess.turns.every((t) => {
  const p = PV.store.getPassage(t.question.passageId);
  return t.question.type === 'recitation' ? p.modes.dictee : p.modes.reference;
}));

"""

new = src[:i0] + CORPUS + src[i1:i2] + ENRICH + src[i3:]
io.open(PATH, "w", encoding="utf-8").write(new)
print("test.mjs mis à jour", len(new), "octets")
