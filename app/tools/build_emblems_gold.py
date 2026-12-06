# -*- coding: utf-8 -*-
"""Emblèmes dorés à partir des pictogrammes de core/emblems.js (trait or + contour sombre)."""
import os
import re
import io

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EMB = os.path.join(ROOT, "assets", "js", "core", "emblems.js")
OUT = os.path.join(ROOT, "assets", "img", "parcours")
os.makedirs(OUT, exist_ok=True)

src = io.open(EMB, encoding="utf-8").read()
block = src[src.index("const GLYPHS = {"):src.index("};", src.index("const GLYPHS = {"))]
glyphs = dict(re.findall(r"(\w+):\s*'([^']*)'", block))
print("pictogrammes:", list(glyphs.keys()))

TPL = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="256" height="256">
<defs>
  <linearGradient id="or" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#FFF8E2"/>
    <stop offset="35%" stop-color="#F3D79A"/>
    <stop offset="70%" stop-color="#D9A94F"/>
    <stop offset="100%" stop-color="#9A6B24"/>
  </linearGradient>
  <filter id="halo" x="-30%" y="-30%" width="160%" height="170%">
    <feDropShadow dx="0" dy="1.4" stdDeviation="1.1" flood-color="#000" flood-opacity="0.55"/>
    <feDropShadow dx="0" dy="0" stdDeviation="0.9" flood-color="#FFD98A" flood-opacity="0.55"/>
  </filter>
</defs>
<g filter="url(#halo)" fill="none" stroke="#4A2F08" stroke-width="4.6"
   stroke-linecap="round" stroke-linejoin="round">{P}</g>
<g fill="none" stroke="url(#or)" stroke-width="2.3"
   stroke-linecap="round" stroke-linejoin="round">{P}</g>
</svg>
"""

for name, paths in glyphs.items():
    svg = TPL.replace("{P}", paths)
    with io.open(os.path.join(OUT, "emblem_%s.svg" % name), "w", encoding="utf-8") as f:
        f.write(svg)
    print("ok emblem_%s.svg" % name)
