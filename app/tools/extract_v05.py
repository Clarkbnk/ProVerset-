# -*- coding: utf-8 -*-
"""Extrait le classeur V05 vers un JSON de travail + rapport d'anomalies."""
import json
import os
import re
import sys

from openpyxl import load_workbook

SRC = r"C:\Users\arnau\Downloads\Proverset+\New doc\Pro_Versets_Plus_700_Extraits_Ludiques_Prompt_Actualise_V05.xlsx"
OUT_DIR = r"C:\Users\arnau\OneDrive\Documents\deepseek-harness\default-workspace\pro-versets-plus\data_src"
os.makedirs(OUT_DIR, exist_ok=True)


def s(v):
    return "" if v is None else str(v).strip()


def split_list(v):
    txt = s(v)
    if not txt:
        return []
    return [x.strip() for x in re.split(r"\s*[|;]\s*", txt) if x.strip()]


def strip_u(correction):
    inner = re.findall(r"<u>(.*?)</u>", correction, re.S)
    return inner[0] if len(inner) == 1 else None


def main():
    wb = load_workbook(SRC, data_only=True)
    corpus = wb["01 Corpus"]
    dictee = wb["02 Dictée"]
    ref = wb["03 Référence"]
    mots = wb["04 Mots du verset"]
    parcours = wb["07 Parcours"]

    # index des feuilles par ID
    dic = {}
    for r in range(2, dictee.max_row + 1):
        pid = s(dictee.cell(row=r, column=1).value)
        if pid:
            dic[pid] = {"status": s(dictee.cell(row=r, column=5).value), "text": s(dictee.cell(row=r, column=3).value)}
    rf = {}
    for r in range(2, ref.max_row + 1):
        pid = s(ref.cell(row=r, column=1).value)
        if pid:
            rf[pid] = {
                "status": s(ref.cell(row=r, column=10).value),
                "books": split_list(ref.cell(row=r, column=7).value),
                "chapters": split_list(ref.cell(row=r, column=8).value),
                "verses": split_list(ref.cell(row=r, column=9).value),
                "book": s(ref.cell(row=r, column=4).value),
                "chapter": ref.cell(row=r, column=5).value,
                "verse": ref.cell(row=r, column=6).value,
            }
    mt = {}
    for r in range(2, mots.max_row + 1):
        pid = s(mots.cell(row=r, column=1).value)
        if pid:
            mt[pid] = {
                "status": s(mots.cell(row=r, column=8).value),
                "count": mots.cell(row=r, column=4).value,
                "options": split_list(mots.cell(row=r, column=5).value),
                "keys": split_list(mots.cell(row=r, column=6).value),
            }

    rows = []
    issues = []
    for r in range(2, corpus.max_row + 1):
        pid = s(corpus.cell(row=r, column=1).value)
        if not pid:
            continue
        book = s(corpus.cell(row=r, column=4).value)
        chapter = corpus.cell(row=r, column=5).value
        start = corpus.cell(row=r, column=6).value
        end = corpus.cell(row=r, column=7).value
        source = s(corpus.cell(row=r, column=8).value)
        excerpt = s(corpus.cell(row=r, column=17).value)
        correction = s(corpus.cell(row=r, column=18).value)
        level = corpus.cell(row=r, column=12).value
        ref_txt = s(corpus.cell(row=r, column=3).value)

        pos = source.find(excerpt) if excerpt else -1
        inner = strip_u(correction)
        if excerpt and pos < 0:
            issues.append((pid, "extrait absent de la source"))
        if correction and inner is None:
            issues.append((pid, "correction sans balise unique"))
        elif inner is not None and excerpt and inner.strip() != excerpt.strip():
            issues.append((pid, "surlignement different de l'extrait"))

        rows.append({
            "id": pid,
            "rank": corpus.cell(row=r, column=2).value,
            "ref": ref_txt,
            "book": book,
            "chapter": chapter,
            "start": start,
            "end": end,
            "translation": s(corpus.cell(row=r, column=9).value),
            "category": s(corpus.cell(row=r, column=10).value),
            "categories2": split_list(corpus.cell(row=r, column=11).value),
            "level": level,
            "source": source,
            "excerpt": excerpt,
            "excerptStart": pos if pos >= 0 else 0,
            "excerptEnd": (pos + len(excerpt)) if pos >= 0 else len(source),
            "correction": correction,
            "modes": {
                "dictee": s(corpus.cell(row=r, column=28).value).upper() == "OUI",
                "reference": s(corpus.cell(row=r, column=29).value).upper() == "OUI",
                "mots": s(corpus.cell(row=r, column=30).value).upper() == "OUI",
            },
            "statusEditorial": s(corpus.cell(row=r, column=27).value),
            "publicationModes": s(corpus.cell(row=r, column=15).value),
            "origin": s(corpus.cell(row=r, column=31).value),
            "ambiguity": s(corpus.cell(row=r, column=26).value),
            "proof": s(corpus.cell(row=r, column=24).value),
            "url": s(corpus.cell(row=r, column=25).value),
            "justification": s(corpus.cell(row=r, column=23).value),
            "qa": s(corpus.cell(row=r, column=14).value),
            "dicteeStatus": dic.get(pid, {}).get("status", ""),
            "referenceStatus": rf.get(pid, {}).get("status", ""),
            "motsStatus": mt.get(pid, {}).get("status", ""),
            "referenceOptions": rf.get(pid, {}),
            "motsData": mt.get(pid, {}),
        })

    # matrice parcours
    matrix = []
    for r in range(2, parcours.max_row + 1):
        if parcours.cell(row=r, column=1).value is None:
            continue
        matrix.append({
            "level": parcours.cell(row=r, column=1).value,
            "tribe": s(parcours.cell(row=r, column=2).value),
            "start": parcours.cell(row=r, column=3).value,
            "end": parcours.cell(row=r, column=4).value,
            "dist": [parcours.cell(row=r, column=c).value for c in (5, 6, 7, 8)],
        })

    out = {"rows": rows, "matrix": matrix}
    path = os.path.join(OUT_DIR, "corpus700.json")
    json.dump(out, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    # rapport
    from collections import Counter
    print("passages:", len(rows))
    print("statuts dictee:", Counter(r["dicteeStatus"] for r in rows))
    print("statuts reference:", Counter(r["referenceStatus"] for r in rows))
    print("statuts mots:", Counter(r["motsStatus"] for r in rows))
    print("niveaux:", Counter(r["level"] for r in rows))
    for mode in ("dictee", "reference", "mots"):
        act = [r for r in rows if r["modes"][mode]]
        print(mode, "modes OUI:", len(act), "par niveau:", Counter(r["level"] for r in act))
    print("anomalies:", len(issues))
    for x in issues[:15]:
        print("  ", x)
    print("référence options vides:", sum(1 for r in rows if r["modes"]["reference"] and len(r["referenceOptions"].get("books", [])) < 5))
    print("mots options != 10:", sum(1 for r in rows if r["motsData"].get("options") and len(r["motsData"]["options"]) != 10))
    print("écrit:", path)


if __name__ == "__main__":
    main()
