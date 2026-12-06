# -*- coding: utf-8 -*-
"""Intègre les découpes de la référence : emblèmes, château, logo, bouclier."""
import io
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, "assets", "js", "screens", "parcours.js")
s = io.open(p, encoding="utf-8").read()


def rep(old, new):
    global s
    assert old in s, old[:70]
    s = s.replace(old, new, 1)


# 1) table des découpes + fonction emblème
rep("""  function tribeAt(i) { return PV.tribes.TRIBES[clamp(i, 0, 11)]; }
  function emblem(name, size, cls) {
    return h('span', { class: cls || 'ph-emblem-svg', html: PV.emblems.svg(name, { size: size || 30 }) });
  }""",
"""  function tribeAt(i) { return PV.tribes.TRIBES[clamp(i, 0, 11)]; }

  // Découpes de la référence (placeholders) — les autres tribus gardent le vecteur.
  const CROPS = {
    eau: 'assets/img/parcours/emblem-eau.png',
    tour: 'assets/img/parcours/emblem-tour.png',
    tunique: 'assets/img/parcours/emblem-tunique.png',
    loup: 'assets/img/parcours/emblem-loup.png',
    gerbe: 'assets/img/parcours/emblem-gerbe.png'
  };
  function emblem(name, size, cls) {
    const src = CROPS[name];
    if (src) {
      return h('span', { class: 'ph-emblem-img ' + (cls || ''), style: { width: (size || 30) + 'px', height: (size || 30) + 'px' } },
        h('img', { src, alt: '', loading: 'lazy' }));
    }
    return h('span', { class: cls || 'ph-emblem-svg', html: PV.emblems.svg(name, { size: size || 30 }) });
  }
  function heroEmblem(name) {
    const src = CROPS[name];
    if (src) return h('span', { class: 'ph-hex-img' }, h('img', { src, alt: '' }));
    return h('span', { class: 'ph-oct' }, emblem(name, 48));
  }""")

# 2) héros : emblème image
rep("""      h('div', { class: 'ph-emblem-col' },
        h('span', { class: 'ph-oct' }, emblem(tribe.emblem, 48))),""",
"""      h('div', { class: 'ph-emblem-col' },
        heroEmblem(tribe.emblem)),""")

# 3) en-tête : logo découpé
rep("""      h('div', { class: 'ph-brand' },
        h('span', { class: 'ph-brand-mark', html: PV.emblems.svg('lion', { size: 26 }) }),
        h('span', { class: 'ph-brand-word' }, 'Pro Versets+')),""",
"""      h('div', { class: 'ph-brand' },
        h('span', { class: 'ph-brand-img' }, h('img', { src: 'assets/img/parcours/logo.png', alt: 'Pro Versets+' }))),""")

# 4) carte : château découpé
rep("""      h('div', { class: 'ph-land', 'aria-hidden': 'true' },
        h('div', { class: 'ph-castle', html: castleSvg() }),
        h('div', { class: 'ph-hill' }),
        h('div', { class: 'ph-hill2' })),""",
"""      h('div', { class: 'ph-land', 'aria-hidden': 'true' },
        h('img', { class: 'ph-castle-img', src: 'assets/img/parcours/castle.png', alt: '' }),
        h('div', { class: 'ph-hill' }),
        h('div', { class: 'ph-hill2' })),""")

# 5) prochaine étape : bouclier découpé si Benjamin
rep("""            h('span', { class: 'ph-next-badge' }, emblem(next.emblem, 24), next.name))""",
"""            h('span', { class: 'ph-next-badge' },
              next.name === 'Benjamin'
                ? h('img', { class: 'ph-next-shield', src: 'assets/img/parcours/shield.png', alt: '' })
                : emblem(next.emblem, 24),
              next.name))""")

# 6) JOUER dans la colonne de droite
rep("""      mapPanel(st, idx),
      h('div', { class: 'ph-side' },
        nextCard(next, prog.missing),
        activityCard(st, idx),
        rewardsCard(st, tribe, idx))));

    wrap.appendChild(h('button', { class: 'ph-play', onclick: chooseGame },
      h('span', { class: 'ph-play-ic', html: icon('play') }), 'JOUER'));""",
"""      mapPanel(st, idx),
      h('div', { class: 'ph-side' },
        nextCard(next, prog.missing),
        activityCard(st, idx),
        rewardsCard(st, tribe, idx))));

    wrap.querySelector('.ph-side').appendChild(h('button', { class: 'ph-play', onclick: chooseGame },
      h('span', { class: 'ph-play-ic', html: icon('play') }), 'JOUER'));""")

# 7) supprimer l'ancien castleSvg inutilisé
start = s.index("  function castleSvg() {")
end = s.index("  /* ---------- Cartes ---------- */")
s = s[:start] + s[end:]

io.open(p, "w", encoding="utf-8").write(s)
print("parcours crops ok")
