# -*- coding: utf-8 -*-
"""Diagnostic éditorial des N4 suspendus — aucune réactivation automatique."""
import csv
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data_src", "corpus700.json")
OUT = os.path.join(ROOT, "livrables", "N4_diagnostic.csv")


def words(t):
    return len(re.findall(r"[^\W\d_]+", t or "", re.UNICODE))


def main():
    data = json.load(open(SRC, encoding="utf-8"))
    rows = []
    for r in data["rows"]:
        if r["level"] != 4:
            continue
        active = r["dicteeStatus"] == "PUBLIABLE" or r["referenceStatus"] == "PUBLIABLE" or r["motsStatus"] == "PUBLIABLE"
        if active:
            continue
        src_w = words(r["source"])
        ex_w = words(r["excerpt"])
        same = (r["excerpt"] or "") == (r["source"] or "")
        reasons = []
        if r["dicteeStatus"] != "PUBLIABLE":
            reasons.append("dictée:" + r["dicteeStatus"])
        if r["referenceStatus"] != "PUBLIABLE":
            reasons.append("réf:" + r["referenceStatus"])
        if r["motsStatus"] != "PUBLIABLE":
            reasons.append("mots:" + r["motsStatus"])
        if ex_w <= 12:
            proposal = "Niveau à réévaluer (extrait court) — ne pas activer sans validation"
        elif same and src_w >= 20:
            proposal = "Conserver entier, suspendu tant que la citation longue n'est pas documentée"
        elif ex_w >= 13:
            proposal = "Extrait proposé à contrôler (popularité + autonomie) avant activation"
        else:
            proposal = "Rester suspendu"
        rows.append({
            "id": r["id"],
            "reference": r["ref"],
            "niveau": r["level"],
            "mots_source": src_w,
            "mots_extrait": ex_w,
            "extrait_egal_source": "oui" if same else "non",
            "statut_dictee": r["dicteeStatus"],
            "statut_reference": r["referenceStatus"],
            "statut_mots": r["motsStatus"],
            "ambiguite": r["ambiguity"],
            "popularite": r["proof"],
            "proposition": proposal,
            "a_controler": r["excerpt"][:140]
        })

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()) if rows else ["id"])
        w.writeheader()
        w.writerows(rows)

    from collections import Counter
    print("N4 suspendus:", len(rows))
    print("extraits courts (≤12 mots):", sum(1 for r in rows if r["mots_extrait"] <= 12))
    print("extrait = source:", sum(1 for r in rows if r["extrait_egal_source"] == "oui"))
    print("propositions:", Counter(r["proposition"] for r in rows))
    print("écrit", OUT)


if __name__ == "__main__":
    main()
