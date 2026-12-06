# -*- coding: utf-8 -*-
"""Ajustements du module Parcours pour les deux voies et les seuils cumulés."""
import io
import os
import sys

PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    "assets", "js", "screens", "parcours.js")

src = io.open(PATH, encoding="utf-8").read()
REPL = [
    ("    const state = i < st.tribeIndex ? 'done' : i === st.tribeIndex ? 'current' : 'locked';",
     "    const cur = PV.tribes.tribeForBalance(st.balance);\n    const state = i < cur ? 'done' : i === cur ? 'current' : 'locked';"),

    ("    const nextProt = next ? PV.tribes.PROTECTION[PV.store.tribesState().tribeIndex + 1] : 0;\n    const inTribe = Math.max(0, st.balance - tribe.entry);",
     "    const inTribe = Math.max(0, st.balance - tribe.entry);"),

    ("        h('div', null, h('span', { class: 'pc-rew-star', html: icon('diamond') }), h('b', null, `+${nextProt || 0}`), h('small', null, 'bonus')),",
     "        h('div', null, h('span', { class: 'pc-rew-star', html: icon('diamond') }), h('b', null, String(st.balance)), h('small', null, 'cumulées')),"),

    ("    const locked = i > st.tribeIndex;",
     "    const cur = PV.tribes.tribeForBalance(st.balance);\n    const locked = i > cur;"),

    ("      class: 'pc-rew' + (i < st.tribeIndex ? ' owned' : i === st.tribeIndex ? ' current' : ' locked'),",
     "      class: 'pc-rew' + (i < PV.tribes.tribeForBalance(st.balance) ? ' owned' : i === PV.tribes.tribeForBalance(st.balance) ? ' current' : ' locked'),"),

    ("      period: `${st.balance} étoiles · ${PV.tribes.TRIBES[st.tribeIndex].name}`,",
     "      period: `${st.balance} étoiles · ${PV.tribes.TRIBES[PV.tribes.tribeForBalance(st.balance)].name}`,"),

    ("          PV.ui.statChip('Palier', `${st.tribeIndex + 1} / 12`)),",
     "          PV.ui.statChip('Palier', `${PV.tribes.tribeForBalance(st.balance) + 1} / 12`)),"),

    ("    const level = PV.tribes.tierGroup(st.tribeIndex);",
     "    const idx = PV.tribes.tribeForBalance(st.balance);\n    const level = PV.tribes.tierGroup(idx);"),

    ("      period: `Palier ${st.tribeIndex + 1} · difficulté ${PV.scoring.LEVEL_LABEL[level]}`,",
     "      period: `Palier ${idx + 1} · difficulté ${PV.scoring.LEVEL_LABEL[level]} · voie ${PV.store.state.prefs.parcoursTrack === 'motsref' ? 'Mots & référence' : 'Dictée'}`,"),

    ("  function playTier(gameMode) {\n    const st = PV.store.tribesState();\n    const level = PV.tribes.tierGroup(st.tribeIndex);",
     "  function playTier(gameMode) {\n    const track = PV.store.state.prefs.parcoursTrack === 'motsref' ? 'motsref' : 'dictee';\n    const st = PV.store.tribesState(track);\n    const idx = PV.tribes.tribeForBalance(st.balance);\n    const level = PV.tribes.tierGroup(idx);"),

    ("      parcours: true, tribe: st.tribeIndex",
     "      parcours: true, tribe: idx, track: track,\n      gameMode: track === 'motsref' ? 'text' : 'voice'"),
]

missing = []
for old, new in REPL:
    if old not in src:
        missing.append(old[:70])
        continue
    src = src.replace(old, new, 1)

if missing:
    print("NON TROUVÉ :")
    for m in missing:
        print("  -", m)
    sys.exit(1)

io.open(PATH, "w", encoding="utf-8").write(src)
print("ok", len(REPL), "remplacements")
