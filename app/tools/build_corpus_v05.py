# -*- coding: utf-8 -*-
"""Construit assets/js/data/corpus700.js à partir de data_src/corpus700.json,
avec la table de correspondance des anciens identifiants (préservation de l'historique)."""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data_src", "corpus700.json")
OLD = os.path.join(ROOT, "assets", "js", "data", "corpus.js")
OUT = os.path.join(ROOT, "assets", "js", "data", "corpus700.js")


def old_index():
    src = open(OLD, encoding="utf-8").read()
    start = src.index("window.PV_CORPUS = ") + len("window.PV_CORPUS = ")
    rows = json.loads(src[start:src.rindex(";")])
    by_ref = {}
    order = []
    for p in rows:
        by_ref.setdefault(p["ref"], p["id"])
        if p["book"] not in order:
            order.append(p["book"])
    order.sort(key=lambda b: next(x["bookIndex"] for x in rows if x["book"] == b))
    return by_ref, order


def norm(txt):
    import unicodedata
    t = unicodedata.normalize("NFD", txt or "")
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return " ".join(t.lower().split())


def clean_mots(md, excerpt):
    """Remet les mots-clés dans l'ordre réel de l'extrait et les garde dans les 10 choix."""
    if not md:
        return md
    opts = list(md.get("options") or [])
    keys = list(md.get("keys") or [])
    ex = norm(excerpt)
    # position de chaque clé (première occurrence), puis tri par position
    pos = []
    for k in keys:
        kn = norm(k)
        if len(kn) < 2:
            continue
        m = re.search(r"(?<!\w)" + re.escape(kn) + r"(?!\w)", ex)
        if m:
            pos.append((m.start(), k))
    pos.sort()
    ordered = [k for _, k in pos]
    # ne garder que les clés réellement présentes dans les 10 propositions
    ordered = [k for k in ordered if k in opts]
    if len(ordered) < 3:
        # repli : mots distinctifs de l'extrait, dans l'ordre
        seen = set()
        ordered = []
        for w in re.findall(r"[^\W\d_]{3,}", excerpt, re.UNICODE):
            lw = w.lower()
            if lw in seen:
                continue
            seen.add(lw)
            ordered.append(w)
            if len(ordered) >= 5:
                break
        for k in ordered:
            if k not in opts:
                opts = opts[:9] + [k]
    # garantir que chaque clé figure dans les dix propositions
    for k in ordered:
        if k not in opts:
            for i in range(len(opts) - 1, -1, -1):
                if opts[i] not in ordered:
                    opts[i] = k
                    break
    md = dict(md)
    md["keys"] = ordered
    md["options"] = opts
    return md


def main():
    data = json.load(open(SRC, encoding="utf-8"))
    legacy, book_order = old_index()
    book_index = {b: i + 1 for i, b in enumerate(book_order)}
    rows = []
    matched = 0
    for r in data["rows"]:
        legacy_id = legacy.get(r["ref"], "")
        if legacy_id:
            matched += 1
        rows.append({
            "id": r["id"],
            "legacyId": legacy_id,
            "rank": r["rank"],
            "ref": r["ref"],
            "book": r["book"],
            "bookIndex": book_index.get(r["book"], 0),
            "chapter": r["chapter"],
            "start": r["start"],
            "end": r["end"],
            "verses": (r["end"] or 0) - (r["start"] or 0) + 1,
            "text": r["source"],
            "wordCount": len((r["source"] or "").split()),
            "translation": r["translation"] or "LS1910",
            "testament": "AT" if book_index.get(r["book"], 99) <= 39 else "NT",
            "category": r["category"],
            "themes": r["categories2"],
            "keywords": (r["motsData"] or {}).get("keys", []),
            "difficulty": r["level"],
            "level": r["level"],
            "popularity": int(round(100 * (501 - r["rank"]) / 500)) if r["rank"] and r["rank"] <= 500 else 0,
            "extract": {"start": r["excerptStart"], "end": r["excerptEnd"]},
            "excerpt": r["excerpt"],
            "correction": r["correction"],
            "modes": {
                "dictee": r["dicteeStatus"] == "PUBLIABLE",
                "reference": r["referenceStatus"] == "PUBLIABLE",
                "mots": r["motsStatus"] == "PUBLIABLE",
            },
            "status": {
                "dictee": r["dicteeStatus"],
                "reference": r["referenceStatus"],
                "mots": r["motsStatus"],
            },
            "refOptions": r["referenceOptions"] if r["referenceStatus"] == "PUBLIABLE" else None,
            "motsData": clean_mots(r["motsData"], r["excerpt"]) if r["motsStatus"] == "PUBLIABLE" else None,
            "origin": r["origin"],
            "search": norm(r["ref"] + " " + r["source"] + " " + r["category"] + " " + " ".join(r["categories2"])),
        })

    matrix = data["matrix"]
    categories = []
    for r in rows:
        if r["category"] and r["category"] not in categories:
            categories.append(r["category"])

    meta = {
        "version": "v05-700",
        "translation": "Louis Segond 1910",
        "translationId": "ls1910",
        "generatedAt": "2026-12-01",
        "count": len(rows),
        "matchedLegacy": matched,
        "matrix": matrix,
        "thresholds": [m["end"] for m in matrix],
        "categories": categories,
        "counts": {
            "dictee": sum(1 for r in rows if r["modes"]["dictee"]),
            "reference": sum(1 for r in rows if r["modes"]["reference"]),
            "mots": sum(1 for r in rows if r["modes"]["mots"]),
        },
    }

    payload = "/* PRO VERSETS+ — corpus V05 (700 passages LS1910).\n" \
              "   Généré depuis le classeur d'édition du 01/12/2026. Ne pas éditer à la main.\n" \
              "   Chaque entrée porte : texte source intégral, extrait joué, correction balisée,\n" \
              "   niveau N1–N4 et statut de publication par mode. */\n" \
              "window.PV_CORPUS_META_V05 = " + json.dumps(meta, ensure_ascii=False, separators=(",", ":")) + ";\n" \
              "window.PV_CORPUS_V05 = " + json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + ";\n"
    open(OUT, "w", encoding="utf-8").write(payload)
    print("écrit", OUT, len(payload), "octets")
    print("passages", len(rows), "legacy appariés", matched)
    print("actifs", meta["counts"])
    print("seuils", meta["thresholds"])


if __name__ == "__main__":
    main()
