/* PRO VERSETS+ — moteur de maîtrise : réussites espacées, régression, à confirmer */
(function (PV) {
  'use strict';
  const STATUS = {
    nouveau: { label: 'Non travaillé', badge: 'new', order: 0 },
    decouvert: { label: 'Découverte', badge: 'new', order: 1 },
    en_cours: { label: 'En apprentissage', badge: 'learning', order: 2 },
    en_progression: { label: 'En progression', badge: 'learning', order: 3 },
    a_renforcer: { label: 'À consolider', badge: 'weak', order: 4 },
    a_confirmer: { label: 'Maîtrise probable', badge: 'confirm', order: 5 },
    maitrise: { label: 'Ancré', badge: 'mastered', order: 6 }
  };

  function statusOf(passageId, type) {
    const current = PV.study?.masteryStatus(passageId);
    if (type === 'recitation' && current) {
      return { pending:'en_cours', weak:'a_renforcer', acquired:'a_confirmer', mastered:'maitrise' }[current];
    }
    const proof = PV.store.sealFor(passageId, type);
    if (type === 'reference') return proof.level > 1 ? 'en_progression' : proof.level ? 'en_cours' : 'nouveau';
    if (proof.seal === 'ancre') return PV.study ? 'a_confirmer' : 'maitrise';
    if (proof.seal === 'maitrise_probable') return 'a_confirmer';
    if (proof.level === 2) return 'en_progression';
    if (proof.level === 1) return 'en_cours';
    return PV.store.learned(PV.store.getPassage(passageId)) ? 'decouvert' : 'nouveau';
  }

  function isMastered(passageId, attempts) {
    return statusOf(passageId, 'recitation', attempts) === 'maitrise';
  }

  /** Vue complète d'un passage : les deux compétences suivies séparément. */
  function passageState(passageId) {
    const rec = statusOf(passageId, 'recitation');
    const ref = statusOf(passageId, 'reference');
    const recAttempts = PV.store.attemptsFor(passageId, 'recitation');
    const refAttempts = PV.store.attemptsFor(passageId, 'reference');
    const all = recAttempts.concat(refAttempts).sort((a, b) => a.at - b.at);
    return {
      passageId,
      recitation: rec,
      reference: ref,
      overall: rec,
      bestRecitation: recAttempts.length ? Math.max(...recAttempts.map((a) => a.score)) : null,
      bestReference: refAttempts.length ? Math.max(...refAttempts.map((a) => a.score)) : null,
      lastAt: all.length ? all[all.length - 1].at : null,
      attemptCount: all.length,
      attempts: all
    };
  }

  /** Nombre de passages maîtrisés à un instant donné (récitation = compétence principale). */
  function masteredAt(ts) {
    const mastered = new Map();
    for (const event of evidenceEvents().filter(event => event.at <= ts).sort((a,b) => a.at - b.at)) {
      if (event.type === 'mastery_gain') mastered.set(event.key || event.passageId,event);
      else mastered.delete(event.key || event.passageId);
    }
    return [...mastered.values()];
  }

  function masteredCountAt(ts) { return masteredAt(ts).length; }

  function evidenceEvents() {
    return PV.study ? PV.study.data().events : legacyEvidenceEvents();
  }

  function legacyEvidenceEvents() {
    const byPassage = new Map();
    for (const evidence of PV.store.evidences) {
      if (evidence.kind !== 'recitation') continue;
      if (!byPassage.has(evidence.passageId)) byPassage.set(evidence.passageId, []);
      byPassage.get(evidence.passageId).push(evidence);
    }
    return [...byPassage.entries()].flatMap(([passageId, proofs]) => {
      const first = proofs.slice().sort((a, b) => a.at - b.at).find((proof) =>
        proof.at <= Date.now() && PV.store.sealFor(passageId, 'recitation', proof.at).seal === 'ancre');
      return first ? [{ id: 'ancrage_' + first.id, at: first.at, type: 'mastery_gain', passageId, skill: 'recitation' }] : [];
    });
  }

  function recomputeEvents() { return evidenceEvents(); }

  /** Passages à renforcer / à confirmer, du plus urgent au moins urgent. */
  function weakPassages() {
    const out = [];
    for (const p of PV.store.allPassages()) {
      const st = passageState(p.id);
      if (st.overall === 'a_renforcer' || st.overall === 'a_confirmer') {
        out.push(Object.assign({ passage: p }, st));
      }
    }
    const rank = { a_renforcer: 0, a_confirmer: 1 };
    return out.sort((a, b) => (rank[a.overall] - rank[b.overall]) || ((a.lastAt || 0) - (b.lastAt || 0)));
  }

  /** Recommandation contextuelle du Focus (une seule action claire). */
  function recommendation() {
    const due = PV.store.dueReviews();
    if (due.length) {
      const selected = due.slice(0, 3);
      return {
        kind: 'revoir',
        count: due.length,
        passageIds: selected.map((passage) => passage.id),
        label: selected.length === 1 ? 'Revoir 1 passage' : `Revoir ${selected.length} passages`,
        detail: 'Ces passages sont prêts à être révisés aujourd’hui.'
      };
    }
    const weak = weakPassages();
    if (weak.length) {
      return {
        kind: 'revoir',
        count: weak.length,
        passageIds: weak.slice(0, 3).map((w) => w.passage.id),
        label: weak.length === 1 ? 'Revoir 1 passage' : `Revoir ${Math.min(weak.length, 3)} passages`,
        detail: 'Des passages ont besoin d’une réévaluation.'
      };
    }
    const active = PV.store.activeEngagement();
    if (active) {
      const done = active.passageIds.filter((id) => isMastered(id)).length;
      return {
        kind: 'continuer',
        label: 'Continuer',
        detail: `Engagement : ${done}/${active.passageIds.length} passages maîtrisés.`
      };
    }
    if (!PV.store.attempts.length) {
      const next = PV.store.allPassages().find((passage) => passage.level === 1 && passage.modes?.dictee && !PV.store.learned(passage));
      return { kind:'decouvrir', label:'Découvrir une citation', passageId:next?.id,
        detail:next ? next.ref + ' · une citation à découvrir aujourd’hui.' : 'Explorez une nouvelle citation.' };
    }
    return { kind: 'jouer', label: 'Jouer', detail: 'Testez ce que vous avez appris en défi noté.' };
  }

  PV.mastery = {
    STATUS, statusOf, isMastered, passageState, masteredCountAt, recomputeEvents,
    weakPassages, recommendation, evidenceEvents, legacyEvidenceEvents, masteredAt
  };
})(window.PV = window.PV || {});

