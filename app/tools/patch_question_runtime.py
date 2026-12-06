# -*- coding: utf-8 -*-
"""Chrono : texte et pause explicite ; hub de session ; CSS question."""
import io
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base = os.path.join(ROOT, "assets")


def patch(path, pairs):
    p = os.path.join(ROOT, path)
    s = io.open(p, encoding="utf-8").read()
    for old, new in pairs:
        assert old in s, (path, old[:60])
        s = s.replace(old, new, 1)
    io.open(p, "w", encoding="utf-8").write(s)


# play.js : texte du chrono + pause explicite
patch(os.path.join("assets", "js", "screens", "play.js"), [
    ("  function timerChip() {",
     """  function timerChipText() {
    if (!play.deadline) return '';
    const left = Math.max(0, Math.ceil((play.deadline - Date.now()) / 1000));
    const m = Math.floor(left / 60);
    return m + ':' + String(left % 60).padStart(2, '0');
  }

  /** Pause explicite : le temps de pause ne compte pas. */
  function setPaused(on) {
    if (on) {
      if (play.deadline && !play.pauseAt) play.pauseAt = Date.now();
    } else if (play.pauseAt && play.deadline) {
      play.deadline += Date.now() - play.pauseAt;
      play.pauseAt = null;
    }
  }

  function timerChip() {"""),
    ("PV.play = { start, submitTextResult, timerChip, mountTimer,",
     "PV.play = { start, submitTextResult, timerChip, timerChipText, pause: setPaused, mountTimer,"),
])

# session.js : hub
patch(os.path.join("assets", "js", "engine", "session.js"), [
    ("      timerMs: cfg.timerMs || null,",
     "      timerMs: cfg.timerMs || null,\n      hub: cfg.hub || null,"),
])

# parcours : hub
patch(os.path.join("assets", "js", "screens", "parcours.js"), [
    ("      parcours: true, tribe: idx, track,",
     "      parcours: true, tribe: idx, track, hub: 'parcours',"),
])

# défi : hub
patch(os.path.join("assets", "js", "screens", "defi.js"), [
    ("      format: setup.format,",
     "      format: setup.format,\n      hub: 'defi',"),
])
print("ok")
