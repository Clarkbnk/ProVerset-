/* PRO VERSETS+ — reporting analytique : périodes, KPI, séries datées, comparaisons */
(function (PV) {
  'use strict';
  const { startOfDay, addDays, dayKey, DAY, fmtDate, sum } = PV.util;
  const MAX_SAMPLES = 90;

  const PERIODS = [
    { id: 'jour', label: 'Jour', days: 1 },
    { id: 'semaine', label: 'Semaine', days: 7 },
    { id: 'mois', label: 'Mois', days: 30 },
    { id: 'periode', label: 'Période', days: null }
  ];

  const TZ = (() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris'; } catch (e) { return 'Europe/Paris'; }
  })();

  /** Fenêtre courante + fenêtre précédente de durée équivalente. */
  function rangeFor(periodId, custom) {
    const now = Date.now();
    if (periodId === 'periode' && custom && custom.from && custom.to) {
      const from = startOfDay(custom.from);
      const to = startOfDay(custom.to) + DAY - 1;
      const span = to - from + 1;
      return {
        id: 'periode', from, to,
        prevFrom: from - span, prevTo: from - 1,
        label: `${fmtDate(from)} – ${fmtDate(to)}`,
        days: Math.max(1, Math.round(span / DAY)),
        tz: TZ
      };
    }
    const cfg = PERIODS.find((p) => p.id === periodId) || PERIODS[1];
    const to = now;
    const from = startOfDay(addDays(now, -(cfg.days - 1)));
    const span = to - from + 1;
    return {
      id: cfg.id, from, to,
      prevFrom: from - span, prevTo: from - 1,
      label: cfg.id === 'jour'
        ? `Aujourd’hui, ${fmtDate(now)}`
        : `Du ${fmtDate(from)} au ${fmtDate(now)}`,
      days: cfg.days,
      tz: TZ
    };
  }

  function inRange(ts, from, to) { return ts >= from && ts <= to; }

  function eventsIn(range) {
    return PV.store.events.filter((e) => inRange(e.at, range.from, range.to));
  }

  function gainsIn(range) {
    return eventsIn(range).filter((e) => e.type === 'mastery_gain');
  }
  function lossesIn(range) {
    return eventsIn(range).filter((e) => e.type === 'mastery_loss');
  }

  function attemptsIn(range, opts) {
    const o = opts || {};
    return PV.store.attempts.filter((a) =>
      inRange(a.at, range.from, range.to) && (!o.type || a.type === o.type) && (!o.source || a.source === o.source)
    );
  }

  function activitiesIn(range) {
    return PV.store.activities.filter((a) => inRange(a.at, range.from, range.to));
  }

  // Les parties anciennes n'ont pas toutes un hub. Une tribu, même 0, identifie Parcours.
  function sessionKind(s) {
    if (s.studyTest) return 'test';
    if (s.hub === 'parcours' || s.parcours || Number.isInteger(s.tribe)) return 'parcours';
    if (s.mode === 'engagement' || s.engagementId) return 'engagement';
    if ((!s.hub || s.hub === 'defi') && ['solo','amis','distance'].includes(s.mode)) return 'defi';
    return 'autre';
  }

  function sessionLabel(s) {
    const kind = sessionKind(s);
    if (kind === 'defi') return {solo:'Défi solo', amis:'Défi entre amis', distance:'Défi à distance'}[s.mode];
    return {test:'Test de maîtrise', parcours:'Parcours', engagement:'Évaluation d’engagement', autre:'Séance'}[kind];
  }

  /** Stock de passages maîtrisés, jour par jour (valeur conservée si aucune séance). */
  function masterySeries(range) {
    const events=PV.mastery.evidenceEvents().filter(e=>e.at<=range.to).sort((a,b)=>a.at-b.at);
    const mastered=new Set();
    let index=0;

    const totalDays = Math.max(1, Math.round((range.to - range.from) / DAY) + 1);
    const step = Math.max(1, Math.ceil(totalDays / MAX_SAMPLES));
    const points = [];
    let cursor = startOfDay(range.from);
    const end = startOfDay(range.to);
    // Entre deux dates affichées, intégrer aussi les jours non dessinés.
    while (cursor <= end) {
      const next=addDays(cursor,1);
      const point={at:cursor,gains:0,losses:0};
      while(index<events.length && events[index].at<next) {
        const event=events[index++];
        const key=event.key||event.passageId;
        const gain=event.type==='mastery_gain';
        if(gain)mastered.add(key);else mastered.delete(key);
        if(event.at>=cursor)point[gain?'gains':'losses']++;
      }
      points.push({...point,value:mastered.size});
      if(cursor===end)break;
      cursor=Math.min(end,addDays(cursor,step));
    }
    return points;
  }

  function kpis(range) {
    const gains = gainsIn(range).length;
    const losses = lossesIn(range).length;
    const prevGains = PV.store.events.filter((e) => e.type === 'mastery_gain' && inRange(e.at, range.prevFrom, range.prevTo)).length;
    const prevLosses = PV.store.events.filter((e) => e.type === 'mastery_loss' && inRange(e.at, range.prevFrom, range.prevTo)).length;

    const acts = activitiesIn(range);
    const byKind = { apprentissage: 0, entrainement: 0, defi: 0, evaluation: 0 };
    for (const a of acts) byKind[a.kind] = (byKind[a.kind] || 0) + a.ms;
    const prevActs = PV.store.activities.filter((a) => inRange(a.at, range.prevFrom, range.prevTo));
    const prevTotal = sum(prevActs, (a) => a.ms);

    const attempts = attemptsIn(range);
    const recits = attempts.filter((a) => a.type === 'recitation');
    const refs = attempts.filter((a) => a.type === 'reference');
    const avg = (list) => (list.length ? Math.round((sum(list, (a) => a.score) / list.length) * 10) / 10 : null);
    const fidelity = recits.length ? Math.round(sum(recits, (a) => a.fidelity || 0) / recits.length) : null;

    const sessions = PV.store.sessions.filter((s) => inRange(s.at, range.from, range.to));
    const weakList = PV.mastery.weakPassages();
    const renforcer = weakList.filter((w) => w.overall === 'a_renforcer').length;
    const confirm = weakList.filter((w) => w.overall === 'a_confirmer').length;

    return {
      masteredNow: PV.mastery.masteredCountAt(Date.now()),
      gains, losses, net: gains - losses,
      prevGains, prevLosses, prevNet: prevGains - prevLosses,
      weak: weakList.length,
      renforcer,
      confirm,
      activeMs: sum(acts, (a) => a.ms),
      prevActiveMs: prevTotal,
      byKind,
      sessions: sessions.length,
      attempts: attempts.length,
      avgScore: avg(attempts),
      avgRecitation: avg(recits),
      avgReference: avg(refs),
      fidelity,
      newMastered: gains,
      lostMastered: losses
    };
  }

  function delta(current, previous) {
    if (previous === null || previous === undefined) return { value: current, pct: null, dir: current > 0 ? 'up' : current < 0 ? 'down' : 'flat' };
    const d = current - previous;
    const dir = d > 0 ? 'up' : d < 0 ? 'down' : 'flat';
    return { value: d, pct: previous ? Math.round((d / previous) * 100) : null, dir };
  }

  /** Ventilation « +8 nets » : nouveaux acquis − régressions, avec les passages concernés. */
  function netBreakdown(range) {
    const gains = gainsIn(range);
    const losses = lossesIn(range);
    return {
      gains: gains.map((e) => ({ event: e, passage: PV.store.getPassage(e.passageId) })).filter((x) => x.passage),
      losses: losses.map((e) => ({ event: e, passage: PV.store.getPassage(e.passageId) })).filter((x) => x.passage),
      net: gains.length - losses.length
    };
  }

  /** Tentatives d'un passage, du plus récent au plus ancien. */
  function passageHistory(passageId) {
    return PV.store.attemptsFor(passageId).slice().sort((a, b) => b.at - a.at);
  }

  /** Répartition des tentatives par niveau et par type (drill-down des scores). */
  function breakdown(range) {
    const attempts = attemptsIn(range);
    const byLevel = { facile: [], moyen: [], pro: [] };
    for (const a of attempts) (byLevel[a.level] || byLevel.moyen).push(a);
    return {
      byLevel: Object.entries(byLevel).map(([level, list]) => ({
        level,
        label: PV.scoring.LEVEL_LABEL[level] || level,
        count: list.length,
        avg: list.length ? Math.round((sum(list, (a) => a.score) / list.length) * 10) / 10 : null
      })),
      bySource: [
        { id: 'defi', label: 'Défis solo et compétitions', count: attempts.filter((a) => a.source === 'defi').length },
        { id: 'engagement', label: 'Évaluations d’engagement', count: attempts.filter((a) => a.source === 'engagement').length }
      ]
    };
  }

  function engagementProgress(engagement) {
    if (!engagement) return null;
    const ids = engagement.passageIds;
    const mastered = ids.filter((id) => PV.mastery.isMastered(id));
    const weak = ids.filter((id) => !mastered.includes(id) && PV.store.attemptsFor(id).length);
    const untouched = ids.filter((id) => !PV.store.attemptsFor(id).length);
    const totalDays = Math.max(1, Math.round((engagement.end - engagement.start) / DAY));
    const elapsed = Math.max(0, Math.min(totalDays, Math.round((Date.now() - engagement.start) / DAY)));
    const remaining = Math.max(0, Math.round((engagement.end - Date.now()) / DAY));
    const target = Math.max(1, Number(engagement.target) || ids.length || 1);
    return {
      engagement,
      mastered: mastered.length,
      weak: weak.length,
      untouched: untouched.length,
      target,
      pct: Math.min(100, Math.round((mastered.length / target) * 100)),
      elapsedDays: elapsed,
      totalDays,
      remainingDays: remaining,
      late: remaining === 0 && mastered.length < target
    };
  }

  /** Critères du bonus d'entraînement (addendum v2, §6) — 0 à 3, sans donnée inventée. */
  function bonusCriteria() {
    const now = Date.now();
    const week = 7 * DAY;
    const acts = PV.store.activities.filter((a) => a.at >= now - week);
    const days = new Set(acts.map((a) => dayKey(a.at)));
    const sessions = PV.store.sessions.filter((s) => s.at >= now - week);
    for (const s of sessions) days.add(dayKey(s.at));
    const attempts = PV.store.attempts;
    const cur = attempts.filter((a) => a.at >= now - week);
    const prev = attempts.filter((a) => a.at >= now - 2 * week && a.at < now - week);
    const avg = (l) => (l.length ? sum(l, (a) => a.score) / l.length : null);
    const curAvg = avg(cur);
    const prevAvg = avg(prev);
    const targeted = acts.some((a) => a.kind === 'entrainement' || a.kind === 'apprentissage');
    const list = [
      { id: 'regularite', label: 'Au moins 3 séances distinctes sur 7 jours', ok: days.size >= 3, detail: `${days.size} jour(s) actif(s)` },
      { id: 'progression', label: 'Réussite en amélioration sur une fenêtre comparable', ok: curAvg !== null && prevAvg !== null && curAvg > prevAvg, detail: curAvg === null || prevAvg === null ? 'données insuffisantes' : `${prevAvg.toFixed(1)} → ${curAvg.toFixed(1)}` },
      { id: 'revision', label: 'Révision ciblée terminée', ok: targeted, detail: targeted ? 'au moins une séance' : 'aucune séance' }
    ];
    return { list, count: list.filter((c) => c.ok).length };
  }

  /** Sceaux de mémoire : passages ayant au moins un sceau donné (Protocole 02). */
  function sealEntries() {
    const out = { retrouve:[], retenu:[], ancre:[], total:0 };
    const ids = new Set((PV.store.evidences || []).map((e) => e.passageId));
    for (const id of ids) {
      const rec = PV.store.sealFor(id, 'recitation');
      out.total++;
      if (rec.days >= 1) out.retrouve.push({passageId:id});
      if (rec.days >= 2) out.retenu.push({passageId:id});
      if (rec.seal === 'ancre') out.ancre.push({passageId:id});
    }
    if (PV.study) out.ancre = PV.mastery.masteredAt(Date.now());
    return out;
  }

  function sealCounts() {
    const {retrouve,retenu,ancre,total}=sealEntries();
    return {retrouve:retrouve.length,retenu:retenu.length,ancre:ancre.length,total};
  }

  PV.analytics = {
    PERIODS, rangeFor, masterySeries, kpis, delta, netBreakdown, passageHistory, breakdown,
    engagementProgress, eventsIn, gainsIn, lossesIn, attemptsIn, activitiesIn,
    playerLevel, streak, bonusCriteria, sealCounts, sealEntries, sessionKind, sessionLabel
  };

  /** Niveau ludique : progression réelle par paliers de 10 passages maîtrisés. */
  function playerLevel() {
    const mastered = PV.mastery.masteredCountAt(Date.now());
    const level = 1 + Math.floor(mastered / 10);
    const base = (level - 1) * 10;
    return { level, mastered, base, target: level * 10, pct: Math.round(((mastered - base) / 10) * 100) };
  }

  /** Série de jours consécutifs avec une activité réelle (tentative ou séance). */
  function streak() {
    const days = new Set();
    for (const a of PV.store.attempts) days.add(dayKey(a.at));
    for (const a of PV.store.activities) days.add(dayKey(a.at));
    let n = 0;
    let cursor = Date.now();
    if (!days.has(dayKey(cursor))) cursor = addDays(cursor, -1); // la série peut s'arrêter hier
    while (days.has(dayKey(cursor))) { n++; cursor = addDays(cursor, -1); }
    return n;
  }
})(window.PV = window.PV || {});
