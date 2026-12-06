/* PRO VERSETS+ — notation : récitation (fidélité) et restitution de référence (/10) */
(function (PV) {
  'use strict';
  const { tokens, clamp, normalizeText } = PV.util;

  /* ---------- Alignement de séquences (LCS) ---------- */
  function lcsMatrix(a, b) {
    const n = a.length, m = b.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    return dp;
  }

  /**
   * Diff mot à mot : égal, omission (supprimé), ajout (insertion), substitution.
   * Produit des segments lisibles pour l'écran de résultat.
   */
  function diff(expectedTokens, spokenTokens) {
    const dp = lcsMatrix(expectedTokens, spokenTokens);
    let i = 0, j = 0;
    const ops = [];
    while (i < expectedTokens.length && j < spokenTokens.length) {
      if (expectedTokens[i] === spokenTokens[j]) {
        ops.push({ op: 'equal', a: expectedTokens[i] });
        i++; j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ op: 'del', a: expectedTokens[i] });
        i++;
      } else {
        ops.push({ op: 'ins', b: spokenTokens[j] });
        j++;
      }
    }
    while (i < expectedTokens.length) ops.push({ op: 'del', a: expectedTokens[i++] });
    while (j < spokenTokens.length) ops.push({ op: 'ins', b: spokenTokens[j++] });

    // Fusion omission + ajout adjacents = substitution
    const merged = [];
    for (let k = 0; k < ops.length; k++) {
      const cur = ops[k], nxt = ops[k + 1];
      if (cur.op === 'del' && nxt && nxt.op === 'ins') {
        merged.push({ op: 'rep', a: cur.a, b: nxt.b });
        k++;
      } else if (cur.op === 'ins' && nxt && nxt.op === 'del') {
        merged.push({ op: 'rep', a: nxt.a, b: cur.b });
        k++;
      } else merged.push(cur);
    }
    return merged;
  }

  function countOps(ops) {
    let omissions = 0, additions = 0, substitutions = 0, exact = 0;
    for (const o of ops) {
      if (o.op === 'del') omissions++;
      else if (o.op === 'ins') additions++;
      else if (o.op === 'rep') substitutions++;
      else exact++;
    }
    return { omissions, additions, substitutions, exact };
  }

  const LEVEL_LABEL = { facile: 'Facile', moyen: 'Moyen', maitrise: 'Maîtrise', pro: 'Pro' };
  const LEVEL_TO_N = { facile: 1, moyen: 2, maitrise: 3, pro: 4 };
  const N_TO_LEVEL = { 1: 'facile', 2: 'moyen', 3: 'maitrise', 4: 'pro' };
  const RECITATION_WEIGHTS = {
    facile: { coverage: 0.6, precision: 0.4, subPenalty: 0.01, omissionPenalty: 0.01 },
    moyen: { coverage: 0.75, precision: 0.25, subPenalty: 0.04, omissionPenalty: 0.02 },
    pro: { coverage: 0.85, precision: 0.15, subPenalty: 0.08, omissionPenalty: 0.04 }
  };

  /**
   * Note de récitation /10.
   * @param {object} opts {expected, transcript, level, durationMs, confidence}
   */
  function scoreRecitation(opts) {
    const level = LEVEL_LABEL[opts.level] ? opts.level : 'moyen';
    const expectedTokens = tokens(opts.expected);
    const spokenTokens = tokens(opts.transcript);
    const ops = diff(expectedTokens, spokenTokens);
    const c = countOps(ops);
    const L = c.exact;
    const coverage = expectedTokens.length ? L / expectedTokens.length : 0;
    const precision = spokenTokens.length ? L / spokenTokens.length : 0;
    const w = RECITATION_WEIGHTS[level];

    const uncertain = typeof opts.confidence === 'number' && opts.confidence < 0.5;
    let value = coverage * w.coverage + precision * w.precision;

    // Les problèmes de reconnaissance/élocution ne doivent pas produire de sanction automatique.
    if (!uncertain && spokenTokens.length > 0) {
      value -= c.substitutions * w.subPenalty + c.omissions * w.omissionPenalty;
    }
    if (!spokenTokens.length) value = 0;

    // Fluidité : débit très lent = hésitation (jamais sous 0,5 point de pénalité)
    let fluidity = 1;
    if (opts.durationMs && spokenTokens.length > 4) {
      const wpm = spokenTokens.length / (opts.durationMs / 60000);
      if (wpm < 45) fluidity = 0.96;
      else if (wpm > 260) fluidity = 0.98;
    }
    value *= fluidity;

    value = clamp(value, 0, 1);
    let score = Math.round(value * 10);
    if (spokenTokens.length && score === 0) score = 1;
    if (uncertain) score = clamp(score, 0, 10);

    return {
      type: 'recitation',
      level,
      score,
      max: 10,
      fidelity: Math.round((coverage * 0.8 + precision * 0.2) * 100),
      coverage: Math.round(coverage * 100),
      precision: Math.round(precision * 100),
      counts: c,
      ops,
      uncertain,
      transcript: opts.transcript || '',
      expected: opts.expected || ''
    };
  }

  /* ---------- Référence vocale : livre → chapitre → verset initial → verset final ---------- */
  const NUM_WORDS = {
    un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
    onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, dixSept: 17,
    'dix-sept': 17, 'dix-huit': 18, 'dix-neuf': 19, vingt: 20, trente: 30, quarante: 40, cinquante: 50,
    soixante: 60, cent: 100
  };

  const ALIASES = {
    'genese': 'Genèse', 'gn': 'Genèse', 'exode': 'Exode', 'ex': 'Exode', 'levitique': 'Lévitique', 'lv': 'Lévitique',
    'nombres': 'Nombres', 'nb': 'Nombres', 'deuteronome': 'Deutéronome', 'dt': 'Deutéronome',
    'josue': 'Josué', 'jos': 'Josué', 'juges': 'Juges', 'jg': 'Juges', 'ruth': 'Ruth', 'rt': 'Ruth',
    '1 samuel': '1 Samuel', '1samuel': '1 Samuel', '1 sa': '1 Samuel', '2 samuel': '2 Samuel', '2samuel': '2 Samuel',
    '1 rois': '1 Rois', '1rois': '1 Rois', '2 rois': '2 Rois', '2rois': '2 Rois',
    '1 chroniques': '1 Chroniques', '2 chroniques': '2 Chroniques', 'esdras': 'Esdras', 'nehemie': 'Néhémie',
    'esther': 'Esther', 'job': 'Job', 'psaume': 'Psaumes', 'psaumes': 'Psaumes', 'ps': 'Psaumes',
    'proverbes': 'Proverbes', 'pr': 'Proverbes', 'ecclesiaste': 'Ecclésiaste', 'eccl': 'Ecclésiaste',
    'cantique': 'Cantique des Cantiques', 'cantiques': 'Cantique des Cantiques',
    'esaie': 'Ésaïe', 'es': 'Ésaïe', 'isaie': 'Ésaïe', 'jeremie': 'Jérémie', 'jr': 'Jérémie',
    'lamentations': 'Lamentations', 'ezechiel': 'Ézéchiel', 'ez': 'Ézéchiel', 'daniel': 'Daniel', 'dn': 'Daniel',
    'osee': 'Osée', 'joel': 'Joël', 'amos': 'Amos', 'abdias': 'Abdias', 'jonas': 'Jonas', 'michee': 'Michée',
    'nahum': 'Nahum', 'habacuc': 'Habacuc', 'sophonie': 'Sophonie', 'aggee': 'Aggée', 'zacharie': 'Zacharie',
    'malachie': 'Malachie', 'matthieu': 'Matthieu', 'mt': 'Matthieu', 'marc': 'Marc', 'mc': 'Marc',
    'luc': 'Luc', 'lc': 'Luc', 'jean': 'Jean', 'jn': 'Jean', 'actes': 'Actes', 'actes des apotres': 'Actes',
    'romains': 'Romains', 'rm': 'Romains', 'rom': 'Romains',
    '1 corinthiens': '1 Corinthiens', '1corinthiens': '1 Corinthiens', '1 co': '1 Corinthiens', '1co': '1 Corinthiens',
    '2 corinthiens': '2 Corinthiens', '2corinthiens': '2 Corinthiens', '2 co': '2 Corinthiens', '2co': '2 Corinthiens',
    'galates': 'Galates', 'ga': 'Galates', 'ephesiens': 'Éphésiens', 'ep': 'Éphésiens', 'philippiens': 'Philippiens',
    'ph': 'Philippiens', 'colossiens': 'Colossiens', 'col': 'Colossiens',
    '1 thessaloniciens': '1 Thessaloniciens', '2 thessaloniciens': '2 Thessaloniciens',
    '1 timothee': '1 Timothée', '2 timothee': '2 Timothée', 'tite': 'Tite', 'philemon': 'Philémon',
    'hebreux': 'Hébreux', 'he': 'Hébreux', 'hb': 'Hébreux', 'jacques': 'Jacques', 'jc': 'Jacques', 'jas': 'Jacques',
    '1 pierre': '1 Pierre', '1pierre': '1 Pierre', '2 pierre': '2 Pierre', '2pierre': '2 Pierre',
    '1 jean': '1 Jean', '1jean': '1 Jean', '2 jean': '2 Jean', '2jean': '2 Jean', '3 jean': '3 Jean', '3jean': '3 Jean',
    'jude': 'Jude', 'apocalypse': 'Apocalypse', 'ap': 'Apocalypse'
  };

  const BOOK_ORDER = [
    'Genèse', 'Exode', 'Lévitique', 'Nombres', 'Deutéronome', 'Josué', 'Juges', 'Ruth', '1 Samuel', '2 Samuel',
    '1 Rois', '2 Rois', '1 Chroniques', '2 Chroniques', 'Esdras', 'Néhémie', 'Esther', 'Job', 'Psaumes', 'Proverbes',
    'Ecclésiaste', 'Cantique des Cantiques', 'Ésaïe', 'Jérémie', 'Lamentations', 'Ézéchiel', 'Daniel', 'Osée', 'Joël',
    'Amos', 'Abdias', 'Jonas', 'Michée', 'Nahum', 'Habacuc', 'Sophonie', 'Aggée', 'Zacharie', 'Malachie', 'Matthieu',
    'Marc', 'Luc', 'Jean', 'Actes', 'Romains', '1 Corinthiens', '2 Corinthiens', 'Galates', 'Éphésiens', 'Philippiens',
    'Colossiens', '1 Thessaloniciens', '2 Thessaloniciens', '1 Timothée', '2 Timothée', 'Tite', 'Philémon', 'Hébreux',
    'Jacques', '1 Pierre', '2 Pierre', '1 Jean', '2 Jean', '3 Jean', 'Jude', 'Apocalypse'
  ];

  const OT = new Set(BOOK_ORDER.slice(0, 39));

  function testamentOf(book) { return OT.has(book) ? 'AT' : 'NT'; }

  function bookFromText(text) {
    const norm = normalizeText(text);
    // Alias les plus longs d'abord pour éviter « 1 jean » capté comme « jean »
    const keys = Object.keys(ALIASES).sort((a, b) => b.length - a.length);
    for (const k of keys) {
      const kn = normalizeText(k);
      const re = new RegExp(`(^|\\s)${kn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`);
      const m = norm.match(re);
      if (m) {
        return { book: ALIASES[k], raw: text.slice(m.index, m.index + m[0].length).trim() };
      }
    }
    return { book: null, raw: null };
  }

  function numbersIn(norm) {
    const out = [];
    const re = /(\d+)/g;
    let m;
    while ((m = re.exec(norm))) out.push({ value: parseInt(m[1], 10), index: m.index });
    if (out.length) return out;

    // Nombres dits en toutes lettres (« vingt et un », « dix-sept », « trois »)
    const words = norm.split(' ');
    let cur = null;
    const flush = () => { if (cur !== null) out.push({ value: cur, index: 0 }); cur = null; };
    for (const w of words) {
      if (w === 'et') continue;
      const v = NUM_WORDS[w];
      if (v === undefined) { flush(); continue; }
      if (cur === null) cur = v;
      else if (cur >= 20 && cur % 10 === 0 && v < 10) cur += v;
      else { flush(); cur = v; }
    }
    flush();
    return out;
  }

  /** Analyse d'une référence prononcée. Ne complète jamais un livre inconnu. */
  function parseReference(transcript) {
    // Ordinaux parlés : « premier Jean » → « 1 Jean », « deuxième Pierre » → « 2 Pierre »
    const ordinals = {
      premier: '1', premiere: '1', '1er': '1', '1ere': '1',
      deuxieme: '2', second: '2', seconde: '2', '2eme': '2',
      troisieme: '3', '3eme': '3'
    };
    const prepared = normalizeText(transcript)
      .split(' ')
      .map((w) => ordinals[w] || w)
      .join(' ');
    const norm = prepared;
    const b = bookFromText(norm);
    let rest = norm;
    if (b.raw) rest = norm.replace(normalizeText(b.raw), ' ');
    const nums = numbersIn(rest).map((n) => n.value);
    const result = {
      book: b.book,
      bookRaw: b.raw,
      chapter: null,
      start: null,
      end: null,
      unknownBook: !b.book && !!norm
    };
    if (nums.length === 1) {
      result.chapter = nums[0];
    } else if (nums.length >= 2) {
      result.chapter = nums[0];
      result.start = nums[1];
      result.end = nums.length >= 3 ? nums[2] : nums[1];
    }
    // « verset 16 » sans chapitre
    const vm = norm.match(/versets?\s+(\d+)/);
    if (vm && !result.start) {
      result.start = parseInt(vm[1], 10);
      result.end = result.start;
    }
    return result;
  }

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }

  /**
   * Note de référence /10 — livre 4, chapitre 3, verset initial 2, verset final 1.
   * Facile : crédit partiel. Moyen : mauvais livre = 0. Pro : mauvais livre ou chapitre = 0.
   */
  function scoreReference(opts) {
    const expected = opts.passage; // {book, chapter, start, end}
    const parsed = opts.parsed || parseReference(opts.transcript || '');
    const level = LEVEL_LABEL[opts.level] ? opts.level : 'moyen';
    const single = expected.start === expected.end;
    const normBook = (s) => normalizeText(s || '');
    const expectedBook = normBook(expected.book);
    const givenBook = normBook(parsed.book);

    const bookExact = !!givenBook && givenBook === expectedBook;
    const bookClose = !!givenBook && !bookExact && levenshtein(givenBook, expectedBook) <= 2;
    const chapterOK = parsed.chapter === expected.chapter;
    const startOK = parsed.start === expected.start;
    const endOK = single ? startOK : parsed.end === expected.end;

    let points = { book: 0, chapter: 0, start: 0, end: 0 };

    if (bookExact) points.book = 4;
    else if (level === 'facile' && bookClose) points.book = 2;

    if (points.book > 0) {
      const chapterPoints = chapterOK ? 3 : (level === 'facile' && parsed.chapter !== null ? 1 : 0);
      points.chapter = chapterPoints;
      if (chapterOK) {
        points.start = startOK ? 2 : (level === 'facile' && parsed.start !== null ? 1 : 0);
        if (single) points.end = startOK ? 1 : 0;
        else points.end = endOK ? 1 : 0;
      }
    }

    let total = points.book + points.chapter + points.start + points.end;

    // Règles d'équité strictes
    if (level === 'moyen' && !bookExact) total = 0;
    if (level === 'pro' && (!bookExact || !chapterOK)) total = 0;

    const uncertain = typeof opts.confidence === 'number' && opts.confidence < 0.5;

    return {
      type: 'reference',
      level,
      score: clamp(total, 0, 10),
      max: 10,
      fidelity: Math.round((total / 10) * 100),
      parsed,
      expected: { book: expected.book, chapter: expected.chapter, start: expected.start, end: expected.end },
      points,
      bookExact,
      chapterOK,
      startOK,
      endOK,
      uncertain,
      transcript: opts.transcript || '',
      noInvention: !parsed.book
    };
  }

  const wordWeights = [[10],[6,4],[5,3,2],[4,3,2,1],[3,2.5,2,1.5,1]];
  function choiceScore(kind,count) {
    const weights = kind==='blocs' ? [3,3,4] : wordWeights[count-1] || [];
    const awarded = Array(weights.length).fill(null);
    // Le dixième de point évite tout écart entre le compteur, les gains et le rapport.
    let available = weights.length?100:0;
    let earned = 0;
    return {
      get earned() { return earned/10; },
      get available() { return available/10; },
      points(position) { return (awarded[position]??0)/10; },
      wrong() {
        const loss = available ? Math.max(1,Math.round(available/5)) : 0;
        available-=loss;
        return loss/10;
      },
      right(position) {
        if (!Number.isInteger(position)||position<0||position>=weights.length||awarded[position]!==null) return {gain:0,orderLoss:0};
        const remaining=weights.reduce((sum,weight,index)=>sum+(awarded[index]===null?weight:0),0);
        const gain=Math.round(available*weights[position]/remaining);
        const skipped=kind==='mots'?awarded.slice(0,position).filter(value=>value===null).length:0;
        awarded[position]=gain;
        earned+=gain;
        available-=gain;
        const orderLoss=Math.min(available,Math.min(2,skipped)*10);
        available-=orderLoss;
        return {gain:gain/10,orderLoss:orderLoss/10};
      }
    };
  }

  PV.scoring = {
    choiceScore,
    LEVEL_LABEL, LEVEL_TO_N, N_TO_LEVEL, diff, countOps, scoreRecitation, parseReference, scoreReference,
    bookFromText, testamentOf, BOOK_ORDER, ALIASES
  };
})(window.PV = window.PV || {});

