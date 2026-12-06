/* PRO VERSETS+ — état persistant local (localStorage), historique, préférences */
(function (PV) {
  'use strict';
  const { uid } = PV.util;
  const KEY = 'pv.state.v1';
  const SCHEMA = 1;

  function emptyState() {
    return {
      schema: SCHEMA,
      profile: { name: 'Invité', createdAt: Date.now() },
      prefs: {
        quality: 'standard',
        fx: 0.7,
        motion: 'full',
        sound: true,
        experience: 'balanced',
        gameCoach: true,
        gameReadQuestions: true,
        gameMusic: true,
        gameMotion: true,
        gameCaptions: true,
        gameParticles: true,
        parcoursTrack: 'motsref',
        readingVoice: '',
        readingRate: 1,
        translation: 'ls1910',
        demo: false,
        help: true,
        diagnosticDone: false,
        parcoursTimer: false
      },
      attempts: [],
      engagements: [],
      sessions: [],
      activities: [],
      events: [],
      tracks: null,
      evidences: [],
      bibleStudy: {},
      migrations: {},
      flags: { seenIntro: false }
    };
  }

  let state = emptyState();
  let storageOK = true;
  const listeners = new Set();

  function safeParse(raw) {
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  const BACKUP_KEY = 'pv.backup.v1';
  const RELEASE_BACKUP_KEY = 'pv.backup.ed02';

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { storageOK = false; }
    if (raw) {
      const parsed = safeParse(raw);
      if (parsed && parsed.schema === SCHEMA) {
        try {
          if (!localStorage.getItem(RELEASE_BACKUP_KEY)) localStorage.setItem(RELEASE_BACKUP_KEY, raw);
        } catch { /* L’état actif reste accessible, même si le quota est atteint. */ }
        state = Object.assign(emptyState(), parsed, {
          prefs: Object.assign(emptyState().prefs, parsed.prefs || {}),
          profile: Object.assign(emptyState().profile, parsed.profile || {})
        });
        migrateV05();
        return;
      }
    }
    state = emptyState();
    migrateV05();
  }

  /** Migration V05 : sauvegarde, marquage des anciennes tentatives, conversion des voies.
      Les résultats antérieurs restent visibles mais ne valent pas preuve du nouvel extrait. */
  function migrateV05() {
    state.migrations = state.migrations || {};
    state.attempts = state.attempts || [];
    if (!state.migrations.v05) {
      const snapshot = { at: Date.now(), attempts: state.attempts.length };
      try { localStorage.setItem(BACKUP_KEY, JSON.stringify({ at: snapshot.at, state })); } catch (e) { /* quota */ }
      let legacy = 0;
      for (const a of state.attempts) {
        if (!a.corpusVersion) {
          a.corpusVersion = 'legacy-500';
          a.excerptVersion = 'legacy';
          a.legacy = true;
          legacy++;
        }
      }
      // anciennes preuves : jamais reportées sur le nouvel extrait
      for (const e of (state.evidences || [])) {
        if (!e.corpusVersion) { e.corpusVersion = 'legacy-500'; e.legacy = true; }
      }
      ensureTracks();
      state.migrations.v05 = { at: snapshot.at, attempts: snapshot.attempts, legacy, backupKey: BACKUP_KEY };
      save();
    }
  }

  /** Mémoire des derniers passages joués : évite les répétitions entre parties. */
  function noteRecent(ids) {
    state.flags = state.flags || {};
    const list = (state.flags.recentPassages || []).concat(ids || []);
    state.flags.recentPassages = list.slice(-40);
    save();
  }

  function recentIds() {
    return (state.flags && state.flags.recentPassages) || [];
  }

  function backupInfo() {
    try {
      const raw = localStorage.getItem(BACKUP_KEY);
      if (!raw) return null;
      const b = JSON.parse(raw);
      return { at: b.at, attempts: Array.isArray(b.state?.attempts) ? b.state.attempts.length : b.state?.attempts };
    } catch (e) { return null; }
  }

  function releaseBackupJSON() {
    try {
      const backup = safeParse(localStorage.getItem(RELEASE_BACKUP_KEY));
      return backup?.schema === SCHEMA ? JSON.stringify({ schema: SCHEMA, state: backup }) : null;
    } catch { return null; }
  }

  /** Restauration vérifiée de la sauvegarde pré-migration (retour arrière). */
  function restoreBackup() {
    try {
      const raw = localStorage.getItem(BACKUP_KEY);
      if (!raw) return { ok: false, reason: 'aucune sauvegarde' };
      const b = JSON.parse(raw);
      if (!b || !b.state) return { ok: false, reason: 'sauvegarde invalide' };
      if (!Array.isArray(b.state.attempts)) return { ok: false, reason: 'Ancienne sauvegarde incomplète. Exportez les données actuelles.' };
      state = Object.assign(emptyState(), b.state, {
        prefs: Object.assign(emptyState().prefs, b.state.prefs),
        profile: Object.assign(emptyState().profile, b.state.profile)
      });
      state.migrations = { restored: { at: Date.now(), from: b.at } };
      save();
      return { ok: true, at: b.at };
    } catch (e) {
      return { ok: false, reason: String(e.message || e) };
    }
  }

  function save() {
    if (!storageOK) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      storageOK = false;
      console.warn('[PV] Persistance indisponible :', e);
      PV.ui && PV.ui.toast('Stockage local indisponible : la session ne sera pas conservée.');
    }
  }

  function emit(reason) {
    save();
    for (const fn of listeners) {
      try { fn(state, reason); } catch (e) { console.error(e); }
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /* ---------- Profil & préférences ---------- */
  function setProfile(patch) {
    Object.assign(state.profile, patch);
    emit('profile');
  }

  function setPref(key, value) {
    state.prefs[key] = value;
    emit('prefs');
  }

  function isDemo() { return !!state.prefs.demo; }

  /* ---------- Tentatives (évaluations notées uniquement) ---------- */
  function excerptKeyOf(p) {
    return p && p.extract ? `${p.id}#${p.extract.start}-${p.extract.end}` : null;
  }

  function addAttempt(attempt) {
    const base = Object.assign({
      id: uid('att'),
      at: Date.now(),
      type: 'recitation',
      level: 'moyen',
      score: 0,
      max: 10,
      fidelity: 0,
      source: 'defi'
    }, attempt);
    const p = base.passageId ? getPassage(base.passageId) : null;
    const record = Object.assign({
      corpusVersion: (PV.CORPUS_META && PV.CORPUS_META.version) || 'v05-700',
      excerptKey: excerptKeyOf(p),
      legacy: false
    }, base);
    state.attempts.push(record);
    state.attempts.sort((a, b) => a.at - b.at);
    PV.study?.recordAttempt(record, p);
    emit('attempt');
    return record;
  }

  function attemptsFor(passageId, type, opts) {
    const target = resolveId(passageId);
    const includeLegacy = !!(opts && opts.includeLegacy);
    return state.attempts.filter((a) => (a.passageId === passageId || resolveId(a.passageId) === target)
      && (!type || a.type === type)
      && (includeLegacy || !a.legacy));
  }

  /* ---------- Sessions de jeu ---------- */
  function addSession(session) {
    const record = Object.assign({
      id: uid('ses'), at: Date.now(), mode: 'solo', level: 'moyen',
      questions: [], players: [], durationMs: 0
    }, session);
    state.sessions.push(record);
    emit('session');
    return record;
  }

  function addActivity(activity) {
    state.activities.push(Object.assign({ id: uid('act'), at: Date.now(), ms: 0, kind: 'entrainement' }, activity));
    emit('activity');
  }

  /* ---------- Engagements ---------- */
  function addEngagement(engagement) {
    const record = Object.assign({
      id: uid('eng'),
      title: 'Mon engagement',
      target: 10,
      passageIds: [],
      start: Date.now(),
      end: PV.util.addDays(Date.now(), 21),
      createdAt: Date.now(),
      status: 'actif'
    }, engagement);
    state.engagements.push(record);
    state.events.push({ id: uid('ev'), at: Date.now(), type: 'engagement_created', engagementId: record.id });
    emit('engagement');
    return record;
  }

  function updateEngagement(id, patch) {
    const eng = state.engagements.find((e) => e.id === id);
    if (!eng) return null;
    Object.assign(eng, patch);
    emit('engagement');
    return eng;
  }

  function closeEngagement(id) {
    return updateEngagement(id, { status: 'termine', closedAt: Date.now() });
  }

  function activeEngagement() {
    const now = Date.now();
    return state.engagements
      .filter((e) => e.status === 'actif' && e.end >= PV.util.startOfDay(now))
      .sort((a, b) => a.end - b.end)[0] || null;
  }

  function engagementToFollow() {
    return activeEngagement() || state.engagements
      .filter((engagement) => engagement.status === 'actif')
      .sort((a, b) => b.end - a.end)[0] || null;
  }

  function engagementById(id) { return state.engagements.find((e) => e.id === id) || null; }

  /* ---------- Passages à revoir (marquage manuel, sans note) ---------- */
  function markToReview(passageId) {
    state.flags.revoir = state.flags.revoir || {};
    state.flags.revoir[passageId] = Date.now();
    emit('revoir');
  }

  function clearReview(passageId) {
    if (state.flags.revoir) delete state.flags.revoir[passageId];
    emit('revoir');
  }

  function toReview() {
    return Object.entries(state.flags.revoir || {})
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => getPassage(id))
      .filter(Boolean);
  }

  /* ---------- Traçage du temps actif (apprentissage / entraînement) ---------- */
  function startActivity(kind) {
    const startedAt = Date.now();
    let stopped = false;
    const stop = (force) => {
      if (stopped) return 0;
      stopped = true;
      const ms = Date.now() - startedAt;
      // Les pauses et onglets en arrière-plan ne comptent pas : seuil minimal de 5 s.
      if (force || ms > 5000) {
        state.activities.push({ id: uid('act'), at: startedAt, ms, kind });
        emit('activity');
      }
      return ms;
    };
    const onLeave = () => stop(false);
    window.addEventListener('hashchange', onLeave, { once: true });
    return { stop };
  }

  /* ---------- Parcours : deux voies indépendantes (Protocole 01, éd. 02) ---------- */
  function freshTrack() {
    return { balance: 0, tribeIndex: 0, maxTribe: 0, history: [] };
  }

  /** Migre l'ancienne progression unique vers la voie Dictée, sans perte. */
  function ensureTracks() {
    if (!state.tracks) {
      const legacy = state.flags && state.flags.tribes;
      state.tracks = {
        dictee: legacy
          ? { balance: legacy.balance || 0, tribeIndex: legacy.tribeIndex || 0, maxTribe: legacy.maxTribe || 0, history: legacy.history || [] }
          : freshTrack(),
        motsref: freshTrack()
      };
    }
    if (!state.tracks.dictee) state.tracks.dictee = freshTrack();
    if (!state.tracks.motsref) state.tracks.motsref = freshTrack();
    return state.tracks;
  }

  function tribesState(track) {
    const all = ensureTracks();
    return all[track === 'motsref' ? 'motsref' : 'dictee'];
  }

  function applyTribes(result, meta, track) {
    const s = tribesState(track);
    if (meta?.sessionId && (s.history || []).some((entry) => entry.meta?.sessionId === meta.sessionId)) return s;
    s.balance = result.balance;
    s.tribeIndex = result.tribeIndex;
    s.maxTribe = result.maxTribe;
    s.history = s.history || [];
    s.history.push({
      at: result.at || Date.now(),
      track: track === 'motsref' ? 'motsref' : 'dictee',
      stars: result.stars,
      bonus: result.bonus,
      penalty: result.penalty || 0,
      scorePenalty: result.scorePenalty || 0,
      demotionPenalty: result.demotion?.penalty || 0,
      balance: result.balance,
      tribeIndex: result.tribeIndex,
      promotion: result.promotion && result.promotion.happened ? result.promotion.tribe : null,
      demotion: result.demotion && result.demotion.happened ? result.demotion.tribe : null,
      meta: meta || null
    });
    if (s.history.length > 200) s.history = s.history.slice(-200);
    emit('tribes');
    return s;
  }

  /* ---------- Preuves de mémoire (Protocole 02) ---------- */
  const SEALS = ['decouvert', 'retrouve', 'retenu', 'ancre'];

  function dayKey(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  /** Une seule preuve admissible par extrait, par mode et par jour. */
  function addEvidence(ev) {
    state.evidences = state.evidences || [];
    const at = ev.at || Date.now();
    // Un exercice guidé ou à choix ne devient jamais une preuve de rappel.
    if (ev.autonomous !== true) return { added: false, reason: 'non_autonome' };
    if (ev.modality !== 'voice') return { added: false, reason: 'modalite_non_vocale' };
    if (!Number.isFinite(ev.score) || ev.score < 9 || ev.score > 10 || ev.assistance || ev.simulated || !getPassage(ev.passageId)) return { added: false, reason: 'preuve_invalide' };
    const kind = ev.kind === 'reference' ? 'reference' : 'recitation';
    const day = dayKey(at);
    const exists = state.evidences.some((e) => e.passageId === resolveId(ev.passageId) && e.kind === kind && dayKey(e.at) === day && validEvidence(e, getPassage(ev.passageId)));
    if (exists) return { added: false, reason: 'deja_ce_jour' };
    const p = getPassage(ev.passageId);
    const version = (PV.CORPUS_META && PV.CORPUS_META.version) || 'v05-700';
    const rec = {
      id: uid('ev'),
      at,
      day,
      passageId: p.id,
      kind,
      autonomous: ev.autonomous !== false,
      modality: ev.modality || 'voice',
      corpusVersion: version,
      excerptKey: excerptKeyOf(p),
      excerptText: p.excerpt || p.text,
      score: typeof ev.score === 'number' ? ev.score : null,
      mode: ev.mode || null,
      track: ev.track || null,
      assistance: ev.assistance || null,
      translation: p.translation,
      confidence: Number.isFinite(ev.confidence) ? ev.confidence : null
    };
    state.evidences.push(rec);
    if (state.evidences.length > 5000) state.evidences = state.evidences.slice(-5000);
    emit('evidence');
    return { added: true, evidence: rec, seal: sealFor(ev.passageId, kind) };
  }

  function validEvidence(e, passage) {
    return !!passage && !e.legacy && !e.simulated && e.autonomous === true && e.modality === 'voice' &&
      Number.isFinite(e.score) && e.score >= 9 && e.score <= 10 && !e.assistance &&
      (!e.translation || e.translation === passage.translation) &&
      e.corpusVersion === ((PV.CORPUS_META && PV.CORPUS_META.version) || 'v05-700') &&
      e.excerptKey === excerptKeyOf(passage) &&
      (!e.excerptText || e.excerptText === (passage.excerpt || passage.text));
  }

  /** Sceau courant : Retrouvé (1), Retenu (2), Ancré (3 jours distincts et ≥10 jours).
      Une preuve d'une autre version d'extrait, guidée ou à choix, ne compte jamais. */
  function sealFor(passageId, kind, until = Date.now()) {
    const k = kind === 'reference' ? 'reference' : 'recitation';
    const p = getPassage(passageId);
    const list = (state.evidences || [])
      .filter((e) => e.passageId === p?.id && e.kind === k && e.at <= until && validEvidence(e, p))
      .sort((a, b) => a.at - b.at);
    if (!list.length) return { level: 0, seal: 'decouvert', days: 0, spanDays: 0 };
    const days = [];
    for (const e of list) if (!days.includes(e.day)) days.push(e.day);
    const span = days.length > 1 ? Math.floor((list[list.length - 1].at - list[0].at) / 86400000) : 0;
    let seal = 'retrouve';
    if (days.length >= 2) seal = 'retenu';
    if (days.length >= 3 && span >= 10) seal = 'ancre';
    else if (days.length >= 3) seal = 'maitrise_probable';
    return { level: seal === 'maitrise_probable' ? 2 : SEALS.indexOf(seal), seal, days: days.length, spanDays: span };
  }

  function evidencesFor(passageId, kind) {
    return (state.evidences || []).filter((e) => e.passageId === passageId && (!kind || e.kind === kind));
  }

  /* ---------- Espacement des révisions (parcours d'entraînement) ---------- */
  const SPACING_DAYS = [1, 3, 7, 14, 30, 60];

  function spacingFor(passageId) {
    return (state.flags.spacing || {})[passageId] || null;
  }

  function scheduleReview(passageId, stage) {
    state.flags.spacing = state.flags.spacing || {};
    const current = state.flags.spacing[passageId];
    const nextStage = Math.min(SPACING_DAYS.length - 1, stage !== undefined ? stage : (current?.stage ?? -1) + 1);
    const days = SPACING_DAYS[nextStage];
    state.flags.spacing[passageId] = {
      stage: nextStage,
      days,
      lastAt: Date.now(),
      next: PV.util.addDays(Date.now(), days)
    };
    emit('spacing');
    return state.flags.spacing[passageId];
  }

  function dueReviews(now) {
    const at = now || Date.now();
    return Object.entries(state.flags.spacing || {})
      .filter(([, v]) => v.next <= at)
      .sort((a, b) => a[1].next - b[1].next)
      .map(([id]) => getPassage(id))
      .filter(Boolean);
  }

  function learned(passage) {
    return !!passage && (state.flags.discovered || {})[passage.id] === excerptKeyOf(passage);
  }

  function recordLearning(passage, activity, assisted = false) {
    if (!passage) return;
    state.flags.discovered ||= {};
    state.flags.discovered[passage.id] = excerptKeyOf(passage);
    state.events.push({ id: uid('ev'), type: 'learning', passageId: passage.id,
      excerptKey: excerptKeyOf(passage), translation: passage.translation,
      activity, assisted, at: Date.now() });
    PV.study?.recordPractice(passage, activity, assisted);
    emit('learning');
  }

  function setLearningPlan(objective, rhythm, theme, reason, previous) {
    Object.assign(state.prefs, { objective, learningRhythm: rhythm, learningThemes: theme ? [theme] : [] });
    state.events.push({ id:uid('ev'), type:'plan_updated', at:Date.now(), objective, previous, rhythm, theme, reason });
    emit('learning-plan');
  }

  function resetSpacing(passageId) {
    if (state.flags.spacing) delete state.flags.spacing[passageId];
    emit('spacing');
  }

  /* ---------- Corpus ---------- */
  let INDEX = new Map();
let LEGACY = new Map();

  function setCorpus(list) {
    PV.corpus = list;
    PV.CATEGORIES = (window.PV_CORPUS_META_V05 && window.PV_CORPUS_META_V05.categories) || window.PV_CATEGORIES || [];
    PV.CORPUS_META = window.PV_CORPUS_META_V05 || window.PV_CORPUS_META || null;
    INDEX = new Map(list.map((p) => [p.id, p]));
    LEGACY = new Map();
    for (const p of list) {
      if (p.legacyId) {
        LEGACY.set(p.legacyId, p.id);
        INDEX.set(p.legacyId, p);
      }
    }
  }

  function getPassage(id) {
    return INDEX.get(id) || INDEX.get(LEGACY.get(id)) || PV.study?.customPassage(id) || null;
  }
  function allPassages() { return PV.corpus || []; }

  /** Résout un ancien identifiant vers l'identifiant V05 stable. */
  function resolveId(id) {
    const p = INDEX.get(id);
    return p ? p.id : id;
  }

  /* ---------- Réinitialisation / import ---------- */
  function reset(keepProfile = true) {
    const name = state.profile.name;
    const prefs = Object.assign({}, state.prefs, { demo: false });
    state = emptyState();
    state.prefs = prefs;
    if (keepProfile) state.profile.name = name;
    emit('reset');
  }

  function exportJSON() {
    return JSON.stringify({
      app: 'PRO VERSETS+',
      schema: SCHEMA,
      exportedAt: new Date().toISOString(),
      state
    }, null, 2);
  }

  function importJSON(text) {
    const data = JSON.parse(text);
    if (!data || data.schema !== SCHEMA || !data.state) {
      throw new Error('Fichier de sauvegarde non reconnu (schéma incompatible).');
    }
    state = Object.assign(emptyState(), data.state);
    emit('import');
  }

  PV.store = {
    get state() { return state; },
    get storageOK() { return storageOK; },
    load, save, subscribe, emit,
    setProfile, setPref, isDemo,
    addAttempt, attemptsFor, addSession, addActivity,
    addEngagement, updateEngagement, closeEngagement, activeEngagement, engagementToFollow, engagementById,
    markToReview, clearReview, toReview, startActivity,
    spacingFor, scheduleReview, dueReviews, resetSpacing, SPACING_DAYS, learned, recordLearning, setLearningPlan,
    tribesState, applyTribes, ensureTracks,
    addEvidence, sealFor, evidencesFor, SEALS, dayKey, excerptKeyOf, backupInfo, releaseBackupJSON, restoreBackup, noteRecent, recentIds,
    setCorpus, getPassage, allPassages, resolveId,
    reset, exportJSON, importJSON,
    get engagements() { return state.engagements; },
    get attempts() { return state.attempts; },
    get sessions() { return state.sessions; },
    get activities() { return state.activities; },
    get events() { return state.events.filter((event) => !['mastery_gain', 'mastery_loss'].includes(event.type)).concat(PV.mastery?.evidenceEvents() || []); },
    get evidences() { return state.evidences || []; },
    get migrations() { return state.migrations || {}; }
  };
})(window.PV = window.PV || {});



