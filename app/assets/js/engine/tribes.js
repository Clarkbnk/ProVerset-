/* PRO VERSETS+ — Parcours, douze tribus (Protocole 01, édition 02).
   Seuils CUMULÉS validés : 12, 26, 42, 59, 78, 100, 126, 157, 194, 238, 290, 342.
   Les étoiles ne se remettent jamais à zéro lors d'un franchissement. */
(function (PV) {
  'use strict';

  const NAMES = [
    ['Ruben', 'Commencement', 'Chaque champion commence quelque part.', 'eau'],
    ['Siméon', 'Persévérance', 'Continue, chaque effort compte !', 'tour'],
    ['Lévi', 'Progression', 'Tu avances, continue de progresser !', 'tunique'],
    ['Benjamin', 'Courage', 'Ose relever de nouveaux défis !', 'loup'],
    ['Gad', 'Détermination', 'Ne renonce pas, avance avec détermination !', 'epee'],
    ['Aser', 'Croissance', 'Chaque jour, tu deviens meilleur !', 'olivier'],
    ['Nephtali', 'Agilité', 'Ta connaissance devient plus rapide !', 'biche'],
    ['Issacar', 'Compréhension', 'Tu comprends de mieux en mieux la Parole !', 'soleil'],
    ['Zabulon', 'Exploration', 'Découvre encore les richesses des Écritures !', 'navire'],
    ['Dan', 'Discernement', 'Apprends à reconnaître et comprendre la vérité !', 'serpent'],
    ['Joseph', 'Sagesse et maturité', 'Ta connaissance grandit en sagesse !', 'gerbe'],
    ['Juda', 'Maîtrise', 'Tu as atteint la maîtrise. Continue à entretenir tes connaissances !', 'lion']
  ];

  // Seuils de FIN cumulés, validés par le Protocole 01 — édition 02.
  const ENDS = [12, 26, 42, 59, 78, 100, 126, 157, 194, 238, 290, 342];

  const TRIBES = NAMES.map((n, i) => ({
    name: n[0],
    meaning: n[1],
    message: n[2],
    emblem: n[3],
    entry: i === 0 ? 0 : ENDS[i - 1],
    end: ENDS[i],
    level: i + 1
  }));

  // Matrice N1–N4 validée (feuille 07 Parcours du classeur V05).
  const MATRIX = [
    [100, 0, 0, 0], [80, 20, 0, 0], [70, 30, 0, 0], [50, 40, 10, 0],
    [30, 50, 20, 0], [20, 50, 30, 0], [10, 40, 40, 10], [10, 30, 40, 20],
    [0, 20, 50, 30], [0, 10, 40, 50], [0, 10, 30, 60], [0, 0, 20, 80]
  ];

  /* Barème du Parcours Mots & Référence. */
  const STAR_SCALE = {
    status: 'Validé',
    starsFor(score100) {
      if (score100 >= 90) return 3;
      if (score100 >= 70) return 2;
      if (score100 >= 40) return 1;
      if (score100 >= 20) return 0;
      return score100 >= 5 ? -1 : -2;
    }
  };

  const DEMOTION_PENALTY = 3;

  function tierIndex(i) { return Math.max(0, Math.min(11, i)); }
  function resultStars(score100) { return STAR_SCALE.starsFor(score100); }
  function bonusStars(level) {
    return level >= 9 ? 7 : level >= 5 ? 6 : level >= 2 ? 5 : 0;
  }

  /** Tribu occupée pour un solde cumulé (la plus haute dont le seuil d'entrée est atteint). */
  function tribeForBalance(balance) {
    let idx = 0;
    for (let i = 0; i < TRIBES.length; i++) if (balance >= TRIBES[i].entry) idx = i;
    return idx;
  }

  /**
   * Applique les étoiles de la partie, puis les effets du franchissement.
   * @param state {balance, maxTribe}
   * @param game {score100}
   */
  function applyGame(state, game) {
    const before = Math.max(0, state.balance || 0);
    const fromTribe = tribeForBalance(before);
    const highest = Math.max(fromTribe, state.maxTribe || 0);
    const scoreDelta = resultStars(game.score100);
    const stars = Math.max(0, scoreDelta);
    const scorePenalty = Math.min(before, Math.max(0, -scoreDelta));
    const afterScore = before + stars - scorePenalty;
    const reached = tribeForBalance(afterScore);
    const dropPenalty = reached < fromTribe ? Math.min(afterScore, DEMOTION_PENALTY) : 0;
    const bonus = reached > highest ? bonusStars(TRIBES[reached].level) : 0;
    const balance = afterScore - dropPenalty + bonus;
    const toTribe = tribeForBalance(balance);
    const promoted = toTribe > fromTribe;
    const demoted = toTribe < fromTribe;
    const events = [];
    if (stars) events.push({ type: 'stars', value: stars });
    if (scorePenalty) events.push({ type: 'scorePenalty', value: -scorePenalty });
    if (dropPenalty) events.push({ type: 'demotionPenalty', value: -dropPenalty });
    if (bonus) events.push({ type: 'openingBonus', value: bonus });
    return {
      before,
      balance,
      fromTribe,
      tribeIndex: toTribe,
      maxTribe: Math.max(highest, toTribe),
      stars,
      bonus,
      scoreDelta,
      scorePenalty,
      penalty: scorePenalty + dropPenalty,
      promotion: { happened: promoted, tribe: promoted ? TRIBES[toTribe].name : null, bonus },
      demotion: { happened: demoted, tribe: demoted ? TRIBES[toTribe].name : null, penalty: dropPenalty },
      events,
      provisional: false,
      at: Date.now()
    };
  }

  /** Progression vers la fin de la tribu courante. */
  function progressToNext(state) {
    const idx = tierIndex(state.tribeIndex || 0);
    const t = TRIBES[idx];
    const from = t.entry;
    const to = t.end;
    return {
      pct: Math.max(0, Math.min(100, Math.round(((state.balance - from) / Math.max(1, to - from)) * 100))),
      remaining: Math.max(0, to - state.balance),
      next: idx < 11 ? TRIBES[idx + 1] : null,
      end: to,
      start: from
    };
  }

  function tierGroup(tribeIndex) {
    const i = tierIndex(tribeIndex);
    return i <= 2 ? 'facile' : i <= 5 ? 'moyen' : i <= 8 ? 'maitrise' : 'pro';
  }

  PV.tribes = {
    TRIBES, ENDS, MATRIX, STAR_SCALE,
    resultStars, bonusStars, applyGame, progressToNext, nextTribe: (s) => TRIBES[Math.min(11, (s.tribeIndex || 0) + 1)],
    tierGroup, tribeForBalance
  };
})(window.PV = window.PV || {});
