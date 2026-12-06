# -*- coding: utf-8 -*-
"""Génère les douze emblèmes de tribus en SVG doré (256 × 256, fond transparent)."""
import os

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                   "assets", "img", "parcours")
os.makedirs(OUT, exist_ok=True)

HEAD = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
<defs>
  <linearGradient id="or" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#FFF8E2"/>
    <stop offset="30%" stop-color="#F5DCA6"/>
    <stop offset="62%" stop-color="#DFB05A"/>
    <stop offset="100%" stop-color="#96661F"/>
  </linearGradient>
  <filter id="relief" x="-20%" y="-20%" width="140%" height="150%">
    <feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#000" flood-opacity="0.5"/>
  </filter>
</defs>
<g filter="url(#relief)" fill="url(#or)" stroke="#5C3D0D" stroke-width="3.2"
   stroke-linejoin="round" stroke-linecap="round" transform="translate(16,16) scale(2.24)">
"""
FOOT = """</g>
<g fill="none" stroke="#FFF6DC" stroke-opacity="0.45" stroke-width="1.2"
   stroke-linecap="round" transform="translate(16,16) scale(2.24)">
%s
</g>
</svg>
"""

SYMBOLS = {
    # vagues
    "eau": (
        """<path d="M8 32 Q22 20 36 32 T64 32 T92 32 V44 Q78 32 64 44 T36 44 T8 44 Z"/>
<path d="M8 50 Q22 38 36 50 T64 50 T92 50 V60 Q78 50 64 60 T36 60 T8 60 Z"/>
<path d="M12 68 Q24 58 36 68 T60 68 T84 68 V76 Q72 68 60 76 T36 76 T12 76 Z"/>""",
        """<path d="M12 30 Q24 22 36 30"/>
<path d="M12 48 Q24 40 36 48"/>"""
    ),
    # tour
    "tour": (
        """<path d="M18 88 V46 h10 V30 h8 v14 h12 V30 h8 v14 h12 V30 h8 v16 h10 v42 z"/>
<path d="M42 88 V68 a8 8 0 0 1 16 0 v20 z" fill="#7A5218"/>""",
        """<path d="M24 44 V36"/>
<path d="M70 44 V36"/>
<path d="M36 34 v6 M60 34 v6"/>"""
    ),
    # tunique
    "tunique": (
        """<path d="M30 20 h40 l14 14 -8 7 v47 H26 V41 l-8 -7 z"/>
<rect x="38" y="34" width="24" height="20" rx="3" fill="#7A5218" stroke="#5C3D0D"/>
<path d="M26 62 h48" stroke="#5C3D0D" stroke-width="4"/>
<path d="M40 38 h6 v6 h-6 z M52 38 h6 v6 h-6 z M40 48 h6 v6 h-6 z M52 48 h6 v6 h-6 z" fill="#FFF3C4" stroke="none"/>""",
        """<path d="M34 24 l16 12 16-12"/>"""
    ),
    # loup
    "loup": (
        """<path d="M50 16 L26 30 L20 54 L30 78 L50 90 L70 78 L80 54 L74 30 Z"/>
<path d="M50 16 L40 34 L60 34 Z" fill="#7A5218"/>
<circle cx="38" cy="52" r="4" fill="#5C3D0D"/>
<circle cx="62" cy="52" r="4" fill="#5C3D0D"/>
<path d="M50 60 L44 72 L50 76 L56 72 Z" fill="#5C3D0D"/>
<path d="M30 78 L22 86 L36 84 Z" fill="#5C3D0D"/>
<path d="M70 78 L78 86 L64 84 Z" fill="#5C3D0D"/>""",
        """<path d="M30 34 L40 26"/>
<path d="M70 34 L60 26"/>"""
    ),
    # épée
    "epee": (
        """<path d="M50 6 L60 22 V56 H40 V22 Z"/>
<path d="M30 58 h40 v9 H30 z"/>
<path d="M45 67 h10 v15 h-10 z"/>
<circle cx="50" cy="88" r="7"/>""",
        """<path d="M50 14 V52"/>
<path d="M34 62 h32"/>"""
    ),
    # olivier
    "olivier": (
        """<path d="M14 88 Q40 62 86 16" stroke="#5C3D0D" stroke-width="6" fill="none"/>
<ellipse cx="34" cy="70" rx="11" ry="6" transform="rotate(-40 34 70)"/>
<ellipse cx="46" cy="56" rx="11" ry="6" transform="rotate(-40 46 56)"/>
<ellipse cx="58" cy="42" rx="11" ry="6" transform="rotate(-40 58 42)"/>
<ellipse cx="70" cy="30" rx="11" ry="6" transform="rotate(-40 70 30)"/>
<ellipse cx="40" cy="82" rx="11" ry="6" transform="rotate(30 40 82)"/>
<ellipse cx="58" cy="66" rx="11" ry="6" transform="rotate(30 58 66)"/>
<ellipse cx="74" cy="50" rx="11" ry="6" transform="rotate(30 74 50)"/>
<circle cx="62" cy="58" r="5" fill="#7A5218"/>
<circle cx="48" cy="74" r="5" fill="#7A5218"/>""",
        """<path d="M22 84 Q48 58 82 24"/>"""
    ),
    # biche
    "biche": (
        """<path d="M50 34 L34 24 L30 8 L40 18 L44 8 L46 22 L54 22 L56 8 L60 18 L70 8 L66 24 Z"/>
<path d="M50 34 V48"/>
<path d="M34 52 a16 16 0 0 1 32 0 v16 a16 16 0 0 1 -32 0 z"/>
<path d="M34 52 L22 44 L26 56 Z"/>
<path d="M66 52 L78 44 L74 56 Z"/>
<circle cx="42" cy="62" r="3.4" fill="#5C3D0D"/>
<circle cx="58" cy="62" r="3.4" fill="#5C3D0D"/>
<path d="M50 70 L46 76 L50 78 L54 76 Z" fill="#5C3D0D"/>""",
        """<path d="M42 16 L44 30"/>
<path d="M58 16 L56 30"/>"""
    ),
    # soleil
    "soleil": (
        """<circle cx="50" cy="50" r="20"/>
<path d="M50 6 l6 16 h-12 z M50 94 l6-16 h-12 z M6 50 l16-6 v12 z M94 50 l-16-6 v12 z"/>
<path d="M20 20 l14 10 -10 10 z M80 20 l-14 10 10 10 z M20 80 l14-10 -10-10 z M80 80 l-14-10 10-10 z"/>""",
        """<circle cx="44" cy="42" r="6"/>"""
    ),
    # navire
    "navire": (
        """<path d="M16 70 h68 l-10 18 H26 z"/>
<path d="M48 14 v56" stroke="#5C3D0D" stroke-width="5"/>
<path d="M50 18 L82 50 H50 Z"/>
<path d="M46 26 L20 54 H46 Z" fill="#7A5218"/>""",
        """<path d="M24 74 h52"/>"""
    ),
    # serpent
    "serpent": (
        """<path d="M18 84 Q18 62 40 62 T62 42 T84 22" stroke="#5C3D0D" stroke-width="11" fill="none"/>
<path d="M18 84 Q18 62 40 62 T62 42 T84 22" stroke="url(#or)" stroke-width="7" fill="none"/>
<path d="M78 12 l14 10 -12 12 z"/>
<circle cx="86" cy="20" r="2.4" fill="#5C3D0D"/>""",
        """<path d="M24 78 Q26 66 40 66"/>"""
    ),
    # gerbe
    "gerbe": (
        """<path d="M50 92 V20" stroke="#5C3D0D" stroke-width="5"/>
<ellipse cx="42" cy="30" rx="7" ry="12" transform="rotate(-25 42 30)"/>
<ellipse cx="58" cy="30" rx="7" ry="12" transform="rotate(25 58 30)"/>
<ellipse cx="38" cy="48" rx="7" ry="12" transform="rotate(-25 38 48)"/>
<ellipse cx="62" cy="48" rx="7" ry="12" transform="rotate(25 62 48)"/>
<ellipse cx="36" cy="66" rx="7" ry="12" transform="rotate(-25 36 66)"/>
<ellipse cx="64" cy="66" rx="7" ry="12" transform="rotate(25 64 66)"/>
<path d="M38 74 h24 v8 H38 z" fill="#7A5218"/>""",
        """<path d="M50 24 V84"/>"""
    ),
    # lion
    "lion": (
        """<path d="M50 8 l10 10 14-2 2 14 12 8-6 14 6 14-12 8-2 14-14-2-10 10-10-10-14 2-2-14-12-8 6-14-6-14 12-8 2-14 14 2 z"/>
<circle cx="50" cy="52" r="20" fill="#7A5218"/>
<circle cx="42" cy="48" r="3.6" fill="#5C3D0D"/>
<circle cx="58" cy="48" r="3.6" fill="#5C3D0D"/>
<path d="M50 56 L44 64 L50 68 L56 64 Z" fill="#5C3D0D"/>""",
        """<path d="M50 14 l4 8"/>"""
    ),
}

for name, (body, light) in SYMBOLS.items():
    svg = HEAD + body + "\n" + (FOOT % light)
    with open(os.path.join(OUT, "emblem_%s.svg" % name), "w", encoding="utf-8") as f:
        f.write(svg)
    print("emblem_%s.svg" % name)
print("12 emblèmes générés")
