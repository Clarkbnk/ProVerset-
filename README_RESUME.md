# PRO VERSETS+ — dossier de reprise du projet

Version du 02/12/2026 · application v2.5.0 · corpus V05 (700 passages LS1910)

## 1. Contenu

```
app/                    l'application complète, sans dépendances
  index.html
  sw.js                 service worker (cache pv-v2.5.0)
  server.mjs            petit serveur local (aucune installation)
  assets/
    css/                styles, dont parcours-home.css et question.css
    js/
      core/             routeur, store, UI, guide, emblèmes vectoriels
      engine/           session, scoring, maîtrise, tribus, analytique
      screens/          focus, avancer, défi, parcours, quiz, play…
      data/             corpus700.js (700 passages) + meta
    img/parcours/       12 emblèmes SVG dorés, castle.png, emblem-hero.png
  docs/                 conformité, recette, audit V05, spec pixel
  livrables/            classeur Excel de mise à jour, diagnostic N4
  tools/                tests, captures, scripts de génération
  data_src/             corpus700.json (source éditable)
references/
  parcours-reference.jpg        la capture à reproduire
  question-mots.jpg             écran mots du verset
  question-reference.jpg        écran retrouver la référence
  specifications/               Protocols 01/02, classeur V05, prompt V05, spec Parcours
captures/               22 captures JPEG des écrans actuels
game-studio/            projet d'assets Game Studio (12 slots prêts)
```

## 2. Lancer l'application

```powershell
cd app
node server.mjs 5183
# ouvrir http://127.0.0.1:5183
```

Aucun `npm install`. Le service worker sert les fichiers en cache ; après une modification,
incrémenter `VERSION` dans `sw.js` ou recharger deux fois.

## 3. Tests

```powershell
cd app
node tools/test.mjs        # 104 tests, 0 échec attendu
node tools/shot.mjs        # captures 390×844 dans shots/
```

## 4. Modifier le visuel du Parcours

| Élément | Fichier |
|---|---|
| Structure de l'écran | `app/assets/js/screens/parcours.js` (fonction `render`) |
| Styles | `app/assets/css/parcours-home.css` (classes `ph-*`) |
| Emblèmes | `app/assets/img/parcours/emblem_<nom>.svg` (12 fichiers) |
| Château / paysage | `app/assets/img/parcours/castle.png` |
| Logo | SVG intégré dans `app/assets/js/core/ui.js` (`LOGO_MARK`) |
| Polices | variables dans `app/assets/css/tokens.css` |

**Remplacer par des emblèmes peints** : déposer les PNG dans `assets/img/parcours/` puis, dans
`parcours.js`, remplacer `.svg` par `.png` dans `emblem()` et `heroEmblem()`. Aucune autre
modification n'est nécessaire : les tailles sont gérées par la CSS.

Le dossier `references/` contient les captures et les spécifications : mesures, palette et liste
d'assets dans `app/docs/SPEC_PARCOURS_PIXEL.md`.

## 5. Données

- 700 passages `PV26-0001…0700` avec texte source, extrait joué, correction, niveau N1–N4 et
  statuts de publication par mode.
- Ne pas éditer `assets/js/data/corpus700.js` à la main : régénérer avec
  `python tools/extract_v05.py` puis `python tools/build_corpus_v05.py` (Python + openpyxl).
- Import administrateur : format V05 (`id;book;chapter;start;end;source;excerpt;level;dictee;reference;mots;category;themes`),
  fusion par identifiant, sauvegarde préalable.

## 6. Game Studio (assets IA)

`game-studio/parcours-assets` contient les 12 slots et l'image de référence. La génération est
bloquée tant qu'aucun service d'image n'est configuré :

```powershell
$env:OPENAI_API_KEY = "sk-..."      # facturé à l'image
# ou
npm install -g @openai/codex ; codex login
```

## 7. Déploiement

Le jeton Vercel n'est **pas** inclus dans ce dossier (sécurité). Pour republier :

```powershell
$env:VERCEL_TOKEN = "<votre jeton>"
python tools/deploy_vercel.py
```

L'URL de production actuelle : https://pro-versets-plus-bnk.vercel.app

## 8. Points ouverts

- Emblèmes vectoriels, pas peints ; illustration limitée au château ; polices système.
- Barème score → étoiles **provisoire** (aucun bonus, perte, ni rétrogradation activés).
- Offre N4 insuffisante (3 questions actives) : Joseph et Juda ne sont pas finalisés.
- Durées du chrono à valider ; invitations/salons et supervision de groupe nécessitent un backend.
- Décision de navigation : barre interne Parcours + menu principal à 5 onglets conservés.

## 9. Historique utile

- `app/docs/AUDIT_V05_CORRECTIF.md` : anomalies, correctifs, tests, verdict.
- `app/docs/CONFORMITE.md` : correspondance Protocoles 01/02.
- `app/docs/SPEC_PARCOURS_PIXEL.md` : mesures et assets nécessaires au point pour point.
