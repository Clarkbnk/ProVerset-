"""Génère le guide de découverte Pro Versets+ au format mobile 9:16."""

from io import BytesIO
from pathlib import Path
import os

from PIL import Image, ImageOps
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas


APP = Path(__file__).resolve().parents[1]
ASSETS = APP / "assets"
OUTPUT = ASSETS / "guides" / "c-est-quoi-pro-versets-plus.pdf"
W, H, M = 450, 800, 34
INK, BLUE, EDGE = "#07142e", "#112b53", "#32577e"
WHITE, MUTED, GOLD, DEEP_GOLD = "#fff7df", "#d4e3f4", "#ffda79", "#ac7533"
FONT_DIR = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"


def font(alias, path, fallback):
    path = FONT_DIR / path
    if not path.exists():
        return fallback
    pdfmetrics.registerFont(TTFont(alias, str(path)))
    return alias


TITLE = font("GeorgiaBold", "georgiab.ttf", "Times-Bold")
BODY = font("Segoe", "segoeui.ttf", "Helvetica")
BOLD = font("SegoeBold", "segoeuib.ttf", "Helvetica-Bold")
ITALIC = font("GeorgiaItalic", "georgiai.ttf", "Times-Italic")

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
pdf = Canvas(str(OUTPUT), pagesize=(W, H), pageCompression=1, lang="fr-FR")
pdf.setTitle("C’est quoi Pro Versets+ ?")
pdf.setAuthor("Pro Versets+")
pdf.setSubject("Guide illustré pour lire, mémoriser et jouer avec des passages bibliques")


def fill(color):
    pdf.setFillColor(HexColor(color))


def stroke(color):
    pdf.setStrokeColor(HexColor(color))


def label(value, x, y, size=14, color=WHITE, face=BODY):
    fill(color)
    pdf.setFont(face, size)
    pdf.drawString(x, H-y, value)


def text(value, x, y, width, size=17, leading=24, color=MUTED, face=BODY):
    line = ""
    for word in value.split():
        next_line = f"{line} {word}".strip()
        if line and pdfmetrics.stringWidth(next_line, face, size) > width:
            label(line, x, y, size, color, face)
            y, line = y + leading, word
        else:
            line = next_line
    if line:
        label(line, x, y, size, color, face)
    return y + leading


def card(x, y, width, height, background=BLUE, border=EDGE, radius=17):
    fill(background)
    stroke(border)
    pdf.roundRect(x, H-y-height, width, height, radius, fill=1, stroke=1)


def art(relative, x, y, width, height, *, center=(.5, .5), shade=0, radius=0):
    with Image.open(ASSETS / relative) as source:
        image = ImageOps.fit(source.convert("RGB"), (width*2, height*2), centering=center)
    if shade:
        image = Image.blend(image, Image.new("RGB", image.size, (5, 17, 38)), shade)
    stream = BytesIO()
    image.save(stream, format="JPEG", quality=87, optimize=True)
    pdf.saveState()
    if radius:
        path = pdf.beginPath()
        path.roundRect(x, H-y-height, width, height, radius)
        pdf.clipPath(path, stroke=0, fill=0)
    pdf.drawImage(ImageReader(stream), x, H-y-height, width, height)
    pdf.restoreState()


def cutout(relative, x, y, width, height):
    with Image.open(ASSETS / relative) as source:
        image = ImageOps.contain(source.convert("RGBA"), (width*2, height*2))
    pdf.drawImage(ImageReader(image), x+(width-image.width/2)/2, H-y-height,
                  image.width/2, image.height/2, mask="auto")

def line(y, left=M, right=W-M, color=EDGE):
    stroke(color)
    pdf.setLineWidth(.8)
    pdf.line(left, H-y, right, H-y)


def base(section):
    pdf.linearGradient(0, 60, W, H, [HexColor(INK), HexColor("#143e70")], extend=True)
    label("PRO VERSETS+", M, 43, 12, GOLD, BOLD)
    fill(MUTED)
    pdf.setFont(BOLD, 10)
    pdf.drawRightString(W-M, H-43, section.upper())
    line(58)


def footer(number):
    line(757)
    label("PRO VERSETS+  /  GUIDE DE DÉCOUVERTE", M, 777, 9, MUTED, BOLD)
    fill(GOLD)
    pdf.setFont(BOLD, 10)
    pdf.drawRightString(W-M, H-777, f"{number:02} / 06")
    pdf.showPage()


def heading(first, second, y=115):
    label(first, M, y, 35, WHITE, TITLE)
    label(second, M, y+44, 35, GOLD, TITLE)


def numbered(n, title, body, y):
    card(M, y-22, 30, 30, "#4b381d", DEEP_GOLD, 15)
    label(str(n), M+11, y-2, 13, GOLD, BOLD)
    label(title, M+44, y, 16, WHITE, BOLD)
    text(body, M+44, y+24, W-2*M-44, 14.5, 20)


def tag(value, x, y, width, active=False):
    card(x, y-18, width, 28, GOLD if active else INK, DEEP_GOLD if active else EDGE, 13)
    label(value, x+11, y, 12, INK if active else WHITE, BOLD)


def cover():
    base("Découvrir l’application")
    art("img/parcours/route-aube.webp", M, 371, W-2*M, 353, center=(.55,.52), shade=.1, radius=20)
    label("C’est quoi", M, 168, 52, WHITE, TITLE)
    label("Pro Versets+ ?", M, 224, 48, GOLD, TITLE)
    text("Un jeu pour découvrir la Bible, retrouver ses versets de mémoire et relever des défis ensemble.",
         M, 288, 360, 19, 28, WHITE)
    card(M+12, 605, W-2*M-24, 105, "#0a203d", "#668bb0")
    label("Lis. Retrouve. Rejoue.", M+29, 638, 23, GOLD, TITLE)
    text("Un passage lu aujourd’hui peut devenir un repère que tu emportes avec toi.",
         M+29, 668, W-2*M-58, 15, 21)
    footer(1)


def learn():
    base("Avancer")
    heading("De la lecture", "à la mémoire")
    text("Commence par lire, puis exerce-toi à retrouver les mots ou la référence. Tu peux t’entraîner sans note.",
         M, 204, W-2*M, 17, 24)
    card(M, 288, W-2*M, 205, "#0a2040", "#668bb0")
    label("EXEMPLE DE JEU · MOTS DU VERSET", 52, 321, 11, GOLD, BOLD)
    label("Philippiens 4:13", 52, 353, 21, WHITE, TITLE)
    label("« Je puis tout par celui qui me… »", 52, 393, 18, WHITE, ITALIC)
    tag("fortifie", 52, 434, 74, True)
    tag("console", 136, 434, 76)
    tag("protège", 222, 434, 78)
    label("Réponse de l’exemple en doré", 52, 467, 11, MUTED, BODY)
    numbered(1, "Mots du verset", "Retrouve les mots attendus à partir de la référence.", 542)
    numbered(2, "Retrouver la référence", "Pars de l’extrait, puis identifie le livre, le chapitre et le verset.", 616)
    numbered(3, "Réviser au bon moment", "La feuille de route t’aide à choisir les passages à retravailler.", 690)
    footer(2)


def challenge():
    base("Défi")
    heading("Un défi entre amis,", "même à distance")
    art("img/references/arena.webp", M, 190, W-2*M, 171, center=(.5,.60), radius=16)
    cutout("img/relief/coupe.webp", 167, 215, 116, 120)
    stat_width = 120
    for i, (number, description) in enumerate([("5","questions"),("30 s","par question"),("50","points maximum")]):
        x = M+i*(stat_width+11)
        card(x, 383, stat_width, 73, "#0d2447")
        label(number, x+12, 413, 23, GOLD, TITLE)
        label(description, x+12, 438, 12, WHITE, BODY)
    numbered(1, "Ouvre l’invitation", "Réserve ta place, puis rejoins la salle d’attente avant l’heure prévue.", 500)
    numbered(2, "Joue en direct", "Choisis une réponse par question. Chaque bonne réponse vaut 10 points.", 577)
    numbered(3, "Découvre ton résultat", "Consulte le classement et relis les passages dans la correction.", 654)
    label("Tu peux aussi jouer en solo ou entre amis sur un appareil.", M, 732, 13, GOLD, BOLD)
    footer(3)


def journey():
    base("Parcours")
    heading("La route des", "12 tribus")
    text("Pars de Ruben et gagne des étoiles en jouant en solo. Ta carte montre où tu en es et combien d’étoiles il faut pour atteindre la prochaine tribu.",
         M, 204, W-2*M, 16, 22)
    art("img/parcours/route-lumiere.webp", M, 300, W-2*M, 246, center=(.52,.64), shade=.12, radius=16)
    tag("Ruben", 57, 513, 62, True)
    tag("Siméon", 149, 474, 70)
    tag("Lévi", 237, 439, 55)
    card(M, 572, W-2*M, 145, "#0b2243", "#668bb0")
    label("Un objectif à chaque partie", M+16, 604, 20, GOLD, TITLE)
    text("À 20, 60 et 90 points, tu gagnes respectivement 1, 2 ou 3 étoiles. Le bilan détaille le résultat et t’indique la prochaine étape.",
         M+16, 634, W-2*M-32, 16, 23)
    footer(4)


def bible():
    base("Bible et lecture")
    heading("Lis le chapitre.", "Garde ce qui compte.")
    text("Depuis une correction, ouvre le passage dans la Bible Louis Segond 1910 et lis les versets autour.",
         M, 204, W-2*M, 17, 24)
    art("img/livre/horizon.webp", M, 280, W-2*M, 226, center=(.55,.53), shade=.15, radius=16)
    card(58, 333, 334, 150, "#fcf2dc", "#d5ae63", 14)
    label("PHILIPPIENS 4:13", 77, 365, 11, "#704a21", BOLD)
    label("Je puis tout par celui", 77, 399, 20, "#192b44", ITALIC)
    fill("#f5d87d")
    pdf.roundRect(73, H-431, 159, 26, 4, fill=1, stroke=0)
    label("qui me fortifie.", 77, 425, 20, "#192b44", ITALIC)
    label("Exemple de passage surligné", 77, 457, 11, "#553f2b", BOLD)
    numbered(1, "Surligne", "Repère les mots ou la phrase que tu veux garder.", 551)
    numbered(2, "Ajoute une note", "Garde une question ou une réflexion près du passage.", 620)
    numbered(3, "Reprends où tu t’es arrêté", "Retrouve ton point d’arrêt ou ouvre un autre chapitre.", 689)
    footer(5)


def first_step():
    base("Premiers pas")
    heading("Par quoi veux-tu", "commencer ?")
    text("Choisis ton premier pas selon ce que tu as envie de faire aujourd’hui.", M, 204, W-2*M, 17, 24)
    items = [
        ("Focus","Retrouve l’action conseillée pour aujourd’hui."),
        ("Avancer","Découvre un passage ou lance une révision."),
        ("Parcours","Joue en solo et avance de tribu en tribu."),
        ("Défi","Fais une partie ou invite tes amis."),
        ("Progression","Vois les passages acquis et ceux à renforcer.")
    ]
    for index, (title, description) in enumerate(items):
        y = 267+index*76
        card(M, y, W-2*M, 62, "#0d2549")
        label(title, M+16, y+25, 18, GOLD, TITLE)
        label(description, M+16, y+46, 13.5, WHITE)
    card(M, 667, W-2*M, 63, "#44351e", DEEP_GOLD)
    text("Tu as reçu une invitation ? Reviens au lien et réserve ta place pour ta première partie.",
         M+15, 693, W-2*M-30, 14, 18, WHITE, BOLD)
    footer(6)


for page in (cover, learn, challenge, journey, bible, first_step):
    page()
pdf.save()
print(OUTPUT)
