# -*- coding: utf-8 -*-
"""Déploiement statique PRO VERSETS+ vers Vercel via l'API v13.

Le jeton est lu dans la variable d'environnement VERCEL_TOKEN et n'est jamais
écrit sur disque ni affiché.
"""
import base64
import json
import os
import sys
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOKEN = os.environ.get("VERCEL_TOKEN", "").strip()
API = "https://api.vercel.com"

INCLUDE_DIRS = ("assets",)
ROOT_FILES = ("index.html", "manifest.webmanifest", "sw.js", "confidentialite.html", "support.html")
SKIP_DIRS = {".git", "tools", "docs", "shots", "node_modules", ".edgeprofile"}
SKIP_EXT = {".py", ".pyc", ".map"}


def collect():
    files = []
    for name in ROOT_FILES:
        path = os.path.join(ROOT, name)
        if os.path.isfile(path):
            files.append((name, path))
    for base in INCLUDE_DIRS:
        base_path = os.path.join(ROOT, base)
        for dirpath, dirnames, filenames in os.walk(base_path):
            dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
            for fn in filenames:
                if os.path.splitext(fn)[1].lower() in SKIP_EXT:
                    continue
                full = os.path.join(dirpath, fn)
                rel = os.path.relpath(full, ROOT).replace("\\", "/")
                files.append((rel, full))
    return files


def request(method, url, payload=None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Authorization", f"Bearer {TOKEN}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace")
        return e.code, body
    except Exception as e:  # réseau
        return 0, str(e)


def main():
    if not TOKEN:
        print("VERCEL_TOKEN manquant")
        return 1

    status, me = request("GET", f"{API}/v2/user")
    if status != 200:
        print("Jeton invalide ou inaccessible :", status, str(me)[:200])
        return 1
    user = me.get("user", me)
    print("Compte :", user.get("username") or user.get("email") or "ok")

    files = collect()
    total = sum(os.path.getsize(p) for _, p in files)
    print(f"{len(files)} fichiers, {total/1024:.0f} Ko")

    payload_files = []
    for rel, full in files:
        with open(full, "rb") as f:
            payload_files.append({
                "file": rel,
                "data": base64.b64encode(f.read()).decode("ascii"),
                "encoding": "base64"
            })

    payload = {
        "name": "pro-versets-plus-bnk",
        "files": payload_files,
        "target": "production",
        "projectSettings": {
            "framework": None,
            "buildCommand": None,
            "outputDirectory": None,
            "installCommand": None,
            "devCommand": None
        }
    }

    status, res = request("POST", f"{API}/v13/deployments?forceNew=1&skipAutoDetectionConfirmation=1", payload)
    if status not in (200, 201):
        print("Échec du déploiement :", status)
        print(str(res)[:800])
        return 1

    url = res.get("url") or (res.get("alias") or [None])[0]
    print("Déploiement créé :", url)
    print("ID :", res.get("id"))
    print("URL :", f"https://{url}")
    with open(os.path.join(ROOT, "..", "vercel_last.json"), "w", encoding="utf-8") as f:
        json.dump({"url": url, "id": res.get("id"), "at": res.get("createdAt")}, f, indent=1)
    return 0


if __name__ == "__main__":
    sys.exit(main())

