// PRO VERSETS+ — tests de logique (moteurs : scoring, maîtrise, analytique, corpus)
// Exécution : node tools/test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(ROOT, p), 'utf8');

// --- environnement minimal (pas de DOM) ---
const storage = new Map();
const sandbox = {
  console,
  Date,
  Math,
  JSON,
  Intl,
  Map,
  Set,
  Uint16Array,
  RegExp,
  String,
  Number,
  Object,
  Array,
  parseInt,
  parseFloat,
  isNaN,
  setTimeout,
  clearTimeout,
  location: { hash: '#/focus', hostname: 'localhost' },
  navigator: { language: 'fr-FR' },
  localStorage: {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, v),
    removeItem: (k) => storage.delete(k)
  },
  addEventListener() {},
  removeEventListener() {}
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

for (const f of [
  'assets/js/core/util.js',
  'assets/js/core/store.js',
  'assets/js/engine/mastery.js',
  'assets/js/engine/scoring.js',
  'assets/js/engine/analytics.js',
  'assets/js/engine/session.js',
  'assets/js/data/corpus.js',
  'assets/js/data/corpus700.js'
]) {
  vm.runInContext(read(f), sandbox, { filename: f });
}

const PV = sandbox.PV;
PV.store.load();
PV.store.setCorpus(sandbox.PV_CORPUS_V05);

let pass = 0, fail = 0;
const failures = [];
function ok(name, cond, detail) {
  if (cond) { pass++; }
  else { fail++; failures.push(`${name}${detail ? ' — ' + detail : ''}`); }
}
function eq(name, actual, expected) {
  ok(name, JSON.stringify(actual) === JSON.stringify(expected), `attendu ${JSON.stringify(expected)}, obtenu ${JSON.stringify(actual)}`);
}

// ---------- Corpus V05 (700 passages, protocole 01 éd. 02) ----------
const all = PV.store.allPassages();
eq('corpus V05 : 700 passages', all.length, 700);
const ids = all.map((p) => p.id);
eq('corpus V05 : identifiants uniques', new Set(ids).size, 700);
ok('corpus V05 : identifiants PV26', ids.every((id) => /^PV26-\d{4}$/.test(id)));
eq('corpus V05 : 500 anciens identifiants appariés', all.filter((p) => p.legacyId).length, 500);
ok('corpus V05 : extrait contigu à la source', all.every((p) => p.excerpt && p.text.slice(p.extract.start, p.extract.end) === p.excerpt));
ok('corpus V05 : un seul soulignement correct par correction', all.every((p) => {
  const m = p.correction.match(/<u>([\s\S]*?)<\/u>/g) || [];
  return m.length === 1 && m[0].replace(/<\/?u>/g, '') === p.excerpt;
}));
ok('corpus V05 : quatre niveaux présents', [1, 2, 3, 4].every((l) => all.some((p) => p.level === l)));
eq('corpus V05 : dictée publiée', all.filter((p) => p.modes.dictee).length, 562);
eq('corpus V05 : référence publiée', all.filter((p) => p.modes.reference).length, 507);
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
ok('corpus V05 : mots = 10 propositions et clés dans l\'extrait', all.filter((p) => p.modes.mots).every((p) => {
  const md = p.motsData;
  if (!md || md.options.length !== 10 || new Set(md.options).size !== 10) return false;
  if (!md.keys.every((k) => md.options.includes(k))) return false;
  const tokens = PV.util.normalizeText(p.excerpt).split(/[^a-z0-9]+/).filter(Boolean);
  let pos = -1;
  return md.keys.slice(0, 5).every((k) => {
    const kt = PV.util.normalizeText(k).split(/[^a-z0-9]+/).filter(Boolean);
    if (!kt.length) return true;
    const at = tokens.indexOf(kt[0], pos + 1);
    if (at < 0) return false;
    pos = at;
    return true;
  });
}));

// ---------- Références vocales ----------
const ref = (t) => PV.scoring.parseReference(t);
eq('référence : Jean 3:16', [ref('Jean 3:16').book, ref('Jean 3:16').chapter, ref('Jean 3:16').start], ['Jean', 3, 16]);
eq('référence : Psaume 23 verset 1', [ref('Psaume 23 verset 1').book, ref('Psaume 23 verset 1').chapter, ref('Psaume 23 verset 1').start], ['Psaumes', 23, 1]);
eq('référence : ordinaux parlés', [ref('Premier Jean chapitre quatre verset huit').book, ref('Premier Jean chapitre quatre verset huit').chapter], ['1 Jean', 4]);
eq('référence : nombres en lettres', [ref('Jean trois seize').chapter, ref('Jean trois seize').start], [3, 16]);
ok('référence : livre inconnu non inventé', ref('Zorglub 3:16').book === null);
eq('référence : plage', [ref('Romains 8 28 30').start, ref('Romains 8 28 30').end], [28, 30]);

// ---------- Barème de référence ----------
const p316 = PV.store.allPassages().find((p) => p.ref === 'Jean 3:16');
const sExact = PV.scoring.scoreReference({ passage: p316, transcript: 'Jean 3:16', level: 'moyen' });
eq('référence exacte = 10', sExact.score, 10);
const sBook = PV.scoring.scoreReference({ passage: p316, transcript: 'Marc 3:16', level: 'moyen' });
eq('moyen : mauvais livre = 0', sBook.score, 0);
const sBookFacile = PV.scoring.scoreReference({ passage: p316, transcript: 'Marc 3:16', level: 'facile' });
ok('facile : crédit partiel si livre proche', sBookFacile.score >= 0 && sBookFacile.score < 10);
const sChapitre = PV.scoring.scoreReference({ passage: p316, transcript: 'Jean 4:16', level: 'pro' });
eq('pro : mauvais chapitre = 0', sChapitre.score, 0);
const sChapitreMoyen = PV.scoring.scoreReference({ passage: p316, transcript: 'Jean 4:16', level: 'moyen' });
eq('moyen : bon livre mauvais chapitre = 4', sChapitreMoyen.score, 4);
const sVersets = PV.scoring.scoreReference({ passage: p316, transcript: 'Jean 3:17', level: 'moyen' });
eq('verset faux : 7 pts', sVersets.score, 7);
const range = PV.store.allPassages().find((p) => p.end > p.start);
ok('corpus : contient des plages de versets', !!range);
const rangeRef = `${range.book} ${range.chapter}:${range.start}-${range.end}`;
const sRange = PV.scoring.scoreReference({ passage: range, transcript: rangeRef, level: 'pro' });
eq('plage exacte = 10', sRange.score, 10);
const sRangePartiel = PV.scoring.scoreReference({ passage: range, transcript: `${range.book} ${range.chapter}:${range.start}`, level: 'moyen' });
eq('plage : verset final manquant = 9', sRangePartiel.score, 9);

// ---------- Récitation ----------
const text = 'Car Dieu a tant aimé le monde qu’il a donné son Fils unique';
eq('récitation exacte = 10', PV.scoring.scoreRecitation({ expected: text, transcript: text, level: 'pro' }).score, 10);
eq('récitation vide = 0', PV.scoring.scoreRecitation({ expected: text, transcript: '', level: 'moyen' }).score, 0);
const half = PV.scoring.scoreRecitation({ expected: text, transcript: 'Car Dieu a tant aimé le monde', level: 'moyen' });
ok('récitation partielle entre 3 et 8', half.score >= 3 && half.score <= 8, `obtenu ${half.score}`);
const swapped = PV.scoring.scoreRecitation({ expected: text, transcript: text.replace('monde', 'monde entier'), level: 'moyen' });
ok('ajout pénalisé mais note élevée', swapped.score <= 10 && swapped.score >= 8, `obtenu ${swapped.score}`);
const lowConf = PV.scoring.scoreRecitation({ expected: text, transcript: 'Car Dieu a tant aimé', level: 'moyen', confidence: 0.2 });
ok('confiance faible signalée', lowConf.uncertain === true);
const diffOps = PV.scoring.diff(PV.util.tokens('un deux trois quatre'), PV.util.tokens('un trois quatre'));
ok('diff détecte une omission', diffOps.some((o) => o.op === 'del' && o.a === 'deux'));

// ---------- Maîtrise et analytique ----------
const DAY = 86400000;
const pid = 'PV26-0001';
PV.store.state.attempts = [];
PV.store.state.evidences = [];
PV.store.state.events = [];
const proof = (passageId, at, extras = {}) => PV.store.addEvidence({ passageId, at, score: 10, autonomous: true, modality: 'voice', ...extras });
for (const days of [13, 7, 1]) PV.store.addAttempt({ passageId: pid, type: 'recitation', score: 10, at: Date.now() - days * DAY, game: 'mots' });
eq('aucun état de mémoire par les scores Mots', PV.mastery.statusOf(pid, 'recitation'), 'nouveau');
ok('preuve implicite refusée', !PV.store.addEvidence({passageId: pid, score: 0}).added);
for (const days of [15, 11, 7]) proof(pid, Date.now() - days * DAY);
eq('trois preuves en huit jours', PV.store.sealFor(pid).seal, 'maitrise_probable');
proof(pid, Date.now() - 5 * DAY);
eq('maîtrise : rappels autonomes sur dix jours', PV.mastery.statusOf(pid, 'recitation'), 'maitrise');
eq('maîtrise : compétences séparées', PV.mastery.statusOf(pid, 'reference'), 'nouveau');
ok('un événement de maîtrise est dérivé des preuves', PV.store.events.some((event) => event.type === 'mastery_gain'));
eq('compteur de maîtrise = 1', PV.mastery.masteredCountAt(Date.now()), 1);

const rangeMonth = PV.analytics.rangeFor('mois');
const kpi = PV.analytics.kpis(rangeMonth);
eq('KPI : un acquis sur 30 jours', kpi.gains, 1);
eq('KPI : net = +1', kpi.net, 1);
eq('la liste des maîtrisés explique le compteur', PV.mastery.masteredAt(Date.now()).length, kpi.masteredNow);
for (const mode of ['solo','amis','distance']) {
  eq('Dernier défi inclut le mode ' + mode,PV.analytics.sessionKind({hub:'defi',mode}),'defi');
}
eq('ancien défi sans hub',PV.analytics.sessionKind({mode:'amis'}),'defi');
eq('tribu 0 sans hub',PV.analytics.sessionKind({mode:'solo',tribe:0}),'parcours');
eq('Parcours ne remplace pas le dernier défi',PV.analytics.sessionKind({mode:'solo',hub:'parcours'}),'parcours');
eq('test de maîtrise hors défi',PV.analytics.sessionKind({mode:'solo',studyTest:true}),'test');
eq('évaluation hors défi',PV.analytics.sessionKind({mode:'engagement',hub:'defi'}),'engagement');
eq('rappel libre hors défi',PV.analytics.sessionKind({mode:'solo',hub:'avancer'}),'autre');
const series = PV.analytics.masterySeries(rangeMonth);
ok('courbe : au moins 2 points', series.length >= 2);
eq('courbe : valeur finale = 1', series[series.length - 1].value, 1);
const prev = PV.analytics.rangeFor('semaine');
ok('période précédente antérieure', prev.prevTo < prev.from);

// ---------- Session de jeu ----------
const sess = PV.sessionEngine.build({ mode: 'solo', level: 'moyen', questionsPerPlayer: 5, seed: 7 });
eq('session : 5 questions', sess.turns.length, 5);
const distribution = Array.from({length:180},(_,i)=>PV.sessionEngine.pickQuestions(all,5,{seed:971+i*17539})).flat();
const passageRatio=distribution.filter(q=>q.type==='recitation').length/distribution.length;
ok('session : environ 60 % de questions de passage',passageRatio>.54&&passageRatio<.66);
ok('session : deux formats identiques peuvent se suivre',Array.from({length:7},(_,i)=>
  PV.sessionEngine.pickQuestions(all,5,{seed:i+91})).some(questions=>questions.some((q,i)=>i&&q.type===questions[i-1].type)));
ok('session : questions sans doublon de passage', new Set(sess.turns.map((t) => t.question.passageId)).size === 5);
const multi = PV.sessionEngine.build({ mode: 'amis', level: 'moyen', playerNames: ['A', 'B'], questionsPerPlayer: 5, rounds: 1, seed: 9 });
eq('session 2 joueurs : 10 questions', multi.turns.length, 10);
eq('session 2 joueurs : 2 joueurs', multi.players.length, 2);
eq('session 2 joueurs : alternance par numéro', multi.turns.slice(0,4).map(t=>t.playerId+'/'+t.playerQuestionNo), ['p1/1','p2/1','p1/2','p2/2']);
ok('session 2 joueurs : même format et niveau à chaque numéro',multi.turns.every((t,i)=>!(i%2)||
  (t.question.type===multi.turns[i-1].question.type&&t.question.passageLevel===multi.turns[i-1].question.passageLevel)));
const four = PV.sessionEngine.build({ mode: 'amis', level: 'moyen', playerNames: ['A', 'B', 'C', 'D'], questionsPerPlayer: 3, rounds: 1, seed: 11 });
ok('session 4 joueurs : phases qualification/demis/finale', four.phases.length === 3);
const simulatedScore={score:8,fidelity:80,transcript:'',expected:''};
for(let i=0;i<12;i++)PV.sessionEngine.applyResult(four,simulatedScore,{simulated:true});
eq('demi-finales : ordre des joueurs à chaque numéro',four.phases[1].turnList.map(t=>t.playerId+'/'+t.playerQuestionNo),
  ['p1/1','p4/1','p2/1','p3/1','p1/2','p4/2','p2/2','p3/2']);
for(let i=0;i<8;i++)PV.sessionEngine.applyResult(four,simulatedScore,{simulated:true});
eq('finale : même rotation des finalistes',four.phases[2].turnList.map(t=>t.playerId+'/'+t.playerQuestionNo), ['p1/1','p2/1','p1/2','p2/2']);

// ---------- Espacement des révisions ----------
PV.store.state.flags.spacing = {};
const sp = PV.store.scheduleReview('jean-3-16', 0);
ok('espacement : prochaine révision dans le futur', sp.next > Date.now());
eq('espacement : premier palier = 1 jour', sp.days, 1);
eq('espacement : rien de dû aujourd’hui', PV.store.dueReviews(Date.now()).length, 0);
ok('espacement : dû après deux jours', PV.store.dueReviews(Date.now() + 2 * DAY).some((p) => p.ref === 'Jean 3:16'));
const sp2 = PV.store.scheduleReview('jean-3-16');
eq('espacement : palier suivant = 3 jours', sp2.days, 3);

// ---------- Niveau et série ----------
const lv = PV.analytics.playerLevel();
ok('niveau : au moins 1', lv.level >= 1 && lv.target > lv.base);
ok('série : entier positif', Number.isInteger(PV.analytics.streak()) && PV.analytics.streak() >= 0);

// ---------- Import administrateur (CSV) ----------
sandbox.PV.ui = sandbox.PV.ui || { toast: () => {} };
vm.runInContext(read('assets/js/screens/admin.js'), sandbox, { filename: 'admin.js' });
const csv = 'book;chapter;start;end;text;category;themes;keywords;difficulty\n' +
  'Jean;3;16;16;Car Dieu a tant aimé le monde, afin que quiconque croit;Salut et grâce;Amour;aimé,monde;1\n' +
  'LivreInconnu;1;1;1;Texte quelconque assez long pour passer la validation;Sagesse;Thème;mot;2\n';
const rep = sandbox.PV.screens.adminTools.parseCsv(csv);
eq('admin : une ligne valide', rep.valid.length, 1);
eq('admin : une erreur signalée', rep.errors.length, 1);
const built = sandbox.PV.screens.adminTools.buildPassages(rep.valid);
eq('admin : identifiant stable construit', built[0].id, 'jean-3-16');
eq('admin : rang recalculé', built[0].rank, 1);

// ---------- Parcours : seuils cumulés et deux voies ----------
vm.runInContext(read('assets/js/engine/tribes.js'), sandbox, { filename: 'tribes.js' });
const T = sandbox.PV.tribes;
vm.runInContext(read('assets/js/core/game-coach.js'), sandbox, { filename: 'game-coach.js' });
const Coach = sandbox.PV.gameCoach;
eq('coach : seuil de la deuxième étoile à deux points', Coach.starOpportunity(68, 1)?.gap, 2);
eq('coach : seuil hors de portée après pénalité', Coach.starOpportunity(68, 1, 4, 4.9), null);
eq('coach : seuil atteignable au dixième', Coach.starOpportunity(69.8, 1, 0, .1)?.target, 70);
eq('coach : après 90 points, aucun prochain seuil', Coach.starOpportunity(90, 1), null);
eq('coach : catégories activées par défaut', Coach.categories.every(([id]) => Coach.enabled(id)), true);
PV.store.setPref('coachCategory.time', false);
eq('coach : alerte désactivable indépendamment', Coach.enabled('time') || !Coach.enabled('stars'), false);
PV.store.setPref('coachCategory.time', true);
eq('tribus : 12 paliers, Juda dernier', [T.TRIBES.length, T.TRIBES[11].name], [12, 'Juda']);
eq('tribus : ordre figé', T.TRIBES.map((t) => t.name), ['Ruben', 'Siméon', 'Lévi', 'Benjamin', 'Gad', 'Aser', 'Nephtali', 'Issacar', 'Zabulon', 'Dan', 'Joseph', 'Juda']);
eq('tribus : seuils de fin validés', T.TRIBES.map((t) => t.end), [12, 26, 42, 59, 78, 100, 126, 157, 194, 238, 290, 342]);
eq('tribus : entrées cumulées', [T.TRIBES[0].entry, T.TRIBES[1].entry, T.TRIBES[11].entry], [0, 12, 290]);
eq('tribu pour 0/11/12/342', [T.tribeForBalance(0), T.tribeForBalance(11), T.tribeForBalance(12), T.tribeForBalance(342)], [0, 0, 1, 11]);
eq('barème validé aux seuils de Parcours', [0, 4.8, 5, 19.8, 20, 39.8, 40, 69.8, 70, 89.8, 90, 100].map(T.resultStars),
  [-2, -2, -1, -1, 0, 0, 1, 1, 2, 2, 3, 3]);
eq('bonus d’ouverture par niveau', [1, 2, 4, 5, 8, 9, 12].map(T.bonusStars), [0, 5, 5, 6, 6, 7, 7]);
const promo = T.applyGame({ balance: 9 }, { score100: 100 });
eq('franchissement : 9 + 3 + 5 → Siméon', [promo.balance, promo.tribeIndex, promo.promotion.tribe, promo.bonus], [17, 1, 'Siméon', 5]);
const noPromo = T.applyGame({ balance: 8 }, { score100: 100 });
eq('pas de franchissement sous le seuil', [noPromo.balance, noPromo.tribeIndex], [11, 0]);
const noDrop = T.applyGame(promo, { score100: 0 });
eq('premier zéro absorbé par le bonus', [noDrop.balance, noDrop.scorePenalty, noDrop.demotion.happened], [15, 2, false]);
const secondZero=T.applyGame(noDrop,{score100:0});
eq('deuxième zéro : le niveau est conservé à 13 étoiles',[secondZero.balance,secondZero.demotion.happened],[13,false]);
const drop = T.applyGame(secondZero, { score100: 0 });
eq('troisième zéro : descente vers Ruben et perte cumulée de 5', [drop.balance, drop.demotion.tribe, drop.demotion.penalty, drop.penalty, drop.maxTribe], [8, 'Ruben', 3, 5, 1]);
const returnToSimeon = T.applyGame(T.applyGame(drop, { score100: 70 }), { score100: 70 });
eq('retour à Siméon et conservation du bonus unique', [returnToSimeon.balance, returnToSimeon.tribeIndex, returnToSimeon.bonus], [12, 1, 0]);
const lowBalance = T.applyGame({ balance: 2 }, { score100: 0 });
eq('solde plancher : perte limitée aux étoiles disponibles', [lowBalance.balance, lowBalance.penalty], [0, 2]);
eq('sous 20, le barème et la descente se cumulent', [0.4,5,19.8,20].map(score100=>T.applyGame({balance:12},{score100}).balance), [7,8,8,12]);
eq('bonus +6 et +7 au franchissement des niveaux 5 et 9', [T.applyGame({balance:58},{score100:40}).balance,
  T.applyGame({balance:193},{score100:40}).balance], [65,201]);
const prog = T.progressToNext({ balance: 6, tribeIndex: 0 });
eq('progression vers la fin de Ruben', [prog.remaining, prog.end], [6, 12]);

// ---------- Deux voies indépendantes + preuves ----------
PV.store.applyTribes({ balance: 30, tribeIndex: 2, maxTribe: 2, stars: 1, bonus: 0, at: Date.now() }, null, 'motsref');
eq('voies : Dictée inchangée', PV.store.tribesState('dictee').balance, 0);
eq('voies : Mots & référence à 30', PV.store.tribesState('motsref').balance, 30);
const ev1 = PV.store.addEvidence({ score: 10, autonomous: true, modality: 'voice', passageId: 'PV26-0001', kind: 'recitation', at: Date.now() });
const ev2 = PV.store.addEvidence({ score: 10, autonomous: true, modality: 'voice', passageId: 'PV26-0001', kind: 'recitation', at: Date.now() });
ok('preuve : une seule par jour', ev1.added === true && ev2.added === false);
const d0 = Date.now() - 20 * 86400000;
PV.store.addEvidence({ score: 10, autonomous: true, modality: 'voice', passageId: 'PV26-0002', kind: 'recitation', at: d0 });
PV.store.addEvidence({ score: 10, autonomous: true, modality: 'voice', passageId: 'PV26-0002', kind: 'recitation', at: d0 + 3 * 86400000 });
const ev3 = PV.store.addEvidence({ score: 10, autonomous: true, modality: 'voice', passageId: 'PV26-0002', kind: 'recitation', at: d0 + 10 * 86400000 });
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
ok('jeu sans dictée : formats mots ou blocs',textSess.turns.every(t=>['mots','blocs'].includes(t.question.kind)));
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

// ---------- Chrono global et accueil ----------
const chrono = PV.sessionEngine.build({ mode: 'solo', level: 'moyen', questionsPerPlayer: 5, seed: 12, format: 'chrono', timerMs: 180000 });
eq('chrono : format conservé', chrono.format, 'chrono');
eq('chrono : durée conservée', chrono.timerMs, 180000);
const classic = PV.sessionEngine.build({ mode: 'solo', level: 'moyen', questionsPerPlayer: 5, seed: 12 });
eq('classique : aucune durée', [classic.format, classic.timerMs], ['classique', null]);
eq('objectif par défaut', PV.store.state.prefs.objective || 40, 40);
ok('sceaux : compteurs disponibles', typeof PV.analytics.sealCounts().ancre === 'number');

// ---------- Correctif : migration, preuves, N4 ----------
ok('migration V05 tracée', !!(PV.store.migrations && PV.store.migrations.v05));
ok('sauvegarde pré-migration disponible', !!PV.store.backupInfo());
const rest = PV.store.restoreBackup();
ok('restauration de sauvegarde testée', rest.ok === true);

// une ancienne tentative ne vaut pas maîtrise du nouvel extrait
const legacyAtt = PV.store.addAttempt({ passageId: 'PV26-0003', type: 'recitation', score: 10, level: 'moyen', at: Date.now() - 40 * 86400000 });
legacyAtt.legacy = true;
const legacyCount = PV.store.attemptsFor('PV26-0003', 'recitation').length;
ok('tentatives anciennes exclues de la maîtrise', legacyCount === 0);
ok('historique conservé avec includeLegacy', PV.store.attemptsFor('PV26-0003', 'recitation', { includeLegacy: true }).length >= 1);

// preuves : version, extrait, autonomie, modalité
PV.store.state.evidences = [];
const p1 = PV.store.getPassage('PV26-0001');
const key = PV.store.excerptKeyOf(p1);
PV.store.addEvidence({ score: 10, autonomous: true, modality: 'voice', passageId: 'PV26-0001', kind: 'recitation', at: Date.now() - 10 * 86400000, modality: 'voice', autonomous: true });
ok('preuve refusée si non autonome', PV.store.addEvidence({ score: 10, autonomous: true, modality: 'voice', passageId: 'PV26-0001', kind: 'recitation', at: Date.now() - 9 * 86400000, modality: 'voice', autonomous: false }).added === false);
ok('preuve refusée si modalité non vocale', PV.store.addEvidence({ score: 10, autonomous: true, modality: 'voice', passageId: 'PV26-0001', kind: 'recitation', at: Date.now() - 8 * 86400000, modality: 'text', autonomous: true }).added === false);
ok('extrait versionné', !!key && PV.store.evidences[0].excerptKey === key && PV.store.evidences[0].corpusVersion === 'v05-700');

// N4 : offre limitée signalée, répétitions évitées
const n4sess = PV.sessionEngine.build({ mode: 'solo', level: 'pro', questionsPerPlayer: 5, seed: 21, track: 'dictee' });
ok('N4 limité signalé', n4sess.n4Limited === true && n4sess.n4Eligible === 3);
ok('mémoire des passages récents', PV.store.recentIds().length > 0);
const before = new Set(PV.store.recentIds());
const fresh = PV.sessionEngine.build({ mode: 'solo', level: 'moyen', questionsPerPlayer: 5, seed: 22, track: 'dictee' });
ok('pas de répétition immédiate', fresh.turns.every((t) => !before.has(t.question.passageId)));

// ---------- Régressions de la recette réelle ----------
const fullMatch = PV.sessionEngine.build({mode: 'solo', gameMode: 'text', seed: 17});
for (let i=0; i<5; i++) {
  PV.sessionEngine.applyResult(fullMatch, {score: 10}, {simulated: true});
  eq('fin de série après réponse ' + (i+1), PV.sessionEngine.isTourEnd(fullMatch), i===4);
}
eq('score parfait format 100', fullMatch.players[0].score * 2, 100);
ok('format Mots/Référence en entrée normale', fullMatch.turns.every((turn) => ['mots','blocs'].includes(turn.question.kind)));
const three = PV.sessionEngine.build({mode:'amis',gameMode:'text',playerNames:['A','B','C'],seed: 9});
for (let i=0; i<9; i++) {
  const turn = PV.sessionEngine.currentTurn(three);
  PV.sessionEngine.applyResult(three, {score: turn.playerId==='p3'?10:0},{simulated:true});
}
eq('C qualifié après avoir gagné', three.phases[1].finalistIds[0], 'p3');
const duel = PV.sessionEngine.build({mode:'amis',gameMode:'text',playerNames:['A','B'],seed:8});
ok('départage conserve le jeu de choix', PV.sessionEngine.addTiebreak(duel).every((turn) => ['mots','blocs'].includes(turn.question.kind)));
ok('référence ambiguë suspendue', !PV.store.getPassage('PV26-0116').modes.reference);
const canon = JSON.parse(read('tools/ls1910_raw.json'));
const badOptions = [];
for (const passage of all.filter((entry) => entry.modes.reference)) {
  const book = canon.books[passage.bookIndex - 1];
  const chapter = book.chapters.find((entry) => entry.chapter === passage.chapter);
  const verses = new Set(chapter.verses.map((entry) => String(entry.verse)));
  if (passage.refOptions.verses.some((entry) => !verses.has(String(entry)))) badOptions.push(passage.id);
}
eq('aucun numéro de verset inexistant dans les options actives', badOptions, []);
const balance = PV.store.tribesState('motsref');
const gain = PV.tribes.applyGame(balance, {score100:100});
PV.store.applyTribes(gain, {sessionId:'recette-gain-unique'}, 'motsref');
const historySize = balance.history.length;
PV.store.applyTribes(PV.tribes.applyGame(balance, {score100:100}), {sessionId:'recette-gain-unique'}, 'motsref');
eq('application unique du résultat', balance.history.length, historySize);
eq('pas de doublon dans le solde', balance.balance, gain.balance);
PV.store.applyTribes(drop, {sessionId:'recette-perte-unique'}, 'motsref');
eq('les pénalités sont conservées dans l’historique', [balance.history.at(-1).scorePenalty, balance.history.at(-1).demotionPenalty, balance.history.at(-1).penalty], [2, 3, 5]);

const strictPro = PV.sessionEngine.build({ mode:'amis', level:'pro', gameMode:'text', rounds:1, seed:19 });
eq('groupe Pro indisponible lorsque le N4 est insuffisant', [strictPro.insufficient, strictPro.turns.length], [true, 0]);
const strictEasy = PV.sessionEngine.build({ mode:'amis', level:'facile', gameMode:'text', rounds:1, seed:20 });
ok('groupe Facile se limite à N1', strictEasy.turns.length === 10 && strictEasy.turns.every((turn) => turn.question.passageLevel === 1));
eq('aucun doublon dans un groupe', new Set(strictEasy.turns.map(({question}) => question.passageId)).size, strictEasy.turns.length);
const oneCitation = PV.sessionEngine.build({ mode:'solo', passageIds:['PV26-0004'], gameMode:'voice', questionsPerPlayer:5 });
eq('une citation ciblée donne une vraie question sans répétition', oneCitation.turns.length, 1);
eq('le compteur de la série ciblée annonce sa taille réelle', oneCitation.turns[0].playerQuestionTotal, 1);
const learningPassage = PV.store.getPassage('PV26-0004');
const initialEvidence = PV.store.evidences.length;
PV.store.recordLearning(learningPassage, 'mots_guides', true);
ok('la découverte est identifiée par l’extrait et sa version', PV.store.learned(learningPassage));
eq('les mots guidés ne créent aucune preuve', PV.store.evidences.length, initialEvidence);

const sheet=PV.scoring.choiceScore;
for(const weights of [[5,3,2],[4,3,2,1],[3,2.5,2,1.5,1]]) {
  const ledger=sheet('mots',weights.length);
  eq('mots : barème pour '+weights.length+' mots',weights.map((_,index)=>ledger.right(index).gain),weights);
  eq('mots : note parfaite pour '+weights.length+' mots',ledger.earned,10);
}
const initialError=sheet('mots',3);
eq('mots : premier faux choix enlève 20 % des points disponibles',initialError.wrong(),2);
eq('mots : les 8 points sont répartis suivant les poids',[0,1,2].map(i=>initialError.right(i).gain),[4,2.4,1.6]);
const lateError=sheet('mots',3);
lateError.right(0);lateError.wrong();
eq('mots : une erreur conserve les 5 points gagnés',[lateError.earned,lateError.available],[5,4]);
lateError.right(1);lateError.right(2);
eq('mots : un faux choix après le premier mot laisse 9 points',lateError.earned,9);
const skipped=sheet('mots',3);
eq('mots : le dernier mot trouvé trop tôt reste crédité',skipped.right(2),{gain:2,orderLoss:2});
eq('mots : le saut réduit seulement le reste',[skipped.earned,skipped.available],[2,6]);
eq('mots : un double clic ne crédite pas deux fois',skipped.right(2).gain,0);
const partialReference=sheet('blocs');
partialReference.right(0);partialReference.right(1);partialReference.wrong();partialReference.wrong();partialReference.wrong();
eq('référence : le livre et le chapitre conservent leurs 6 points',[partialReference.earned,partialReference.points(2)],[6,0]);
const perfectRef=sheet('blocs');
eq('référence : barème parfait',[0,1,2].map(i=>perfectRef.right(i).gain),[3,3,4]);

// ---------- Rapport ----------
console.log(`\n${pass} tests réussis · ${fail} échec(s)`);
if (fail) {
  console.log('\nÉchecs :');
  for (const f of failures) console.log('  ✗ ' + f);
  process.exit(1);
}
console.log('Tous les tests de logique passent.');




