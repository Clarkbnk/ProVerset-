# -*- coding: utf-8 -*-
"""Correctif V05 : migration traçable, quarantaine des anciennes tentatives,
versionnage des preuves et sauvegarde/restauration."""
import io
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, "assets", "js", "core", "store.js")
src = io.open(PATH, encoding="utf-8").read()


def rep(old, new, count=1):
    global src
    assert old in src, old[:70]
    src = src.replace(old, new, count)


# 1) état : migrations
rep("      tracks: null,\n      evidences: [],", "      tracks: null,\n      evidences: [],\n      migrations: {},")

# 2) addAttempt : version de corpus et d'extrait
rep("""  function addAttempt(attempt) {
    const record = Object.assign({
      id: uid('att'),
      at: Date.now(),
      type: 'recitation',
      level: 'moyen',
      score: 0,
      max: 10,
      fidelity: 0,
      source: 'defi'
    }, attempt);""", """  function excerptKeyOf(p) {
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
    }, base);""")

# 3) quarantaine des anciennes tentatives dans les événements de maîtrise
rep("    const before = state.attempts.filter((a) => a.id !== record.id);",
    "    const before = state.attempts.filter((a) => a.id !== record.id && !a.legacy);")
rep("    const nextStatus = PV.mastery.statusOf(record.passageId, record.type, state.attempts);",
    "    const nextStatus = PV.mastery.statusOf(record.passageId, record.type, state.attempts.filter((a) => !a.legacy));")

# 4) attemptsFor : exclut les anciennes preuves par défaut
rep("""  function attemptsFor(passageId, type) {
    const target = resolveId(passageId);
    return state.attempts.filter((a) => (a.passageId === passageId || resolveId(a.passageId) === target) && (!type || a.type === type));
  }""", """  function attemptsFor(passageId, type, opts) {
    const target = resolveId(passageId);
    const includeLegacy = !!(opts && opts.includeLegacy);
    return state.attempts.filter((a) => (a.passageId === passageId || resolveId(a.passageId) === target)
      && (!type || a.type === type)
      && (includeLegacy || !a.legacy));
  }""")

# 5) addEvidence : version, extrait, modalité, autonomie
rep("""    const rec = {
      id: uid('ev'),
      at,
      day,
      passageId: ev.passageId,
      kind,
      autonomous: ev.autonomous !== false,
      score: typeof ev.score === 'number' ? ev.score : null,
      mode: ev.mode || null,
      track: ev.track || null,
      assistance: ev.assistance || null
    };""", """    const p = getPassage(ev.passageId);
    const version = (PV.CORPUS_META && PV.CORPUS_META.version) || 'v05-700';
    const rec = {
      id: uid('ev'),
      at,
      day,
      passageId: ev.passageId,
      kind,
      autonomous: ev.autonomous === true,
      modality: ev.modality || 'voice',
      corpusVersion: version,
      excerptKey: excerptKeyOf(p),
      score: typeof ev.score === 'number' ? ev.score : null,
      mode: ev.mode || null,
      track: ev.track || null,
      assistance: ev.assistance || null
    };""")

# 6) sealFor : même version + même extrait + autonomie + modalité vocale pour la récitation
rep("""  /** Sceau courant : Retrouvé (1), Retenu (2), Ancré (3 jours distincts et ≥10 jours). */
  function sealFor(passageId, kind) {
    const k = kind === 'reference' ? 'reference' : 'recitation';
    const list = (state.evidences || [])
      .filter((e) => e.passageId === passageId && e.kind === k && e.autonomous)
      .sort((a, b) => a.at - b.at);""", """  /** Sceau courant : Retrouvé (1), Retenu (2), Ancré (3 jours distincts et ≥10 jours).
      Une preuve d'une autre version d'extrait, guidée ou à choix, ne compte jamais. */
  function sealFor(passageId, kind) {
    const k = kind === 'reference' ? 'reference' : 'recitation';
    const p = getPassage(passageId);
    const version = (PV.CORPUS_META && PV.CORPUS_META.version) || 'v05-700';
    const key = excerptKeyOf(p);
    const list = (state.evidences || [])
      .filter((e) => e.passageId === passageId && e.kind === k && e.autonomous
        && e.corpusVersion === version && e.excerptKey === key
        && (k === 'reference' ? true : e.modality === 'voice'))
      .sort((a, b) => a.at - b.at);""")

# 7) migration au chargement + sauvegarde/restauration
rep("""  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { storageOK = false; }
    if (raw) {
      const parsed = safeParse(raw);
      if (parsed && parsed.schema === SCHEMA) {
        state = Object.assign(emptyState(), parsed, {
          prefs: Object.assign(emptyState().prefs, parsed.prefs || {}),
          profile: Object.assign(emptyState().profile, parsed.profile || {})
        });
        return;
      }
    }
    state = emptyState();
  }""", """  const BACKUP_KEY = 'pv.backup.v1';

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { storageOK = false; }
    if (raw) {
      const parsed = safeParse(raw);
      if (parsed && parsed.schema === SCHEMA) {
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
      const snapshot = {
        at: Date.now(),
        attempts: state.attempts.length,
        evidences: (state.evidences || []).length,
        tracks: state.tracks || null,
        flags: state.flags || null,
        prefs: state.prefs || null,
        profile: state.profile || null
      };
      try { localStorage.setItem(BACKUP_KEY, JSON.stringify({ at: snapshot.at, state: snapshot })); } catch (e) { /* quota */ }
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

  function backupInfo() {
    try {
      const raw = localStorage.getItem(BACKUP_KEY);
      if (!raw) return null;
      const b = JSON.parse(raw);
      return { at: b.at, attempts: b.state && b.state.attempts };
    } catch (e) { return null; }
  }

  /** Restauration vérifiée de la sauvegarde pré-migration (retour arrière). */
  function restoreBackup() {
    try {
      const raw = localStorage.getItem(BACKUP_KEY);
      if (!raw) return { ok: false, reason: 'aucune sauvegarde' };
      const b = JSON.parse(raw);
      if (!b || !b.state) return { ok: false, reason: 'sauvegarde invalide' };
      state = Object.assign(emptyState(), {
        attempts: [],
        prefs: Object.assign(emptyState().prefs, b.state.prefs || {}),
        profile: Object.assign(emptyState().profile, b.state.profile || {}),
        tracks: b.state.tracks || null,
        flags: b.state.flags || { seenIntro: false }
      });
      state.migrations = { restored: { at: Date.now(), from: b.at } };
      save();
      return { ok: true, at: b.at };
    } catch (e) {
      return { ok: false, reason: String(e.message || e) };
    }
  }""")

# 8) exports
rep("    addEvidence, sealFor, evidencesFor, SEALS, dayKey,",
    "    addEvidence, sealFor, evidencesFor, SEALS, dayKey, excerptKeyOf, backupInfo, restoreBackup,")
rep("    get evidences() { return state.evidences || []; }",
    "    get evidences() { return state.evidences || []; },\n    get migrations() { return state.migrations || {}; }")

io.open(PATH, "w", encoding="utf-8").write(src)
print("store patch ok")
