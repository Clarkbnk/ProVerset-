/* PRO VERSETS+ — jeux de connaissance (addendum v2)
   A. Les mots du verset : 10 propositions, 3/4/5 mots à retrouver dans l'ordre.
   B. Retrouver la référence : trois blocs de cinq (livre, chapitre, verset), fautes cumulées. */
(function (PV) {
  'use strict';
  const { h, icon, clamp, rng, normalizeText, plural } = PV.util;
  const { toast } = PV.ui;

  const CHAPTERS = {
    'Genèse': 50, 'Exode': 40, 'Lévitique': 27, 'Nombres': 36, 'Deutéronome': 34, 'Josué': 24,
    'Juges': 21, 'Ruth': 4, '1 Samuel': 31, '2 Samuel': 24, '1 Rois': 22, '2 Rois': 25,
    '1 Chroniques': 29, '2 Chroniques': 36, 'Esdras': 10, 'Néhémie': 13, 'Esther': 10, 'Job': 42,
    'Psaumes': 150, 'Proverbes': 31, 'Ecclésiaste': 12, 'Cantique des Cantiques': 8, 'Ésaïe': 66,
    'Jérémie': 52, 'Lamentations': 5, 'Ézéchiel': 48, 'Daniel': 12, 'Osée': 14, 'Joël': 3,
    'Amos': 9, 'Abdias': 1, 'Jonas': 4, 'Michée': 7, 'Nahum': 3, 'Habacuc': 3, 'Sophonie': 3,
    'Aggée': 2, 'Zacharie': 14, 'Malachie': 4, 'Matthieu': 28, 'Marc': 16, 'Luc': 24, 'Jean': 21,
    'Actes des Apôtres': 28, 'Romains': 16, '1 Corinthiens': 16, '2 Corinthiens': 13, 'Galates': 6,
    'Éphésiens': 6, 'Philippiens': 4, 'Colossiens': 4, '1 Thessaloniciens': 5, '2 Thessaloniciens': 3,
    '1 Timothée': 6, '2 Timothée': 4, 'Tite': 3, 'Philémon': 1, 'Hébreux': 13, 'Jacques': 5,
    '1 Pierre': 5, '2 Pierre': 3, '1 Jean': 5, '2 Jean': 1, '3 Jean': 1, 'Jude': 1, 'Apocalypse': 22
  };

  const STOP = new Set(['le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'et', 'ou', 'que', 'qui', 'quoi',
    'il', 'elle', 'ils', 'elles', 'je', 'tu', 'nous', 'vous', 'on', 'ne', 'pas', 'plus', 'se', 'sa', 'son',
    'ses', 'ce', 'cette', 'ces', 'à', 'au', 'aux', 'en', 'dans', 'sur', 'pour', 'par', 'avec', 'est', 'sont',
    'a', 'ont', 'car', 'mais', 'si', 'comme', 'tout', 'tous', 'toute', 'toutes', 'lui', 'leur', 'leurs', 'y']);

  const state = {
    mode: null,        // 'mots' | 'blocs'
    level: 'moyen',
    queue: [],
    index: 0,
    scores: [],
    // mots
    passage: null, targets: [], options: [], picked: [], validated: false, correctCount: 0,
    // blocs
    block: 0, faults: 0, guess: { book: null, chapter: null, verse: null }, blockOptions: [], blockDone: false
  };

  /* ---------- Sélection des passages ---------- */
  function poolForLevel(level) {
    const levels = level === 'facile' ? [1, 1, 2] : level === 'pro' ? [3, 4, 4] : [2, 2, 3];
    const all = PV.store.allPassages();
    const pool = all.filter((p) => levels.includes(p.level));
    return pool.length ? pool : all;
  }

  function drawQueue(level, n) {
    const pool = poolForLevel(level).slice().sort((a, b) => a.rank - b.rank).slice(0, 240);
    const out = [];
    const used = new Set();
    const rand = rng(Date.now());
    while (out.length < n && used.size < pool.length) {
      const idx = Math.floor(rand() * pool.length);
      const p = pool[idx];
      if (used.has(p.id)) continue;
      used.add(p.id);
      out.push(p);
    }
    return out;
  }

  function recordAttempt(passage, type, score, detail) {
    PV.store.addAttempt({
      passageId: passage.id,
      type,
      level: state.level,
      score: clamp(score, 0, 10),
      fidelity: Math.round((score / 10) * 100),
      transcript: '',
      expected: type === 'reference' ? passage.ref : passage.text,
      source: 'defi',
      detail: detail || {}
    });
  }

  /* ---------- A. Les mots du verset ---------- */
  function startWords(level) {
    state.mode = 'mots';
    state.level = level || 'moyen';
    state.queue = drawQueue(state.level, 5);
    state.index = 0;
    state.scores = [];
    setupWordQuestion();
    PV.router.go('/defi/mots');
  }

  function distinctiveWords(text) {
    return text.split(/[^\p{L}\p{N}’'-]+/u)
      .map((w) => w.replace(/^[’'-]+|[’'-]+$/g, ''))
      .filter((w) => w.length >= 4 && !STOP.has(w.toLowerCase()));
  }

  function setupWordQuestion() {
    const p = state.queue[state.index];
    state.passage = p;
    state.validated = false;
    state.picked = [];
    state.correctCount = 0;
    const need = state.level === 'facile' ? 3 : state.level === 'pro' ? 5 : 4;
    const source = p.extract && p.extract.end > p.extract.start ? p.text.slice(p.extract.start, p.extract.end) : p.text;
    let words = distinctiveWords(source);
    if (words.length < need) words = words.concat(distinctiveWords(p.text));
    // dédoublonne en conservant l'ordre
    const seen = new Set();
    const targets = [];
    for (const w of words) {
      const k = w.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      targets.push(w);
      if (targets.length >= need) break;
    }
    state.targets = targets;
    state.need = targets.length;

    // intrus issus d'autres passages — jamais un mot déjà présent dans le passage affiché
    const usedLower = new Set(targets.map((w) => w.toLowerCase()));
    const passageNorm = normalizeText(p.text);
    const intruders = [];
    const others = PV.store.allPassages().filter((x) => x.id !== p.id);
    let k = 0;
    while (intruders.length < 10 - targets.length && k < 600) {
      const other = others[Math.floor(Math.random() * others.length)];
      const cand = (other.keywords || []).concat(distinctiveWords(other.text.slice(0, 80)));
      const w = cand[Math.floor(Math.random() * Math.max(1, cand.length))];
      k++;
      if (!w || w.length < 4 || STOP.has(w.toLowerCase()) || usedLower.has(w.toLowerCase())) continue;
      if (passageNorm.includes(normalizeText(w))) continue;
      usedLower.add(w.toLowerCase());
      intruders.push(w);
    }
    const options = targets.concat(intruders).map((w) => ({ w, correct: targets.includes(w) }));
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    state.options = options;
  }

  function pickWord(i) {
    if (state.validated) return;
    const opt = state.options[i];
    if (!opt || opt.used) return;
    if (state.picked.length >= state.need) return;
    opt.used = true;
    state.picked.push({ i, w: opt.w });
    renderMots();
  }

  function undoWord() {
    if (state.validated) return;
    const last = state.picked.pop();
    if (last) state.options[last.i].used = false;
    renderMots();
  }

  function validateWords() {
    if (state.picked.length < state.need) { toast('Choisissez ' + state.need + ' mots.'); return; }
    let correct = 0;
    state.picked.forEach((pick, idx) => {
      if (normalizeText(pick.w) === normalizeText(state.targets[idx])) correct++;
    });
    state.correctCount = correct;
    state.validated = true;
    const score = Math.round((correct / state.need) * 10);
    state.scores.push(score);
    recordAttempt(state.passage, 'recitation', score, {
      game: 'mots', correct, total: state.need, level: state.level
    });
    renderMots();
  }

  function renderMots() {
    PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);
    view.classList.add('bleed');
    const p = state.passage;
    const total = 5;
    const answered = state.scores.length;
    const correct = state.validated ? state.correctCount : 0;

    const arena = h('div', { class: 'arena rank-arena', style: { justifyContent: 'flex-start' } },
      h('header', { class: 'arena-top' },
        h('button', { class: 'orb-btn', 'aria-label': 'Quitter', onclick: quit }, h('span', { html: icon('close') })),
        PV.ui.lockup({ small: true }),
        h('span', { class: 'q-badge' }, `Question ${Math.min(answered + 1, total)} / ${total}`)
      ),
      h('div', { class: 'game-head' },
        h('span', { class: 'badge plain' }, icon('sparkle'), 'Les mots du verset'),
        h('span', { class: 'tiny dim' }, `${p.ref} · Niv. ${p.level}`)
      ),
      h('div', { class: 'game-prompt' }, 'Vous avez le passage en mémoire ?'),
      h('div', { class: 'game-sub' },
        `Si oui, donnez les ${state.need} mots clés du passage, dans l’ordre exact.`),
      h('div', { class: 'answer-zone' },
        state.picked.length
          ? state.picked.map((pick, idx) => {
              const ok = state.validated && normalizeText(pick.w) === normalizeText(state.targets[idx]);
              return h('span', { class: 'word-chip' + (state.validated ? (ok ? ' ok' : ' bad') : '') }, pick.w);
            })
          : h('span', { class: 'tiny dim' }, 'Touchez les mots, dans l’ordre du passage…')
      ),
      h('div', { class: 'word-grid' },
        state.options.map((opt, i) => h('button', {
          class: 'word-btn' + (opt.used ? ' used' : '') + (state.validated && !opt.correct ? ' intruder' : '') + (state.validated && opt.correct ? ' truth' : ''),
          disabled: state.validated || opt.used,
          onclick: () => pickWord(i)
        }, opt.w))
      ),
      state.validated
        ? h('div', { class: 'game-feedback' + (correct === state.need ? ' good' : '') },
            h('div', { class: 'title' }, correct === state.need ? 'Parfait !' : `${correct} / ${state.need} mots corrects`),
            h('div', { class: 'verse' }, PV.ui.verseWithExtract(p, { class: 'verse-text' })))
        : null,
      h('div', { class: 'game-actions' },
        !state.validated
          ? [
              h('button', { class: 'btn btn-ghost', onclick: undoWord, disabled: !state.picked.length }, icon('refresh'), 'Annuler'),
              h('button', { class: 'btn btn-primary', onclick: validateWords, disabled: state.picked.length < state.need }, 'Vérifier')
            ]
          : h('button', { class: 'btn btn-primary btn-block', onclick: nextQuestion }, answered >= total ? 'Voir la synthèse' : 'Suivant', icon('arrowRight'))
      ),
      h('p', { class: 'game-mention' }, 'pas d’ia, nourrissez votre intelligence et que Dieu vous bénisse · © bnk+')
    );
    view.appendChild(arena);
    if (answered >= total && state.validated) { /* synthèse au clic */ }
  }

  /* ---------- B. Retrouver la référence ---------- */
  function startBlocks(level) {
    state.mode = 'blocs';
    state.level = level || 'moyen';
    state.queue = drawQueue(state.level, 5);
    state.index = 0;
    state.scores = [];
    setupBlockQuestion();
    PV.router.go('/defi/blocs');
  }

  function sample(arr, n) {
    const out = [];
    const copy = arr.slice();
    for (let i = 0; i < n && copy.length; i++) {
      const j = Math.floor(Math.random() * copy.length);
      out.push(copy.splice(j, 1)[0]);
    }
    return out;
  }

  function setupBlockQuestion() {
    const p = state.queue[state.index];
    state.passage = p;
    state.block = 0;
    state.faults = 0;
    state.guess = { book: null, chapter: null, verse: null };
    state.blockDone = false;
    buildBlockOptions();
  }

  function buildBlockOptions() {
    const p = state.passage;
    const books = PV.scoring.BOOK_ORDER;
    if (state.block === 0) {
      const others = books.filter((b) => b !== p.book);
      state.blockOptions = sample([p.book].concat(sample(others, 4)), 5);
    } else if (state.block === 1) {
      const max = CHAPTERS[p.book] || Math.max(p.chapter + 3, 5);
      const nums = new Set([p.chapter]);
      while (nums.size < 5) {
        const n = clamp(p.chapter + Math.floor(Math.random() * 9) - 4, 1, max);
        nums.add(n);
      }
      state.blockOptions = sample(Array.from(nums), 5);
    } else {
      const max = Math.max(p.end + 4, 6);
      const nums = new Set([p.start]);
      while (nums.size < 5) {
        const n = clamp(p.start + Math.floor(Math.random() * 9) - 4, 1, max);
        nums.add(n);
      }
      state.blockOptions = sample(Array.from(nums), 5);
    }
  }

  function chooseBlock(value) {
    if (state.blockDone) return;
    const p = state.passage;
    const expected = state.block === 0 ? p.book : state.block === 1 ? p.chapter : p.start;
    const correct = value === expected;
    if (correct) {
      if (state.block === 0) state.guess.book = value;
      if (state.block === 1) state.guess.chapter = value;
      if (state.block === 2) state.guess.verse = value;
      state.block++;
      if (state.block >= 3) finishBlocks(true);
      else { buildBlockOptions(); renderBlocs(); }
    } else {
      state.faults++;
      if (state.faults >= 3) finishBlocks(false);
      else { buildBlockOptions(); renderBlocs(); }
    }
  }

  function finishBlocks(success) {
    state.blockDone = true;
    const score = success ? Math.max(4, 10 - state.faults * 2) : 0;
    state.scores.push(score);
    recordAttempt(state.passage, 'reference', score, {
      game: 'blocs', faults: state.faults, success, level: state.level
    });
    renderBlocs();
  }

  function renderBlocs() {
    PV.app.hideHeader();
    const view = document.getElementById('view');
    PV.util.clear(view);
    view.classList.add('bleed');
    const p = state.passage;
    const total = 5;
    const answered = state.scores.length;

    const progress = [
      state.guess.book || '?',
      state.guess.chapter || '?',
      state.guess.verse || '?'
    ];

    const done = state.blockDone;
    const lastScore = state.scores[state.scores.length - 1];

    const arena = h('div', { class: 'arena rank-arena', style: { justifyContent: 'flex-start' } },
      h('header', { class: 'arena-top' },
        h('button', { class: 'orb-btn', 'aria-label': 'Quitter', onclick: quit }, h('span', { html: icon('close') })),
        PV.ui.lockup({ small: true }),
        h('span', { class: 'q-badge' }, `Question ${Math.min(answered + (done ? 0 : 1), total)} / ${total}`)
      ),
      h('div', { class: 'game-head' },
        h('span', { class: 'badge plain' }, icon('book'), 'Retrouver la référence'),
        h('span', { class: 'tiny dim' }, `Niv. ${p.level}`)
      ),
      h('div', { class: 'verse-plate', style: { marginTop: '8px' } },
        h('p', null, '« ', PV.ui.verseWithExtract(p, { class: 'inline-verse', tag: 'span' }), ' »')),
      h('div', { class: 'game-prompt' }, 'Vous avez la référence en mémoire ?'),
      h('div', { class: 'game-sub' }, 'Si oui, retrouvez le livre, puis le chapitre, puis le verset.'),
      h('div', { class: 'ref-progress' },
        progress.map((seg, i) => h('span', { class: 'ref-step' + (state.guess[['book', 'chapter', 'verse'][i]] ? ' on' : '') }, String(seg)))),
      h('div', { class: 'row-between', style: { marginTop: '10px' } },
        h('span', { class: 'tiny dim' }, ['Livre', 'Chapitre', 'Verset'][state.block] ? `Bloc ${state.block + 1} : ${['le livre', 'le chapitre', 'le verset'][state.block]}` : 'Terminé'),
        h('span', { class: 'faults' }, `Fautes ${state.faults} / 3`)),
      done
        ? h('div', { class: 'game-feedback' + (lastScore >= 9 ? ' good' : '') },
            h('div', { class: 'title' }, lastScore >= 9 ? 'Référence retrouvée !' : (lastScore > 0 ? 'Presque : ' + p.ref : 'Réponse : ' + p.ref)),
            h('div', { class: 'tiny dim' }, lastScore > 0 ? `${p.ref}` : 'La manche s’arrête à trois fautes.'))
        : h('div', { class: 'block-options' },
            state.blockOptions.map((v) => h('button', {
              class: 'block-btn', onclick: () => chooseBlock(v)
            }, String(v)))),
      h('div', { class: 'game-actions' },
        done
          ? h('button', { class: 'btn btn-primary btn-block', onclick: nextQuestion }, answered >= total ? 'Voir la synthèse' : 'Suivant', icon('arrowRight'))
          : null),
      h('p', { class: 'game-mention' }, 'pas d’ia, nourrissez votre intelligence et que Dieu vous bénisse · © bnk+')
    );
    view.appendChild(arena);
  }

  /* ---------- Commun ---------- */
  function nextQuestion() {
    if (state.scores.length >= 5) { renderSummary(); return; }
    state.index = state.scores.length;
    if (state.mode === 'mots') { setupWordQuestion(); renderMots(); }
    else { setupBlockQuestion(); renderBlocs(); }
  }

  function renderSummary() {
    const avg = state.scores.length ? Math.round((state.scores.reduce((a, b) => a + b, 0) / state.scores.length) * 10) / 10 : 0;
    PV.modal.open({
      title: 'Manche terminée',
      period: state.mode === 'mots' ? 'Les mots du verset' : 'Retrouver la référence',
      body: h('div', { class: 'tc' },
        h('div', { class: 'score-hero', style: { padding: '4px 0 8px' } },
          h('div', { class: 'score', style: { fontSize: '3.2rem' } }, String(avg), h('span', { class: 'of' }, '/10')),
          h('div', { class: 'verdict' }, avg >= 9 ? 'Excellent' : avg >= 7 ? 'Bien joué' : 'À retravailler')),
        h('p', { class: 'explain' }, `${state.scores.length} questions jouées · ${state.scores.filter((s) => s >= 9).length} réussies.`)),
      footer: [
        h('button', { class: 'btn btn-ghost', onclick: () => { PV.modal.closeAll(); quit(); } }, 'Quitter'),
        h('button', {
          class: 'btn btn-primary', onclick: () => {
            PV.modal.closeAll();
            if (state.mode === 'mots') startWords(state.level); else startBlocks(state.level);
          }
        }, 'Rejouer')
      ]
    });
  }

  function quit() {
    state.queue = [];
    PV.router.go('/defi');
  }

  PV.games = { startWords, startBlocks, state };
  PV.screens = PV.screens || {};
  PV.screens.mots = () => {
    if (!state.queue.length || state.mode !== 'mots') {
      state.mode = 'mots';
      if (!['facile', 'moyen', 'pro'].includes(state.level)) state.level = 'moyen';
      state.queue = drawQueue(state.level, 5);
      state.index = 0;
      state.scores = [];
      setupWordQuestion();
    }
    renderMots();
  };
  PV.screens.blocs = () => {
    if (!state.queue.length || state.mode !== 'blocs') {
      state.mode = 'blocs';
      if (!['facile', 'moyen', 'pro'].includes(state.level)) state.level = 'moyen';
      state.queue = drawQueue(state.level, 5);
      state.index = 0;
      state.scores = [];
      setupBlockQuestion();
    }
    renderBlocs();
  };
  PV.screens.games = PV.games;
})(window.PV = window.PV || {});

