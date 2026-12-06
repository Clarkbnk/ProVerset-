# -*- coding: utf-8 -*-
"""Renomme le projet Vercel (URL sans « arnaudbanaken ») et affiche les alias."""
import json
import os
import sys
import urllib.error
import urllib.request

TOKEN = os.environ.get("VERCEL_TOKEN", "").strip()
API = "https://api.vercel.com"
OLD = "pro-versets-plus"
NEW = "pro-versets-plus-bnk"
TEAM = "team_EsovGfgwvowmgMXMLs8r40R8"


def call(method, path, payload=None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Authorization", f"Bearer {TOKEN}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read().decode("utf-8") or "{}")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")
    except Exception as e:
        return 0, str(e)


def main():
    if not TOKEN:
        print("VERCEL_TOKEN manquant")
        return 1

    status, proj = call("GET", f"/v9/projects/{OLD}?teamId={TEAM}")
    if status != 200:
        print("Projet introuvable :", status, str(proj)[:200])
        return 1
    pid = proj.get("id")
    print("Projet actuel :", proj.get("name"), pid)
    print("Alias :", [a.get("alias") for a in proj.get("alias", [])][:5])

    status, res = call("PATCH", f"/v9/projects/{pid}?teamId={TEAM}", {"name": NEW})
    print("PATCH nom :", status)
    if status not in (200, 201):
        print(str(res)[:400])
        return 1
    print("Nouveau nom :", res.get("name"))
    print("Nouveaux alias :", [a.get("alias") for a in res.get("alias", [])][:5])
    return 0


if __name__ == "__main__":
    sys.exit(main())
