# -*- coding: utf-8 -*-
"""Génère les icônes PWA de PRO VERSETS+ (bleu nuit / or champagne)."""
import os, math
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "icons")
os.makedirs(OUT, exist_ok=True)

NAVY = (7, 23, 53)
NAVY_LIGHT = (18, 48, 100)
GOLD = (189, 145, 67)
GOLD_LIGHT = (227, 192, 122)


def crown(draw, cx, cy, w, h, color):
    """Couronne stylisée, géométrie simple et lisible à petite taille."""
    left = cx - w / 2
    right = cx + w / 2
    top = cy - h / 2
    base_y = cy + h / 2
    pts = [
        (left, base_y - h * 0.12),
        (left + w * 0.06, top),
        (cx - w * 0.22, top + h * 0.42),
        (cx, top - h * 0.06),
        (cx + w * 0.22, top + h * 0.42),
        (right - w * 0.06, top),
        (right, base_y - h * 0.12),
    ]
    draw.polygon(pts, fill=color)
    draw.rounded_rectangle(
        [left, base_y - h * 0.16, right, base_y + h * 0.12],
        radius=int(h * 0.08), fill=color
    )


def make(size, pad_ratio=0.0, maskable=False):
    scale = 4  # suréchantillonnage pour un rendu net
    S = size * scale
    img = Image.new("RGBA", (S, S), NAVY + (255,))

    # halo central
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([S * 0.12, S * 0.02, S * 0.88, S * 0.78], fill=NAVY_LIGHT + (190,))
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.06))
    img = Image.alpha_composite(img, glow)

    d = ImageDraw.Draw(img)

    inset = S * (0.14 if maskable else 0.10)
    # anneau doré
    d.rounded_rectangle([inset, inset, S - inset, S - inset],
                        radius=int(S * 0.22), outline=GOLD + (110,), width=max(2, int(S * 0.006)))

    cw = S * (0.46 if maskable else 0.52)
    crown(d, S / 2, S * 0.46, cw, cw * 0.62, GOLD)

    # reflet supérieur de la couronne
    crown_pts_glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd2 = ImageDraw.Draw(crown_pts_glow)
    crown(gd2, S / 2, S * 0.44, cw * 0.96, cw * 0.60, GOLD_LIGHT + (70,))
    img = Image.alpha_composite(img, crown_pts_glow.filter(ImageFilter.GaussianBlur(S * 0.01)))

    # deux traits d'assise (livre stylisé)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([S * 0.30, S * 0.69, S * 0.70, S * 0.715], radius=int(S * 0.012),
                        fill=GOLD_LIGHT + (150,))
    d.rounded_rectangle([S * 0.36, S * 0.755, S * 0.64, S * 0.775], radius=int(S * 0.01),
                        fill=GOLD + (90,))

    return img.resize((size, size), Image.LANCZOS)


for s in (192, 512):
    make(s).save(os.path.join(OUT, f"icon-{s}.png"))
make(512, maskable=True).save(os.path.join(OUT, "maskable-512.png"))
make(180).save(os.path.join(OUT, "apple-touch-icon.png"))

print("Icônes générées dans", OUT)
