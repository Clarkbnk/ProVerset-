# -*- coding: utf-8 -*-
"""Désactive la protection SSO du projet PRO VERSETS+ pour un accès public."""
import json
import os
import sys
import urllib.error
import urllib.request

TOKEN = os.environ.get("VERCEL_TOKEN", "").strip()
API = "https://api.vercel.com"
PROJECT = "pro-versets-plus"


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

    status, teams = call("GET", "/v2/teams")
    team_id = None
    if status == 200:
        for t in teams.get("teams", []):
            slug = t.get("slug") or ""
            if "arnaudbanaken" in slug:
                team_id = t.get("id")
                print("Équipe :", slug, team_id)

    qs = f"?teamId={team_id}" if team_id else ""
    status, proj = call("GET", f"/v9/projects/{PROJECT}{qs}")
    if status != 200:
        print("Projet introuvable :", status, str(proj)[:200])
        return 1

    pid = proj.get("id")
    print("Projet :", proj.get("name"), pid)
    print("Protection actuelle :", json.dumps(proj.get("ssoProtection"))[:160])

    patch = {"ssoProtection": None, "passwordProtection": None}
    status, res = call("PATCH", f"/v9/projects/{pid}{qs}", patch)
    print("PATCH", status, str(res)[:300])
    return 0 if status in (200, 201) else 1


if __name__ == "__main__":
    sys.exit(main())
