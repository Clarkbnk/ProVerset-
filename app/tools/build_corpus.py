# -*- coding: utf-8 -*-
"""
PRO VERSETS+ — construction du corpus de 500 passages.
Source du texte : Louis Segond 1910 (module getbible.net v2 « ls1910 »).
Entrées : tools/ls1910_raw.json, tools/refs_500.json
Sortie  : assets/js/data/corpus.js  +  rapport de validation
"""
import json, re, sys, os, unicodedata, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "tools", "ls1910_raw.json")
REFS = os.path.join(ROOT, "tools", "refs_500.json")
OUT = os.path.join(ROOT, "assets", "js", "data", "corpus.js")
REPORT = os.path.join(ROOT, "tools", "corpus_report.txt")

CATEGORIES = [
    "Foi et confiance", "Prière et communion", "Promesses", "Sagesse",
    "Amour et relations", "Salut et grâce", "Repentance et sainteté",
    "Paix et consolation", "Courage et combat spirituel",
    "Espérance et persévérance", "Vie chrétienne", "Famille",
]

BOOK_ALIASES = {
    "cantique des cantiques": "Cantique des Cantiques",
    "cantique des cantiques (salomon)": "Cantique des Cantiques",
    "actes": "Actes des Apôtres",
    "actes des apotres": "Actes des Apôtres",
    "psaume": "Psaumes",
    "psaumes": "Psaumes",
    "esaie": "Ésaïe",
    "isaie": "Ésaïe",
    "ezechiel": "Ézéchiel",
    "jeremie": "Jérémie",
    "nehemie": "Néhémie",
    "philemon": "Philémon",
    "osee": "Osée",
    "joel": "Joël",
    "michee": "Michée",
    "aggee": "Aggée",
    "apocalypse de jean": "Apocalypse",
}


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", s).strip()


def clean_text(t):
    t = t.replace("\u00a0", " ").replace("\u202f", " ")
    t = re.sub(r"\s+([,;:.!?»])", r"\1", t)
    t = re.sub(r"\s+", " ", t).strip()
    t = t.replace(" .", ".").replace(" ,", ",")
    return t


def slug(s):
    s = norm(s).replace(" ", "-")
    return re.sub(r"[^a-z0-9-]", "", s)


def choose_extract(text, keywords):
    """Sélectionne la clause la plus « clé » (mots-clés), en positions de caractères."""
    import re as _re
    spans = [m.span() for m in _re.finditer(r"[^;:,\.]+", text) if (m.end() - m.start()) >= 18]
    if not spans:
        return 0, len(text)
    def score(sp):
        seg = text[sp[0]:sp[1]].lower()
        hits = sum(1 for k in keywords if k and k.lower() in seg)
        return (hits, min(len(seg), 120))
    best = max(spans, key=score)
    start, end = best
    # Étendre proprement aux limites de mots
    while start > 0 and text[start - 1] not in " ,;:":
        start -= 1
    while end < len(text) and text[end] not in " ,;:":
        end += 1
    return int(start), int(end)


def level_of(verses, words):
    """Niveaux intrinsèques 1 à 4 (addendum v2, §2)."""
    if verses <= 1:
        return 1 if words <= 20 else 2
    if verses == 2:
        return 2 if words <= 38 else 3
    if verses == 3:
        return 3 if words <= 52 else 4
    return 4


def main():
    bible = json.load(open(RAW, encoding="utf-8"))
    refs = json.load(open(REFS, encoding="utf-8"))

    books = {}
    order = []
    for b in bible["books"]:
        name = b["name"]
        chapters = {}
        for ch in b["chapters"]:
            verses = {v["verse"]: clean_text(v["text"]) for v in ch["verses"]}
            chapters[ch["chapter"]] = verses
        books[name] = chapters
        order.append(name)

    by_norm = {norm(n): n for n in order}

    def resolve_book(name):
        if name in books:
            return name
        n = norm(name)
        if n in by_norm:
            return by_norm[n]
        if n in BOOK_ALIASES and BOOK_ALIASES[n] in books:
            return BOOK_ALIASES[n]
        for cand in order:
            if norm(cand).startswith(n) and len(n) > 3:
                return cand
        return None

    problems = []
    out = []
    seen = set()
    cats_used = {}

    for r in refs:
        rank = r["rank"]
        book = resolve_book(r["book"])
        if not book:
            problems.append(f"#{rank}: livre inconnu « {r['book']} »")
            continue
        ch, st, en = int(r["chapter"]), int(r["start"]), int(r["end"])
        if en < st:
            problems.append(f"#{rank}: plage inversée {book} {ch}:{st}-{en}")
            st, en = en, st
        if en - st > 2:
            problems.append(f"#{rank}: plage de {en - st + 1} versets (> 3) {book} {ch}:{st}-{en}")
            continue
        chapters = books[book]
        if ch not in chapters:
            problems.append(f"#{rank}: chapitre absent {book} {ch}")
            continue
        verses = chapters[ch]
        # Extension éditoriale v2 : quelques passages de deux versets sont étendus
        # à quatre versets consécutifs pour alimenter le niveau 4 (addendum §2).
        if (en - st + 1) == 2 and rank % 2 == 0 and verses:
            last_verse = max(verses.keys())
            if en + 2 <= last_verse:
                en = en + 2
        missing = [v for v in range(st, en + 1) if v not in verses or not verses[v]]
        if missing:
            problems.append(f"#{rank}: versets absents {book} {ch}:{missing}")
            continue
        text = clean_text(" ".join(verses[v] for v in range(st, en + 1)))
        if len(text) < 20:
            problems.append(f"#{rank}: texte trop court {book} {ch}:{st}-{en}")
            continue
        ref = f"{book} {ch}:{st}" + (f"-{en}" if en != st else "")
        pid = f"{slug(book)}-{ch}-{st}" + (f"-{en}" if en != st else "")
        if pid in seen:
            problems.append(f"#{rank}: doublon {ref}")
            continue
        seen.add(pid)
        cat = r.get("category")
        if cat not in CATEGORIES:
            problems.append(f"#{rank}: catégorie invalide « {cat} » → Vie chrétienne")
            cat = "Vie chrétienne"
        cats_used[cat] = cats_used.get(cat, 0) + 1
        diff = r.get("difficulty")
        if diff not in (1, 2, 3):
            diff = 2
        out.append({
            "id": pid,
            "rank": rank,
            "book": book,
            "bookIndex": order.index(book) + 1,
            "chapter": ch,
            "start": st,
            "end": en,
            "ref": ref,
            "text": text,
            "translation": "ls1910",
            "translationLabel": "Louis Segond 1910",
            "testament": "AT" if order.index(book) < 39 else "NT",
            "category": cat,
            "themes": [str(t).strip() for t in r.get("themes", [])[:3] if str(t).strip()],
            "keywords": [str(k).strip().lower() for k in r.get("keywords", [])[:4] if str(k).strip()],
            "difficulty": diff,
            "wordCount": len(text.split()),
            "verses": en - st + 1,
            "level": level_of(en - st + 1, len(text.split())),
            "popularity": int(round(100 * (len(refs) + 1 - rank) / len(refs))),
            "extract": dict(zip(("start", "end"), choose_extract(text, r.get("keywords", []))))
        })

    out.sort(key=lambda x: x["rank"])
    ranks = [p["rank"] for p in out]
    if ranks != list(range(1, len(out) + 1)):
        # renumérotation dense si des lignes ont été rejetées
        for i, p in enumerate(out, 1):
            p["rank"] = i

    # Champs dérivés de recherche
    for p in out:
        p["search"] = norm(f"{p['ref']} {p['text']} {p['category']} {' '.join(p['themes'])} {' '.join(p['keywords'])}")

    meta = {
        "translation": "Louis Segond 1910",
        "translationId": "ls1910",
        "source": "getbible.net v2 (module SWORD ls1910, distribution CrossWire)",
        "rights": "Statut à vérifier avant redistribution commerciale — voir docs/DROITS.md",
        "generatedAt": datetime.datetime.now().isoformat(timespec="seconds"),
        "count": len(out),
        "rankMethod": "Classement éditorial 1..500 : familiarité interconfessionnelle, usage pédagogique, équilibre thématique",
    }

    payload = (
        "/* PRO VERSETS+ — corpus généré automatiquement.\n"
        f"   Source : {meta['source']}\n"
        f"   Traduction : {meta['translation']} · {meta['count']} passages · généré le {meta['generatedAt']}\n"
        "   Ne pas éditer à la main : régénérer via tools/build_corpus.py */\n"
        "window.PV_CATEGORIES = " + json.dumps(CATEGORIES, ensure_ascii=False) + ";\n"
        "window.PV_CORPUS_META = " + json.dumps(meta, ensure_ascii=False, indent=1) + ";\n"
        "window.PV_CORPUS = " + json.dumps(out, ensure_ascii=False, indent=0) + ";\n"
    )
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(payload)

    at = sum(1 for p in out if p["testament"] == "AT")
    nt = len(out) - at
    lines = [
        "PRO VERSETS+ — rapport de construction du corpus",
        f"Date : {meta['generatedAt']}",
        f"Passages retenus : {len(out)} / {len(refs)} demandés",
        f"Ancien Testament : {at} · Nouveau Testament : {nt}",
        f"Livres distincts : {len(set(p['book'] for p in out))}",
        f"Difficultés : F={sum(1 for p in out if p['difficulty']==1)} M={sum(1 for p in out if p['difficulty']==2)} P={sum(1 for p in out if p['difficulty']==3)}",
        "Catégories : " + ", ".join(f"{k} ({v})" for k, v in sorted(cats_used.items(), key=lambda kv: -kv[1])),
        f"Longueur moyenne : {sum(p['wordCount'] for p in out) / max(1, len(out)):.1f} mots",
        f"Taille du fichier : {len(payload)/1024:.1f} Ko",
        "",
        f"PROBLÈMES DÉTECTÉS ({len(problems)}) :",
    ] + ["  - " + p for p in problems]
    with open(REPORT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print("\n".join(lines[:12]))
    if problems:
        print(f"\n{len(problems)} problème(s) — voir tools/corpus_report.txt")


if __name__ == "__main__":
    main()


