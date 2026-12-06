# -*- coding: utf-8 -*-
"""Construit le classeur Excel de mise à jour de PRO VERSETS+."""
import json
import os
import re
import sys

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "livrables", "Pro_Versets_Plus_Classeur_Mise_a_Jour.xlsx")

NAVY = "0B1F3A"
NAVY_LIGHT = "14345F"
GOLD = "E3C07A"
GOLD_DARK = "B98C3E"
IVORY = "F6F2E6"
LINE = "D9D2C0"
RED = "F8D7DA"
GREEN = "D8F0DD"
AMBER = "FCEBC8"


def load_corpus():
    path = os.path.join(ROOT, "assets", "js", "data", "corpus.js")
    src = open(path, encoding="utf-8").read()
    start = src.index("window.PV_CORPUS = ") + len("window.PV_CORPUS = ")
    end = src.rindex(";")
    return json.loads(src[start:end])


def load_meta():
    path = os.path.join(ROOT, "assets", "js", "data", "corpus.js")
    src = open(path, encoding="utf-8").read()
    cat_start = src.index("window.PV_CATEGORIES = ") + len("window.PV_CATEGORIES = ")
    cat_end = src.index(";", cat_start)
    categories = json.loads(src[cat_start:cat_end])
    meta_start = src.index("window.PV_CORPUS_META = ") + len("window.PV_CORPUS_META = ")
    meta_end = src.index(";", meta_start)
    meta = json.loads(src[meta_start:meta_end])
    meta["categories"] = [{"name": c} for c in categories]
    return meta


def style_title(ws, row, text, span):
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=span)
    c = ws.cell(row=row, column=1, value=text)
    c.font = Font(name="Calibri", size=16, bold=True, color=IVORY)
    c.fill = PatternFill("solid", fgColor=NAVY)
    c.alignment = Alignment(vertical="center", horizontal="left", indent=1)
    ws.row_dimensions[row].height = 34


def style_header(ws, row, headers, widths):
    for i, (h, w) in enumerate(zip(headers, widths), start=1):
        c = ws.cell(row=row, column=i, value=h)
        c.font = Font(name="Calibri", size=9, bold=True, color=GOLD)
        c.fill = PatternFill("solid", fgColor=NAVY)
        c.alignment = Alignment(vertical="center", horizontal="center", wrap_text=True)
        c.border = Border(bottom=Side(style="thin", color=GOLD_DARK))
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.row_dimensions[row].height = 40


def zebra(ws, first, last, span):
    rng = f"A{first}:{get_column_letter(span)}{last}"
    ws.conditional_formatting.add(
        rng,
        FormulaRule(formula=[f"MOD(ROW(),2)=0"], fill=PatternFill("solid", fgColor="F4F1E8")),
    )


def border_all(ws, first, last, span):
    thin = Side(style="thin", color=LINE)
    for r in range(first, last + 1):
        for c in range(1, span + 1):
            ws.cell(row=r, column=c).border = Border(left=thin, right=thin, top=thin, bottom=thin)
            ws.cell(row=r, column=c).alignment = Alignment(vertical="top", wrap_text=False)


def add_list(ws, rng, values):
    formula = values if isinstance(values, str) else '"' + ",".join(values) + '"'
    formula = formula.lstrip("=")
    dv = DataValidation(
        type="list", formula1=formula, allow_blank=True, showDropDown=False,
        showErrorMessage=True, showInputMessage=True,
    )
    dv.error = "Valeur hors liste"
    dv.errorTitle = "Valeur invalide"
    dv.prompt = "Choisir dans la liste"
    ws.add_data_validation(dv)
    dv.add(rng)


def build():
    corpus = load_corpus()
    meta = load_meta()
    books = [{"name": b} for (_, b) in sorted({(p["bookIndex"], p["book"]) for p in corpus})]
    categories = [c["name"] if isinstance(c, dict) else c for c in meta.get("categories", [])]
    if not categories:
        categories = sorted({p["category"] for p in corpus})

    wb = Workbook()

    # ------------------------------------------------------------------ Lisez-moi
    ws = wb.active
    ws.title = "Lisez-moi"
    ws.sheet_view.showGridLines = False
    style_title(ws, 1, "PRO VERSETS+ — Classeur de mise à jour", 6)
    ws.merge_cells("A2:F2")
    ws["A2"] = "Version 1.0 · 30 novembre 2026 · © bnk+ · à conserver avec le corpus de production"
    ws["A2"].font = Font(size=10, italic=True, color="5A5344")
    ws.row_dimensions[2].height = 22

    blocks = [
        ("1. À quoi sert ce classeur",
         "Il contient tout ce qu'il faut pour mettre à jour les passages, les questions, les catégories, "
         "le barème du parcours, les traductions et le journal des modifications. Les formules de contrôle "
         "signalent les erreurs avant l'import."),
        ("2. Ordre de travail conseillé",
         "a) Onglet « Passages » : corriger le texte, la catégorie, les thèmes, les mots-clés, la difficulté.\n"
         "b) Onglet « Questions » : ajouter ou ajuster les questions si vous ne voulez pas celles générées "
         "automatiquement (facultatif).\n"
         "c) Onglet « Contrôles » : corriger jusqu'à ce que tout soit OK.\n"
         "d) Onglet « Import_CSV » : exporter en CSV puis importer dans Admin → Corpus."),
        ("3. Règles de saisie",
         "• Ne jamais modifier la colonne « id » d'un passage existant : elle relie l'historique du joueur.\n"
         "• Un seul passage par référence : book + chapitre + verset de début + verset de fin.\n"
         "• Les thèmes et mots-clés se séparent par « ; » ou « | ».\n"
         "• Le texte doit être exact, avec les accents et la ponctuation d'origine.\n"
         "• L'extrait (colonnes P et Q) doit rester à l'intérieur du texte : P ≥ 0 et Q ≤ longueur."),
        ("4. Import dans l'application",
         "Admin → Corpus → choisir le CSV exporté depuis « Import_CSV ». Colonnes attendues : "
         "book;chapter;start;end;text;category;themes;keywords;difficulty. "
         "Séparateur ; , ou tabulation. L'application valide le livre, les versets, la catégorie, "
         "les doublons de référence et la longueur du texte."),
        ("5. Ce qui n'est pas encore importé automatiquement",
         "La banque « Questions » est prête (structure, listes, exemples) mais l'écran Admin actuel n'importe "
         "que les passages. Les questions sont aujourd'hui générées depuis les passages ; cet onglet sert "
         "à préparer les questions imposées et à documenter les choix éditoriaux."),
        ("6. Couleurs",
         "Or = à remplir ou à valider. Vert = conforme. Rouge = erreur bloquante à corriger avant import."),
    ]
    r = 4
    for title, text in blocks:
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
        c = ws.cell(row=r, column=1, value=title)
        c.font = Font(size=11, bold=True, color=NAVY)
        c.fill = PatternFill("solid", fgColor=AMBER)
        c.alignment = Alignment(vertical="center", indent=1)
        ws.row_dimensions[r].height = 22
        r += 1
        ws.merge_cells(start_row=r, start_column=1, end_row=r + 3, end_column=6)
        c = ws.cell(row=r, column=1, value=text)
        c.font = Font(size=10, color="33302A")
        c.alignment = Alignment(vertical="top", wrap_text=True, indent=1)
        r += 5
    for i in range(1, 7):
        ws.column_dimensions[get_column_letter(i)].width = 22

    # ------------------------------------------------------------------ Passages
    ws = wb.create_sheet("Passages")
    headers = [
        "id", "rang", "book", "chapter", "start", "end", "text", "category", "themes", "keywords",
        "difficulty", "translation", "testament", "level", "popularity", "extract_start", "extract_end",        "actif", "statut", "notes", "ref (calculée)", "versets", "mots (calculés)", "niveau calculé",
        "extrait (calculé)", "contrôle",
    ]
    widths = [22, 6, 18, 8, 7, 7, 62, 22, 26, 22, 10, 12, 10, 7, 9, 8, 8, 7, 14, 26, 22, 8, 10, 9, 40, 34]
    style_title(ws, 1, "Passages — 500 entrées du corpus", len(headers))
    style_header(ws, 2, headers, widths)
    ws.freeze_panes = "C3"
    ws.auto_filter.ref = f"A2:{get_column_letter(len(headers))}502"

    from openpyxl.comments import Comment
    header_notes = {
        1: "Identifiant stable du passage. Ne jamais le modifier : il relie l'historique du joueur.",
        3: "Livre tel qu'écrit dans la Bible. Liste fermée (onglet Référentiels).",
        7: "Texte intégral, exact, avec accents et ponctuation d'origine.",
        8: "Catégorie de la liste de l'onglet Catégories.",
        9: "Thèmes séparés par ; ou |",
        10: "Mots-clés séparés par ; ou | (minuscules conseillées)",
        11: "1 = Facile, 2 = Moyen, 3 = Pro",
        14: "Niveau intrinsèque 1 à 4. Calculé automatiquement ; modifiable volontairement.",
        16: "Position du premier caractère de l'extrait (0 = début du texte).",
        17: "Position de fin de l'extrait, exclue.",
        19: "À valider / Validé / Retiré",
        26: "Contrôle automatique : vide = conforme.",
    }
    for col, text in header_notes.items():
        cm = Comment(text, "bnk+")
        cm.width = 260
        cm.height = 80
        ws.cell(row=2, column=col).comment = cm

    for i, p in enumerate(corpus):
        row = 3 + i
        ex = p.get("extract") or {}
        vals = [
            p.get("id"), p.get("rank"), p.get("book"), p.get("chapter"), p.get("start"), p.get("end"),
            p.get("text"), p.get("category"), "; ".join(p.get("themes") or []),
            "; ".join(p.get("keywords") or []), p.get("difficulty"), p.get("translation"),
            p.get("testament"), p.get("level"), p.get("popularity"), ex.get("start"), ex.get("end"),
            "Oui", "À valider", "",
        ]
        for c, v in enumerate(vals, start=1):
            cell = ws.cell(row=row, column=c, value=v)
            cell.font = Font(size=9, color="22201B")
            cell.alignment = Alignment(vertical="top", wrap_text=(c == 7))
        ws.cell(row=row, column=21, value=f'=IF(C{row}="","",C{row}&" "&D{row}&":"&E{row}&IF(F{row}<>E{row},"-"&F{row},""))')
        ws.cell(row=row, column=22, value=f"=F{row}-E{row}+1")
        ws.cell(row=row, column=23, value=f'=IF(G{row}="","",LEN(TRIM(G{row}))-LEN(SUBSTITUTE(TRIM(G{row})," ",""))+1)')
        ws.cell(row=row, column=24, value=(
            f'=IF(G{row}="","",IF(V{row}<=1,IF(W{row}<=20,1,2),'
            f'IF(V{row}=2,IF(W{row}<=38,2,3),IF(V{row}=3,IF(W{row}<=52,3,4),4))))'
        ))
        ws.cell(row=row, column=25, value=(
            f'=IF(AND(P{row}>=0,Q{row}>P{row},Q{row}<=LEN(G{row})),MID(G{row},P{row}+1,Q{row}-P{row}),"⚠ bornes")'
        ))
        ws.cell(row=row, column=26, value=(
            f'=IF(G{row}="","texte vide",'
            f'IF(COUNTIF($A$3:$A$502,A{row})>1,"id en double",'
            f'IF(COUNTIF(Référentiels!$B$3:$B$68,C{row})=0,"livre inconnu",'
            f'IF(COUNTIF(Référentiels!$C$3:$C$14,H{row})=0,"catégorie inconnue",'
            f'IF(AND(K{row}<>1,K{row}<>2,K{row}<>3),"difficulté invalide",'
            f'IF(N{row}<>X{row},"niveau incohérent",'
            f'IF(Y{row}="⚠ bornes","extrait hors bornes","")))))))'
        ))
        for c in range(21, 27):
            ws.cell(row=row, column=c).font = Font(size=9, italic=True, color="5A5344")

    border_all(ws, 3, 502, len(headers))
    zebra(ws, 3, 502, len(headers))
    add_list(ws, "K3:K502", ["1", "2", "3"])
    add_list(ws, "M3:M502", ["AT", "NT"])
    add_list(ws, "N3:N502", ["1", "2", "3", "4"])
    add_list(ws, "R3:R502", ["Oui", "Non"])
    add_list(ws, "S3:S502", ["À valider", "Validé", "Retiré"])
    add_list(ws, "C3:C502", "=Référentiels!$B$3:$B$68")
    add_list(ws, "H3:H502", "=Référentiels!$C$3:$C$14")

    ws.conditional_formatting.add(
        "Z3:Z502",
        FormulaRule(formula=['$Z3<>""'], fill=PatternFill("solid", fgColor=RED), font=Font(color="8B1A1A", bold=True)),
    )
    ws.conditional_formatting.add(
        "Y3:Y502",
        FormulaRule(formula=['$Y3="⚠ bornes"'], fill=PatternFill("solid", fgColor=RED)),
    )
    ws.conditional_formatting.add(
        "A3:A502",
        FormulaRule(formula=['COUNTIF($A$3:$A$502,$A3)>1'], fill=PatternFill("solid", fgColor=RED)),
    )

    # ------------------------------------------------------------------ Questions
    ws = wb.create_sheet("Questions")
    qh = ["id_question", "passage_id", "type", "niveau", "consigne", "réponse attendue",
          "option 1", "option 2", "option 3", "option 4", "option 5", "intrus (mots)",
          "actif", "notes"]
    qw = [16, 24, 14, 10, 52, 46, 16, 16, 16, 16, 16, 30, 8, 26]
    style_title(ws, 1, "Questions — banque de questions imposées (facultatif)", len(qh))
    style_header(ws, 2, qh, qw)
    ws.freeze_panes = "C3"
    ws.auto_filter.ref = f"A2:{get_column_letter(len(qh))}202"
    examples = [
        ["EXEMPLE-1", corpus[0]["id"], "Mots", "Moyen", "Vous avez le passage en mémoire ?",
         corpus[0]["text"][:90], "Dieu", "monde", "Fils", "unique", "aimé", "lumière|ténèbres", "Non",
         "Exemple à supprimer avant import"],
        ["EXEMPLE-2", corpus[1]["id"], "Référence", "Facile", "Vous avez la référence en mémoire ?",
         corpus[1]["ref"], "", "", "", "", "", "", "Non", "Exemple à supprimer avant import"],
    ]
    for i, row in enumerate(examples):
        for c, v in enumerate(row, start=1):
            cell = ws.cell(row=3 + i, column=c, value=v)
            cell.font = Font(size=9, italic=True, color="7A6A4A")
            cell.fill = PatternFill("solid", fgColor="FBF3DC")
    for r in range(5, 202):
        for c in range(1, len(qh) + 1):
            cell = ws.cell(row=r, column=c)
            cell.font = Font(size=9)
            cell.alignment = Alignment(vertical="top", wrap_text=(c == 5))
    border_all(ws, 3, 201, len(qh))
    zebra(ws, 3, 201, len(qh))
    add_list(ws, "C3:C201", ["Récitation", "Référence", "Mots", "Blocs"])
    add_list(ws, "D3:D201", ["Facile", "Moyen", "Pro"])
    add_list(ws, "M3:M201", ["Oui", "Non"])
    dv = DataValidation(type="list", formula1="Passages!$A$3:$A$502", allow_blank=True,
                        showErrorMessage=True, showInputMessage=True)
    dv.error = "Identifiant de passage inconnu"
    dv.errorTitle = "Référence invalide"
    dv.prompt = "Choisir un id de l'onglet Passages"
    ws.add_data_validation(dv)
    dv.add("B3:B201")

    # ------------------------------------------------------------------ Catégories
    ws = wb.create_sheet("Catégories")
    ch = ["nom", "description", "ordre", "couleur (hex)", "actif", "nombre de passages (calculé)"]
    cw = [30, 60, 8, 14, 8, 22]
    style_title(ws, 1, "Catégories éditoriales", len(ch))
    style_header(ws, 2, ch, cw)
    desc = {
        "Salut et grâce": "Le cœur de l'Évangile : don, foi, pardon.",
        "Promesses": "Ce que Dieu s'engage à faire.",
        "Sagesse": "Proverbes, Ecclésiaste, Job : vivre avec discernement.",
        "Foi et confiance": "S'appuyer sur Dieu dans l'incertitude.",
        "Prière et communion": "Parler à Dieu, demeurer en lui.",
        "Vie chrétienne": "Conduite, fruits, sanctification quotidienne.",
        "Espérance et persévérance": "Tenir dans l'épreuve, attendre la promesse.",
        "Amour et relations": "Aimer Dieu et son prochain.",
        "Courage et combat spirituel": "Résister, avancer malgré la peur.",
        "Paix et consolation": "Réconfort, repos, présence de Dieu.",
        "Repentance et sainteté": "Revenir, être purifié, marcher droit.",
        "Famille": "Couple, enfants, transmission.",
    }
    for i, name in enumerate(categories):
        r = 3 + i
        ws.cell(row=r, column=1, value=name)
        ws.cell(row=r, column=2, value=desc.get(name, ""))
        ws.cell(row=r, column=3, value=i + 1)
        ws.cell(row=r, column=4, value="#BD9143")
        ws.cell(row=r, column=5, value="Oui")
        ws.cell(row=r, column=6, value=f'=COUNTIF(Passages!$H$3:$H$502,A{r})')
        for c in range(1, 7):
            ws.cell(row=r, column=c).font = Font(size=10)
    border_all(ws, 3, 14, len(ch))
    add_list(ws, "E3:E14", ["Oui", "Non"])

    # ------------------------------------------------------------------ Parcours
    ws = wb.create_sheet("Parcours")
    ph = ["niveau", "tribu", "sens", "message", "seuil d'entrée", "échec ≤", "1 étoile ≤",
          "multiplicateur bonus", "protection montée", "pénalité descente", "marge de descente"]
    pw = [8, 14, 20, 60, 14, 10, 12, 16, 16, 16, 16]
    style_title(ws, 1, "Parcours des douze tribus — barème à arrêter", len(ph))
    style_header(ws, 2, ph, pw)
    tribes = [
        ("Ruben", "Commencement", "Chaque champion commence quelque part."),
        ("Siméon", "Persévérance", "Continue, chaque effort compte !"),
        ("Lévi", "Progression", "Tu avances, continue de progresser !"),
        ("Benjamin", "Courage", "Ose relever de nouveaux défis !"),
        ("Gad", "Détermination", "Ne renonce pas, avance avec détermination !"),
        ("Aser", "Croissance", "Chaque jour, tu deviens meilleur !"),
        ("Nephtali", "Agilité", "Ta connaissance devient plus rapide !"),
        ("Issacar", "Compréhension", "Tu comprends de mieux en mieux la Parole !"),
        ("Zabulon", "Exploration", "Découvre encore les richesses des Écritures !"),
        ("Dan", "Discernement", "Apprends à reconnaître et comprendre la vérité !"),
        ("Joseph", "Sagesse et maturité", "Ta connaissance grandit en sagesse !"),
        ("Juda", "Maîtrise", "Tu as atteint la maîtrise. Continue à entretenir tes connaissances !"),
    ]
    entries = [0, 50, 120, 210, 320, 450, 600, 770, 960, 1170, 1400, 1650]
    star_fail = [10, 10, 10, 30, 30, 30, 40, 40, 40, 50, 50, 50]
    star_one = [50, 50, 50, 60, 60, 60, 70, 70, 70, 80, 80, 80]
    mult = [1.5, 1.5, 1.5, 1.7, 1.7, 1.7, 2, 2, 2, 2.2, 2.2, 2.2]
    prot = [10, 10, 10, 15, 15, 15, 20, 20, 20, 25, 25, 25]
    for i, (name, meaning, msg) in enumerate(tribes):
        r = 3 + i
        vals = [i + 1, name, meaning, msg, entries[i], star_fail[i], star_one[i], mult[i], prot[i], 8, 10]
        for c, v in enumerate(vals, start=1):
            cell = ws.cell(row=r, column=c, value=v)
            cell.font = Font(size=10)
            cell.alignment = Alignment(vertical="top", wrap_text=(c == 4))
    border_all(ws, 3, 14, len(ph))
    add_list(ws, "I3:I14", ["0", "5", "10", "15", "20", "25", "30"])

    # ------------------------------------------------------------------ Distribution
    ws = wb.create_sheet("Distribution")
    dh = ["mode", "niveau", "N1 (%)", "N2 (%)", "N3 (%)", "N4 (%)", "total (calculé)", "état"]
    dw = [16, 12, 10, 10, 10, 10, 14, 10]
    style_title(ws, 1, "Répartition probabiliste des niveaux de passage", len(dh))
    style_header(ws, 2, dh, dw)
    rows = [
        ("Solo", "Facile", 70, 30, 0, 0),
        ("Solo", "Moyen", 30, 40, 30, 0),
        ("Solo", "Maîtrise", 10, 25, 45, 20),
        ("Solo", "Pro", 10, 10, 20, 60),
        ("Groupe", "Facile", 100, 0, 0, 0),
        ("Groupe", "Moyen", 0, 100, 0, 0),
        ("Groupe", "Maîtrise", 0, 0, 100, 0),
        ("Groupe", "Pro", 0, 0, 0, 100),
    ]
    for i, row in enumerate(rows):
        r = 3 + i
        for c, v in enumerate(row, start=1):
            ws.cell(row=r, column=c, value=v).font = Font(size=10)
        ws.cell(row=r, column=7, value=f"=SUM(C{r}:F{r})")
        ws.cell(row=r, column=8, value=f'=IF(G{r}=100,"OK","À corriger")')
    border_all(ws, 3, 10, len(dh))
    ws.conditional_formatting.add("H3:H10", FormulaRule(formula=['$H3<>"OK"'], fill=PatternFill("solid", fgColor=RED)))

    # ------------------------------------------------------------------ Traductions
    ws = wb.create_sheet("Traductions")
    th = ["code", "libellé", "langue", "droits", "source", "statut", "notes"]
    tw = [12, 26, 10, 34, 40, 14, 30]
    style_title(ws, 1, "Traductions et droits", len(th))
    style_header(ws, 2, th, tw)
    trows = [
        ("ls1910", "Louis Segond 1910", "fr", "Copyrighted; Permission to distribute granted to CrossWire",
         "CrossWire / Sword", "Validé", "Traduction utilisée dans le corpus"),
        ("", "", "", "", "", "À valider", ""),
    ]
    for i, row in enumerate(trows):
        r = 3 + i
        for c, v in enumerate(row, start=1):
            ws.cell(row=r, column=c, value=v).font = Font(size=10)
    border_all(ws, 3, 4, len(th))
    add_list(ws, "F3:F20", ["À valider", "Validé", "Retiré"])

    # ------------------------------------------------------------------ Ajouts
    ws = wb.create_sheet("Ajouts")
    ah = ["book", "chapter", "start", "end", "text", "category", "themes", "keywords", "difficulty", "notes"]
    aw = [20, 9, 8, 8, 70, 24, 30, 24, 12, 30]
    style_title(ws, 1, "Ajouts — nouveaux passages à intégrer", len(ah))
    ws.merge_cells("A2:J2")
    ws["A2"] = ("Saisir ici les nouveaux passages, puis les recopier à la suite de l'onglet Passages "
                "(les colonnes id, ref et calculs se remplissent avec les formules).")
    ws["A2"].font = Font(size=9, italic=True, color="5A5344")
    ws.row_dimensions[2].height = 26
    style_header(ws, 3, ah, aw)
    for r in range(4, 34):
        for c in range(1, 11):
            cell = ws.cell(row=r, column=c)
            cell.font = Font(size=9)
            cell.alignment = Alignment(vertical="top", wrap_text=(c == 5))
    border_all(ws, 4, 33, len(ah))
    zebra(ws, 4, 33, len(ah))
    add_list(ws, "A4:A33", "=Référentiels!$B$3:$B$68")
    add_list(ws, "F4:F33", "=Référentiels!$C$3:$C$14")
    add_list(ws, "I4:I33", ["1", "2", "3"])

    # ------------------------------------------------------------------ Import_CSV
    ws = wb.create_sheet("Import_CSV")
    ih = ["book", "chapter", "start", "end", "text", "category", "themes", "keywords", "difficulty"]
    iw = [20, 9, 8, 8, 70, 24, 30, 24, 12]
    style_title(ws, 1, "Import CSV — colonnes attendues par Admin → Corpus", len(ih))
    ws.merge_cells("A2:I2")
    ws["A2"] = ("Cette feuille suit automatiquement l'onglet Passages. Pour importer : "
                "Fichier → Enregistrer sous → CSV UTF-8, puis Admin → Corpus.")
    ws["A2"].font = Font(size=9, italic=True, color="5A5344")
    ws.row_dimensions[2].height = 26
    style_header(ws, 3, ih, iw)
    ws.freeze_panes = "A4"
    for i in range(500):
        r = 4 + i
        src = 3 + i
        for c in range(1, 10):
            ws.cell(row=r, column=c, value=f"=Passages!{get_column_letter(c + 2)}{src}")
            ws.cell(row=r, column=c).font = Font(size=9)
    for r in range(4, 504):
        ws.row_dimensions[r].height = 15

    # ------------------------------------------------------------------ Contrôles
    ws = wb.create_sheet("Contrôles")
    kh = ["contrôle", "feuille", "attendu", "valeur (calculée)", "état", "que faire si erreur"]
    kw = [40, 16, 10, 16, 12, 56]
    style_title(ws, 1, "Contrôles automatiques avant import", len(kh))
    style_header(ws, 2, kh, kw)
    checks = [
        ("Nombre de passages", "Passages", 500, "=COUNTA(Passages!$A$3:$A$502)", "compléter ou retirer des lignes"),
        ("Identifiants en double", "Passages", 0,
         "=SUMPRODUCT((Passages!$A$3:$A$502<>\"\")*(COUNTIF(Passages!$A$3:$A$502,Passages!$A$3:$A$502)>1))",
         "corriger les id dupliqués"),
        ("Textes vides", "Passages", 0, "=COUNTBLANK(Passages!$G$3:$G$502)", "saisir le texte"),
        ("Références vides", "Passages", 0, "=COUNTBLANK(Passages!$C$3:$C$502)", "saisir le livre"),
        ("Catégories inconnues", "Passages", 0,
         "=SUMPRODUCT((Passages!$H$3:$H$502<>\"\")*(COUNTIF(Référentiels!$C$3:$C$14,Passages!$H$3:$H$502)=0))",
         "choisir une catégorie de la liste"),
        ("Difficultés invalides", "Passages", 0,
         "=SUMPRODUCT((Passages!$K$3:$K$502<>\"\")*(Passages!$K$3:$K$502<>1)*(Passages!$K$3:$K$502<>2)*(Passages!$K$3:$K$502<>3))",
         "1 = Facile, 2 = Moyen, 3 = Pro"),
        ("Rangs en double", "Passages", 0,
         "=SUMPRODUCT((Passages!$B$3:$B$502<>\"\")*(COUNTIF(Passages!$B$3:$B$502,Passages!$B$3:$B$502)>1))",
         "chaque rang 1..500 doit être unique"),
        ("Extraits hors bornes", "Passages", 0, "=COUNTIF(Passages!$Y$3:$Y$502,\"⚠ bornes\")", "ajuster P et Q"),
        ("Niveaux incohérents", "Passages", 0, "=SUMPRODUCT((Passages!$N$3:$N$502<>\"\")*(Passages!$N$3:$N$502<>Passages!$X$3:$X$502))",
         "niveau 1 à 4 selon versets et longueur"),
        ("Lignes à corriger (contrôle)", "Passages", 0, "=COUNTIF(Passages!$Z$3:$Z$502,\"?*\")", "lire la colonne contrôle"),
        ("Questions actives", "Questions", "—", "=COUNTIF(Questions!$M$3:$M$201,\"Oui\")", "informatif : activer les questions voulues"),
        ("Total distribution Solo", "Distribution", 0, "=SUMPRODUCT(--(Distribution!$G$3:$G$6<>100))", "chaque ligne doit sommer à 100"),
        ("Total distribution Groupe", "Distribution", 0, "=SUMPRODUCT(--(Distribution!$G$7:$G$10<>100))", "chaque ligne doit sommer à 100"),
        ("Nouveaux passages préparés", "Ajouts", "—", "=COUNTA(Ajouts!$A$4:$A$33)", "informatif : recopier dans Passages"),
        ("Tribus renseignées", "Parcours", 12, "=COUNTA(Parcours!$B$3:$B$14)", "douze tribus, Juda dernier"),
        ("Seuils croissants", "Parcours", "OK",
         "=IF(SUMPRODUCT(--(Parcours!$E$4:$E$14<=Parcours!$E$3:$E$13))=0,\"OK\",\"À corriger\")", "chaque seuil doit dépasser le précédent"),
    ]
    for i, (label, sheet, expected, formula, action) in enumerate(checks):
        r = 3 + i
        ws.cell(row=r, column=1, value=label).font = Font(size=10)
        ws.cell(row=r, column=2, value=sheet).font = Font(size=10)
        ws.cell(row=r, column=3, value=expected).font = Font(size=10)
        ws.cell(row=r, column=4, value=formula).font = Font(size=10, bold=True)
        if expected == "—":
            ws.cell(row=r, column=5, value="—").font = Font(size=10, color="5A5344")
        else:
            ws.cell(row=r, column=5, value=f'=IF(D{r}=C{r},"OK","À corriger")').font = Font(size=10, bold=True)
        ws.cell(row=r, column=6, value=action).font = Font(size=9, color="5A5344")
    border_all(ws, 3, 3 + len(checks) - 1, len(kh))
    ws.conditional_formatting.add(
        f"E3:E{2 + len(checks)}",
        FormulaRule(formula=['$E3<>"OK"'], fill=PatternFill("solid", fgColor=RED), font=Font(color="8B1A1A", bold=True)),
    )

    # ------------------------------------------------------------------ Journal
    ws = wb.create_sheet("Journal")
    jh = ["version", "date", "auteur", "écran / fichier", "description", "impact", "validé par"]
    jw = [10, 12, 18, 24, 60, 26, 14]
    style_title(ws, 1, "Journal des modifications", len(jh))
    style_header(ws, 2, jh, jw)
    ws.cell(row=3, column=1, value="1.0")
    ws.cell(row=3, column=2, value="30/11/2026")
    ws.cell(row=3, column=3, value="bnk+")
    ws.cell(row=3, column=4, value="Classeur initial")
    ws.cell(row=3, column=5, value="Création du classeur de mise à jour (500 passages, questions, barème, contrôles)")
    ws.cell(row=3, column=6, value="Documentation")
    for r in range(3, 40):
        for c in range(1, len(jh) + 1):
            ws.cell(row=r, column=c).font = Font(size=9)
    border_all(ws, 3, 39, len(jh))

    # ------------------------------------------------------------------ Référentiels
    ws = wb.create_sheet("Référentiels")
    style_title(ws, 1, "Listes de référence (ne pas modifier sans mise à jour du code)", 4)
    ws.cell(row=2, column=1, value="Codes livres (66)")
    ws.cell(row=2, column=2, value="Nom du livre")
    ws.cell(row=2, column=3, value="Catégories")
    ws.cell(row=2, column=4, value="Valeurs")
    for c in range(1, 5):
        cell = ws.cell(row=2, column=c)
        cell.font = Font(size=9, bold=True, color=GOLD)
        cell.fill = PatternFill("solid", fgColor=NAVY)
    book_names = [b["name"] if isinstance(b, dict) else b for b in books]
    for i, name in enumerate(book_names[:66]):
        ws.cell(row=3 + i, column=2, value=name).font = Font(size=9)
    for i, name in enumerate(categories):
        ws.cell(row=3 + i, column=3, value=name).font = Font(size=9)
    vals = ["Facile", "Moyen", "Pro", "AT", "NT", "Oui", "Non", "À valider", "Validé", "Retiré",
            "Récitation", "Référence", "Mots", "Blocs"]
    for i, v in enumerate(vals):
        ws.cell(row=3 + i, column=4, value=v).font = Font(size=9)
    ws.column_dimensions["A"].width = 6
    ws.column_dimensions["B"].width = 26
    ws.column_dimensions["C"].width = 30
    ws.column_dimensions["D"].width = 18

    # ------------------------------------------------------------------ Tableau de bord
    ws = wb.create_sheet("Tableau de bord", 1)
    style_title(ws, 1, "Tableau de bord de la mise à jour", 6)
    ws["A3"] = "Indicateur"
    ws["B3"] = "Valeur"
    for c in ("A3", "B3"):
        ws[c].font = Font(size=9, bold=True, color=GOLD)
        ws[c].fill = PatternFill("solid", fgColor=NAVY)
    kpis = [
        ("Passages", "=COUNTA(Passages!$A$3:$A$502)"),
        ("Passages validés", "=COUNTIF(Passages!$S$3:$S$502,\"Validé\")"),
        ("À valider", "=COUNTIF(Passages!$S$3:$S$502,\"À valider\")"),
        ("Lignes à corriger", "=COUNTIF(Passages!$Z$3:$Z$502,\"?*\")"),
        ("Questions actives", "=COUNTIF(Questions!$M$3:$M$201,\"Oui\")"),
        ("Catégories", "=COUNTA(Catégories!$A$3:$A$14)"),
        ("Tribus", "=COUNTA(Parcours!$B$3:$B$14)"),
        ("Contrôles en échec", "=COUNTIF(Contrôles!$E$3:$E$20,\"À corriger\")"),
    ]
    for i, (label, formula) in enumerate(kpis):
        r = 4 + i
        ws.cell(row=r, column=1, value=label).font = Font(size=10)
        c = ws.cell(row=r, column=2, value=formula)
        c.font = Font(size=12, bold=True, color=NAVY)
    ws.column_dimensions["A"].width = 28
    ws.column_dimensions["B"].width = 14
    ws.cell(row=13, column=1, value="État général").font = Font(size=10, bold=True)
    ws.cell(row=13, column=2, value='=IF(COUNTIF(Contrôles!$E$3:$E$20,"À corriger")=0,"PRÊT À IMPORTER","CORRECTIONS REQUISES")')
    ws.cell(row=13, column=2).font = Font(size=12, bold=True)
    ws.conditional_formatting.add("B13", FormulaRule(formula=['$B$13="PRÊT À IMPORTER"'], fill=PatternFill("solid", fgColor=GREEN)))
    ws.conditional_formatting.add("B13", FormulaRule(formula=['$B$13<>"PRÊT À IMPORTER"'], fill=PatternFill("solid", fgColor=RED)))
    ws.cell(row=15, column=1, value="Sommaire").font = Font(size=10, bold=True)
    links = ["Lisez-moi", "Passages", "Questions", "Catégories", "Parcours", "Distribution",
             "Traductions", "Import_CSV", "Contrôles", "Journal"]
    from openpyxl.worksheet.hyperlink import Hyperlink
    for i, name in enumerate(links):
        c = ws.cell(row=16 + i, column=1, value=name)
        c.hyperlink = Hyperlink(ref=c.coordinate, location=f"{name}!A1", display=name)
        c.font = Font(size=10, color="1F4E9C", underline="single")

    # ------------------------------------------------------------------ finalisation
    for sheet in wb.worksheets:
        sheet.sheet_properties.tabColor = GOLD_DARK if sheet.title in ("Passages", "Questions") else "9AA7B8"
        sheet.page_setup.orientation = "landscape"
        sheet.page_setup.fitToWidth = 1
        sheet.sheet_properties.pageSetUpPr.fitToPage = True

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    wb.save(OUT)
    print("OK", OUT, os.path.getsize(OUT))


if __name__ == "__main__":
    build()

