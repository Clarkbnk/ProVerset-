/* PRO VERSETS+ — moteur de session de Défi : séries, manches, qualification, finale */
(function (PV) {
  'use strict';
  const { uid, rng } = PV.util;

  const MODES = {
    solo: { id: 'solo', label: 'Solo', desc: 'Série notée de questions, seul contre le barème.' },
    amis: { id: 'amis', label: 'Entre amis', desc: 'Plusieurs joueurs sur le même appareil.' },
    distance: { id: 'distance', label: 'À distance', desc: 'Salon à code, chacun son tour.' },
    engagement: { id: 'engagement', label: 'Évaluer mon engagement', desc: 'Test noté sur les passages de l’engagement.' }
  };

  /* Répartition probabiliste des niveaux de passage (addendum v2, §4).
     Valeurs validées du Protocole 01, édition 02. Somme = 100. */
  const DISTRIBUTION = {
    solo: {
      facile: [70, 30, 0, 0],
      moyen: [30, 40, 30, 0],
      maitrise: [10, 20, 45, 25],
      pro: [10, 10, 20, 60]
    },
    groupe: {
      facile: [100, 0, 0, 0],
      moyen: [0, 100, 0, 0],
      maitrise: [0, 0, 100, 0],
      pro: [0, 0, 0, 100]
    }
  };

  function weightsFor(mode, level) {
    const family = mode === 'solo' || mode === 'engagement' ? 'solo' : 'groupe';
    const key = ['facile', 'moyen', 'maitrise', 'pro'].includes(level) ? level : 'moyen';
    const w = DISTRIBUTION[family][key] || DISTRIBUTION.solo.moyen;
    const total = w.reduce((a, b) => a + b, 0) || 1;
    return w.map((x) => x / total);
  }

  /** Mode de publication exigé pour un format de question. */
  function modeKeyFor(kind) {
    return kind === 'recitation' ? 'dictee' : kind === 'mots' ? 'mots' : 'reference';
  }

  function isEligible(p, kind) {
    if (!p || !p.modes) return true;
    return !!p.modes[modeKeyFor(kind)];
  }

  /** Probabilités N1–N4 de la matrice du Parcours pour une tribu. */
  function matrixWeights(tribeIndex) {
    const meta = PV.CORPUS_META;
    const m = meta && meta.matrix && meta.matrix[tribeIndex];
    if (!m || !Array.isArray(m.dist)) return null;
    const total = m.dist.reduce((a, b) => a + (b || 0), 0) || 1;
    return m.dist.map((x) => (x || 0) / total);
  }

  function questionLevel(session, turn) {
    if (session.hub !== 'parcours' && !session.parcours) return session.level;
    return ['facile', 'moyen', 'maitrise', 'pro'][turn.question.passageLevel - 1] || session.level;
  }

  /**
   * Construit les questions : seuls les passages publiés pour le mode demandé
   * sont éligibles (Protocole 01, édition 02). La question porte sur l'extrait joué.
   */
  function pickQuestions(pool, count, opts = {}) {
    const seed=opts.seed || Date.now();
    const rand = rng(seed);
    const pickFamily=rng((seed ^ 0x9534c19b)>>>0);
    const weights = opts.weights || [1,1,1,1];
    const track = opts.track === 'motsref' ? 'motsref' : 'dictee';
    const kinds = track === 'motsref' ? ['mots', 'blocs'] : ['recitation', 'reference'];
    const recent = new Set(PV.store.recentIds?.() || []);
    const used = new Set(opts.exclude || []);
    const chosen = [];

    if (opts.studyTest) {
      const formats = track === 'motsref' ? ['mots','blocs','passage-choice'] : kinds;
      const eligible = [...new Map(pool.map(passage=>[passage.id,passage])).values()]
        .filter(passage=>formats.some(kind=>isEligible(passage,kind)));
      for (let i=eligible.length-1;i>0;i--) {
        const j=Math.floor(rand()*(i+1));
        [eligible[i],eligible[j]]=[eligible[j],eligible[i]];
      }
      return eligible.slice(0,count).map((passage,index)=>{
        const format=formats.map((_,i)=>formats[(i+index)%formats.length]).find(kind=>isEligible(passage,kind));
        return { type:['mots','recitation','passage-choice'].includes(format)?'recitation':'reference',
          kind:track==='motsref'?format:null,passageId:passage.id,passageLevel:passage.level||2,
          excerpt:passage.excerpt||passage.text||'' };
      });
    }

    function draw(kind) {
      const groups = [1,2,3,4].map((level) => pool.filter((passage) =>
        (passage.level || 2) === level && !used.has(passage.id) && isEligible(passage, kind)));
      const sum = groups.reduce((total, group, index) => total + (group.length ? weights[index] : 0), 0);
      if (!sum) return null;
      let cursor = rand() * sum;
      for (let index = 0; index < groups.length; index++) {
        const group = groups[index];
        const weight = group.length ? weights[index] : 0;
        if (!weight) continue;
        if (cursor < weight) {
          const fresh = group.filter((passage) => !recent.has(passage.id));
          const available = fresh.length ? fresh : group;
          return available[Math.floor(rand() * available.length)];
        }
        cursor -= weight;
      }
      return null;
    }

    function drawGroup(kind, size) {
      const group=[];
      while (group.length<size) {
        const passage=draw(kind);
        if (!passage) {
          for (const item of group) used.delete(item.id);
          return [];
        }
        used.add(passage.id);
        group.push(passage);
      }
      return group;
    }

    for (const size of opts.batches || Array(count).fill(1)) {
      let family=pickFamily()<.6 ? 0 : 1;
      let group=drawGroup(kinds[family],size);
      if (!group.length) {
        family=1-family;
        group=drawGroup(kinds[family],size);
      }
      if (!group.length) break;
      const kind=kinds[family];
      for (const passage of group) chosen.push({
        type:family===0?'recitation':'reference',kind:track==='motsref'?kind:null,
        passageId:passage.id,passageLevel:passage.level||2,excerpt:passage.excerpt||passage.text||''
      });
    }
    return chosen;
  }


  function defaultPlayers(mode, names) {
    if (mode === 'solo' || mode === 'engagement') return [{ id: 'p1', name: (names && names[0]) || 'Vous', score: 0 }];
    const list = (names && names.length ? names : mode === 'amis' ? ['Vous', 'Joueur 2'] : ['Vous', 'Joueur 2']);
    return list.map((n, i) => ({ id: 'p' + (i + 1), name: n || `Joueur ${i + 1}`, score: 0 }));
  }

  function buildPhases(mode, players, questionsPerPlayer, rounds) {
    const phases = [];
    if (mode === 'solo' || mode === 'engagement') {
      phases.push({ id: 'serie', name: 'Série', turns: players.map((p) => ({ playerId: p.id, count: questionsPerPlayer })) });
      return phases;
    }
    if (players.length === 2) {
      const nbRounds = rounds || 3;
      for (let r = 0; r < nbRounds; r++) {
        phases.push({
          id: 'manche' + r,
          name: `Manche ${r + 1}`,
          turns: players.map((p) => ({ playerId: p.id, count: 5 }))
        });
      }
      return phases;
    }
    if (players.length === 3) {
      phases.push({
        id: 'qualif',
        name: 'Qualification',
        turns: players.map((p) => ({ playerId: p.id, count: 3 }))
      });
      phases.push({
        id: 'finale',
        name: 'Finale à deux',
        finalists: 2,
        turns: [{ playerId: null, count: 2 }, { playerId: null, count: 2 }]
      });
      return phases;
    }
    // 4 joueurs
    phases.push({
      id: 'qualif',
      name: 'Qualification',
      turns: players.map((p) => ({ playerId: p.id, count: 3 }))
    });
    phases.push({ id: 'demis', name: 'Demi-finales', semifinals: true, turns: players.map((p) => ({ playerId: p.id, count: 2 })) });
    phases.push({ id: 'finale', name: 'Finale', finalists: 2, turns: [{ playerId: null, count: 2 }, { playerId: null, count: 2 }] });
    return phases;
  }

  /**
   * Crée une session de jeu.
   * config : {mode, level, passageIds, playerNames, questionsPerPlayer, rounds, seed, engagementId}
   */
  function build(config) {
    const cfg = Object.assign({
      mode: 'solo', level: 'moyen', playerNames: null,
      questionsPerPlayer: 5, rounds: 3, seed: Date.now(), engagementId: null
    }, config);

    const all = PV.store.allPassages();
    let pool = all;
    if (cfg.passageIds && cfg.passageIds.length) {
      pool = cfg.passageIds.map((id) => PV.store.getPassage(id)).filter(Boolean);
    }
    if (!pool.length && !cfg.studyTest) pool = all;

    const players = defaultPlayers(cfg.mode, cfg.playerNames);
    const questionCount = cfg.parcours && players.length === 1 ? Math.min(5, cfg.questionsPerPlayer) : cfg.questionsPerPlayer;
    const phases = buildPhases(cfg.mode, players, questionCount, cfg.rounds);

    const totalTurns = phases.reduce((acc, ph) => acc + ph.turns.reduce((a, t) => a + t.count, 0), 0);
    const inJourney = cfg.parcours || cfg.hub === 'parcours';
    const weights = (inJourney && typeof cfg.tribe === 'number' && matrixWeights(cfg.tribe)) || weightsFor(cfg.mode, cfg.level);
    const track = cfg.track === 'motsref' || cfg.gameMode === 'text' ? 'motsref' : 'dictee';
    const scoped = cfg.passageIds?.length && players.length === 1 && !cfg.parcours;
    const batches=phases.flatMap(phase=>Array(phase.turns[0]?.count||0).fill(phase.turns.length));
    const questions = pickQuestions(pool, totalTurns, { seed: cfg.seed, weights: scoped ? undefined : weights, track, studyTest:cfg.studyTest, batches });
    const insufficient = players.length > 1 && questions.length < totalTurns;

    // Offre N4 réelle : ne jamais présenter Joseph/Juda comme complets si le vivier est vide.
    const key = cfg.track === 'motsref' ? ['mots', 'reference'] : ['dictee', 'reference'];
    const n4Eligible = all.filter((p) => p.level === 4 && p.modes && (p.modes[key[0]] || p.modes[key[1]])).length;
    const n4Limited = n4Eligible < 5;
    if (!insufficient && PV.store.noteRecent) PV.store.noteRecent(questions.map((q) => q.passageId));
    if (players.length === 1 && phases.length === 1) phases[0].turns[0].count = questions.length;

    let qIdx = 0;
    for (let pi = 0; pi < phases.length; pi++) {
      const phase = phases[pi];
      phase.index = pi;
      phase.turnList = [];
      if (phase.finalists) {
        const finalists = players.slice().sort((a, b) => b.score - a.score).slice(0, 2);
        phase.finalistIds = finalists.map((p) => p.id);
        phase.turns = finalists.map((p) => ({ playerId: p.id, count: 2 }));
      }
      if (phase.semifinals) {
        // 1er vs 4e, 2e vs 3e
        const ranked = players.slice().sort((a, b) => b.score - a.score);
        phase.pairs = [[ranked[0], ranked[3]], [ranked[1], ranked[2]]].filter((p) => p[0] && p[1]);
      }
      for (let k=0;k<(phase.turns[0]?.count||0);k++) {
        for (const [playerSlot,t] of phase.turns.entries()) {
          if (insufficient || qIdx >= questions.length) break;
          const q = questions[qIdx];
          qIdx++;
          phase.turnList.push({
            phaseId: phase.id, playerId: t.playerId, question: q,
            index: phase.turnList.length, phaseIndex: pi, playerSlot,
            playerQuestionNo: k + 1, playerQuestionTotal: t.count
          });
        }
      }
    }

    const turns = [];
    for (const phase of phases) {
      for (const turn of phase.turnList) turns.push(turn);
    }

    return {
      id: uid('match'),
      seed: cfg.seed,
      simulated: !!cfg.simulated,
      mode: cfg.mode,
      level: cfg.level,
      engagementId: cfg.engagementId,
      parcours: !!cfg.parcours,
      tribe: typeof cfg.tribe === 'number' ? cfg.tribe : null,
      gameMode: cfg.gameMode === 'text' ? 'text' : 'voice',
      track,
      timerMs: cfg.timerMs || null,
      hub: cfg.hub || null,
      studyTest: !!cfg.studyTest,
      n4Eligible,
      n4Limited,
      insufficient,
      format: cfg.format === 'chrono' ? 'chrono' : 'classique',
      players,
      phases,
      turns,
      cursor: 0,
      startedAt: Date.now(),
      results: [],
      combo: {},          // série de bonnes réponses par joueur
      bestCombo: 0,
      distribution: weights,
      draws: questions.map((q) => ({ level: q.passageLevel, type: q.type })),
      state: 'studio', // studio → concentration → resultat → classement → finale → rapport
      tiebreak: false
    };
  }

  function prepareNextPhase(session) {
    const next = session.turns[session.cursor];
    if (!next) return;
    const phase = session.phases[next.phaseIndex];
    if (!phase || phase.prepared) return;
    const previous = session.phases[next.phaseIndex - 1];
    if (!previous) return;
    const scores = new Map(session.players.map((player) => [player.id, 0]));
    for (const result of session.results.filter((entry) => entry.turn.phaseId === previous.id)) {
      scores.set(result.playerId, scores.get(result.playerId) + result.result.score);
    }
    const ranked = session.players.slice().sort((a, b) => scores.get(b.id) - scores.get(a.id));
    if (phase.semifinals) {
      phase.pairs = [[ranked[0], ranked[3]], [ranked[1], ranked[2]]];
      const order = phase.pairs.flat();
      phase.turns = order.map((player) => ({ playerId: player.id, count: 2 }));
      phase.turnList.forEach(turn => { turn.playerId = order[turn.playerSlot].id; });
    } else if (phase.finalists) {
      const finalists = previous.pairs
        ? previous.pairs.map((pair) => scores.get(pair[1].id) > scores.get(pair[0].id) ? pair[1] : pair[0])
        : ranked.slice(0, phase.finalists);
      phase.finalistIds = finalists.map((player) => player.id);
      phase.turns = finalists.map((player) => ({ playerId: player.id, count: 2 }));
      phase.turnList.forEach(turn => { turn.playerId = finalists[turn.playerSlot].id; });

    }
    phase.prepared = true;
  }

  function currentTurn(session) { return session.turns[session.cursor] || null; }

  /** Tour (manche) courant : « Tour 1 / 3 ». */
  function tourInfo(session) {
    const turn = currentTurn(session) || session.turns[session.turns.length - 1];
    const total = session.phases.length;
    const index = turn ? turn.phaseIndex : total - 1;
    const phase = session.phases[index] || null;
    return { index: index + 1, total, name: phase ? phase.name : '', phase };
  }

  /** Numéro de question du joueur dans le tour : « Question 2 / 5 ». */
  function questionInfo(session) {
    const turn = currentTurn(session);
    if (!turn) return { no: session.turns.length, total: session.turns.length };
    return { no: turn.playerQuestionNo || turn.index + 1, total: turn.playerQuestionTotal || 5 };
  }

  /** Vrai si le tour courant est terminé (le curseur sort de la manche). */
  function isTourEnd(session) {
    const turn = session.turns[session.cursor - 1];
    if (!turn) return false;
    const next = session.turns[session.cursor];
    return !next || next.phaseIndex !== turn.phaseIndex;
  }

  function isLastTour(session) {
    const turn = session.turns[session.cursor];
    if (!turn) return true;
    return turn.phaseIndex >= session.phases.length - 1;
  }

  function nextTourName(session) {
    const turn = session.turns[session.cursor];
    if (!turn) return null;
    const next = session.phases[turn.phaseIndex + 1];
    return next ? next.name : null;
  }

  function currentPlayer(session) {
    const turn = currentTurn(session);
    if (!turn) return null;
    return session.players.find((p) => p.id === turn.playerId) || null;
  }
  function currentPhase(session) {
    const turn = currentTurn(session);
    if (!turn) return null;
    return session.phases.find((p) => p.id === turn.phaseId) || null;
  }
  function questionPassage(session) {
    const turn = currentTurn(session);
    return turn ? PV.store.getPassage(turn.question.passageId) : null;
  }

  /** Enregistre la note : tentative notée (alimente la maîtrise) + score + série du joueur. */
  function applyResult(session, scoringResult, extra) {
    const turn = currentTurn(session);
    if (!turn) return null;
    const player = session.players.find((p) => p.id === turn.playerId);
    const passage = PV.store.getPassage(turn.question.passageId);
    const studyBefore=session.studyTest?PV.study?.masteryStatus(passage.id):null;
    const beforeMastery = PV.mastery.passageState(turn.question.passageId).overall;
    const saveAttempt = extra && extra.simulated ? (attempt) => attempt : PV.store.addAttempt;
    const record = saveAttempt({
      passageId: turn.question.passageId,
      type: turn.question.type,
      level: questionLevel(session, turn),
      score: scoringResult.score,
      fidelity: scoringResult.fidelity,
      transcript: scoringResult.transcript,
      expected: scoringResult.expected,
      confidence: extra && extra.confidence,
      uncertain: scoringResult.uncertain,
      studyEligible: turn.playerId === session.players[0].id && !scoringResult.uncertain &&
        !scoringResult.help && !scoringResult.assistance && !extra?.studyExcluded &&
        (typeof scoringResult.transcript === 'string' && !!scoringResult.transcript.trim() ||
          ['mots', 'blocs', 'passage-choice'].includes(scoringResult.game)),
      studyOral: session.gameMode !== 'text' && !extra?.studyExcluded && !scoringResult.game,
      studySkill: ['mots','passage-choice'].includes(scoringResult.game) ? 'words' : turn.question.type,
      durationMs: extra && extra.durationMs,
      track: session.track,
      playerId: turn.playerId,
      tribe: session.tribe,
      sessionId: session.id,
      simulated: !!(extra && extra.simulated),
      source: session.studyTest ? 'test_maitrise' : session.parcours ? 'parcours'
        : session.mode === 'engagement' ? 'engagement' : 'defi',
      detail: {
        points: scoringResult.points || null,
        counts: scoringResult.counts || null,
        parsed: scoringResult.parsed || null,
        game: scoringResult.detail || null,
        bySkill: {
          book: scoringResult.bookExact,
          chapter: scoringResult.chapterOK,
          start: scoringResult.startOK,
          end: scoringResult.endOK
        }
      }
    });
    if (player) {
      if (session.phases[turn.phaseIndex]?.finalists && !session.finalStarted) {
        session.players.forEach((entry) => { entry.score = 0; });
        session.finalStarted = true;
      }
      player.score = Math.round((player.score+scoringResult.score)*10)/10;
    }

    // Série : réponses ≥ 9/10 consécutives pour ce joueur
    const pid = turn.playerId;
    session.combo = session.combo || {};
    session.combo[pid] = scoringResult.score >= 9 ? (session.combo[pid] || 0) + 1 : 0;
    session.bestCombo = Math.max(session.bestCombo || 0, session.combo[pid]);
    const afterMastery = PV.mastery.passageState(turn.question.passageId).overall;

    session.lastOutcome = {
      combo: session.combo[pid],
      masteryUp: beforeMastery !== 'maitrise' && afterMastery === 'maitrise',
      masteryDown: beforeMastery === 'maitrise' && afterMastery !== 'maitrise'
    };

    const studyAfter=session.studyTest?PV.study?.masteryStatus(passage.id):null;
    session.results.push({turn,playerId:turn.playerId,passageId:passage.id,result:record,
      ...(studyBefore!==studyAfter?{studyChange:{before:studyBefore,after:studyAfter}}:{})});
    session.cursor++;
    if (isTourEnd(session)) prepareNextPhase(session);
    if (session.cursor >= session.turns.length) session.state = 'classement';
    return record;
  }

  function ranking(session) {
    const final = session.phases.find((phase) => phase.finalists && phase.prepared);
    return session.players.filter((player) => !final || !session.finalStarted || final.finalistIds.includes(player.id)).sort((a, b) => b.score - a.score);
  }

  function isTie(session) {
    const r = ranking(session);
    return r.length > 1 && r[0].score === r[1].score;
  }

  /** Question décisive en cas d'égalité : première bonne réponse l'emporte. */
  function addTiebreak(session) {
    const ranked = ranking(session);
    const tied = ranked.filter((p) => p.score === ranked[0].score);
    const pool = PV.store.allPassages();
    const questions = pickQuestions(pool, tied.length, { seed: Date.now(), track: session.track,
      weights: session.distribution, batches:[tied.length],exclude:session.turns.map(({question})=>question.passageId) });
    const lastPhase = session.phases.length - 1;
    if (questions.length < tied.length) return [];
    const newTurns = tied.map((p, i) => ({
      phaseId: 'decisive',
      playerId: p.id,
      question: questions[i],
      phaseIndex: lastPhase,
      playerQuestionNo: 1, playerQuestionTotal: 1,
      index: session.turns.length + i
    }));
    session.turns = session.turns.concat(newTurns);
    session.tiebreak = true;
    session.state = 'studio';
    return newTurns;
  }

  function finish(session) {
    if (session.recordId) return PV.store.sessions.find((record) => record.id === session.recordId);
    if (session.simulated) return null;
    const sessionRecord = PV.store.addSession({
      track: session.track,
      tribe: session.tribe,
      hub: session.hub,
      studyTest: session.studyTest,
      matchId: session.id,
      at: session.startedAt,
      mode: session.mode,
      gameMode: session.gameMode,
      format: session.format,
      level: session.level,
      engagementId: session.engagementId,
      questions: session.results.map((r) => ({
        passageId: r.passageId, type: r.turn.question.type, score: r.result.score, playerId: r.playerId,
        round: r.turn.phaseId==='decisive' ? 'Question décisive' : session.phases[r.turn.phaseIndex]?.name || null,
        detail: r.result.detail?.game || null, bySkill:r.result.detail?.bySkill,
        ...(r.studyChange?{studyChange:r.studyChange}:{})
      })),
      players: session.players.map((p) => ({ id: p.id, name: p.name, score: p.score })),
      durationMs: Date.now() - session.startedAt
    });
    PV.store.addActivity({ at: Date.now(), ms: Date.now() - session.startedAt, kind: session.mode === 'engagement' ? 'evaluation' : 'defi' });
    session.state = 'rapport';
    session.recordId = sessionRecord.id;
    return sessionRecord;
  }

  /** Question courante, sans révéler le texte avant le lancement (studio). */
  function publicQuestion(session) {
    const turn = currentTurn(session);
    if (!turn) return null;
    const passage = PV.store.getPassage(turn.question.passageId);
    return {
      type: turn.question.type,
      passage: { id: passage.id, ref: passage.ref, text: passage.text, book: passage.book, chapter: passage.chapter, start: passage.start, end: passage.end }
    };
  }

  PV.sessionEngine = {
    MODES, build, currentTurn, currentPlayer, currentPhase, questionPassage,
    applyResult, ranking, isTie, addTiebreak, finish, publicQuestion, pickQuestions,
    matrixWeights, questionLevel, isEligible, modeKeyFor,
    tourInfo, questionInfo, isTourEnd, isLastTour, nextTourName,
    DISTRIBUTION, weightsFor
  };
})(window.PV = window.PV || {});


