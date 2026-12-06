# PRO VERSETS+

Application de mémorisation biblique vocale, premium et hors-ligne : apprentissage libre **sans note**, engagements personnels, **évaluations notées** et suivi de maîtrise. Réalisée d'après le cahier des charges PRO VERSETS+ (30 pages, addendum et annexes normatives).

![Focus](shots/01-focus.png)

## Démarrer en 30 secondes

```bash
cd pro-versets-plus
node server.mjs
# → http://127.0.0.1:5183
```

Pour voir les écrans remplis : `http://127.0.0.1:5183/index.html#/focus?demo=1`
(Navigateur Chromium recommandé pour la dictée vocale.)

## Les quatre fenêtres

| | Rôle | Ce qu'on y fait |
|---|---|---|
| **Focus** | Accueil essentiel | Verset d'ouverture Josué 1:8 · passages maîtrisés · engagement actif · prochain pas recommandé |
| **Avancer** | Explorer et mémoriser sans note | Recherche (référence, mots, livre, thème, catégorie) · entraînement « voir la réponse » sans micro ni point · engagements en 4 étapes |
| **Défi** | Toutes les évaluations notées | Solo · entre amis · à distance · évaluation d'engagement · studio → concentration → résultat /10 → classement → finale |
| **Progression** | Reporting utile | Maîtrise actuelle et variation nette · courbe datée · temps actif · filtres Jour/Semaine/Mois/Période · analyse au clic |

Barre inférieure commune `Focus · Avancer · Parcours · Défi · Progression`, onglet central surélevé, masquée pendant les séquences immersives. Défi et Parcours proposent deux jeux : dictée vocale, ou mots & référence sans microphone.

## Défi — parcours visuel (visuels 1 à 4)

Le parcours de jeu reprend les quatre visuels normatifs : studio (joueur appelé), récitation, référence et résultat immédiat. Composants DOM/CSS/SVG réels, contenus pilotés par la partie.

![Visuels 1 à 4](shots/00-visuels-1-a-4.png)

| Visuel | Écran | Capture |
|---|---|---|
| 1 | Studio : arche, logo + devise, trois badges, panneau octogonal, LANCER, cartes joueurs | `shots/08-studio.png` |
| 2 | Récitation : identité, anneau de temps, référence, transcription en direct, onde | `shots/09-concentration-recitation.png` |
| 3 | Référence : passage, cadre doré, référence progressive | `shots/10-concentration-reference.png` |
| 4 | Résultat : note circulaire, ruban, lauriers, métriques, réponse attendue | `shots/11-resultat.png` |
| 5 | Classement de tour (hors annexe normative, même système) | `shots/12-classement.png` |

Détail de la correspondance et des adaptations : **[docs/VISUELS_1_A_4.md](docs/VISUELS_1_A_4.md)**.

## Points clés d'implémentation

- **500 passages réels** Louis Segond 1910, 66 livres, 12 catégories, rangs 1–500 sans doublon (`assets/js/data/corpus.js`, généré et vérifié).
- **Moteur de maîtrise** : trois réussites ≥ 9/10 espacées, dont une vérification après 7 jours ; régression après réévaluation ; « à confirmer » au-delà de 30 jours — jamais « oublié ».
- **Barème /10** : référence = livre 4 · chapitre 3 · verset initial 2 · verset final 1, avec règles d'équité par niveau ; récitation = alignement mot à mot (LCS), omissions/ajouts/substitutions, tolérance si la reconnaissance est incertaine.
- **Dictée vocale** : Web Speech API (`fr-FR`), préparation 3 s, micro automatique, 5 s pour commencer, fin par silence détecté, transcription en direct, aucun bouton micro.
- **Analyse vérifiable** : chaque chiffre ouvre une modale qui explique son périmètre, sa période, sa méthode de calcul et ses composants, puis la liste et la fiche.
- **Hors-ligne** : service worker, installation PWA, aucune ressource externe (polices système, icônes SVG internes).
- **Aucune donnée envoyée** : persistance locale, export/import JSON, aucun audio conservé.

## Vérifier

```bash
node tools/test.mjs     # 46 assertions : corpus, barèmes, maîtrise, analytique, sessions
node tools/shot.mjs     # 19 captures reproductibles (protocole DevTools, 390×844 @2×)
```

Captures principales : `01-focus`, `02-avancer`, `03-defi`, `04-progression`, `08-defi-studio`, `11-defi-concentration`, `12-defi-resultat`, `16-defi-classement`, `17-defi-finale` — dans `../shots/` après exécution de `shot.mjs`.

## Documentation

| Document | Contenu |
|---|---|
| [docs/CONFORMITE.md](docs/CONFORMITE.md) | Fiche de conformité exigée : références lues, critères C01–C16, contrôle qualité par écran, écarts justifiés |
| [docs/METRIQUES.md](docs/METRIQUES.md) | Définition, formule, source et parcours de vérification de chaque indicateur |
| [docs/DROITS.md](docs/DROITS.md) | Statut de la traduction, méthode de classement 1–500, conservation des données |
| [docs/RECETTE.md](docs/RECETTE.md) | Scénarios obligatoires, résultats, points non vérifiables |
| [docs/GUIDE.md](docs/GUIDE.md) | Installation, PWA, modèle de données, mise à jour, dépannage |

## Écarts déclarés

Quatre écarts sont documentés et justifiés dans `docs/CONFORMITE.md` §6 : reconnaissance vocale par le navigateur (pas d'ASR serveur), multijoueur distant sans backend, import du corpus par script plutôt que par écran d'administration, et maquette Progression (image 14) non validée humainement. Aucun ne contredit une contrainte fonctionnelle écrite.

## Structure

```
index.html · manifest.webmanifest · sw.js · server.mjs
assets/css/{tokens,base,components,screens}.css
assets/js/{core,engine,data,screens}/
tools/{build_corpus.py,test.mjs,shot.mjs,probe.mjs,make_icons.py}
docs/{CONFORMITE,METRIQUES,DROITS,RECETTE,GUIDE}.md
```

Sans bundler ni dépendance : scripts classiques en IIFE sous `window.PV`, ordre déclaré dans `index.html`.


## Guidage et processus

Chaque processus est expliqué, pas seulement disponible :

- **Visite d'ouverture** (5 étapes) : la boucle, Focus, Avancer, Défi, Progression. Rejouable via le bouton « ? ».
- **Aides contextuelles** : encart refermable en haut de Focus, Avancer, Défi, Progression, Séance.
- **Guides dédiés** : séance (3 passes), engagement (4 étapes), défi (studio → dictée → note), progression (filtres → détail), administration.
- **Séance du jour** : découverte → récitation guidée → rappel complet, puis révision programmée J+1, J+3, J+7, 14, 30.
- **Ma collection** : 12 albums thématiques, sceau de couronne quand un album est complet.

## Design

- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — harmonisation visuelle : jetons, composants, mouvement, accessibilité, checklist de revue.
- [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) — boucle de jeu, niveaux, séries, collection, récompenses, propositions P1/P2/P3.
- [docs/BRAND.md](docs/BRAND.md) — logo, couleurs, usages.

## Espace administrateur

Paramètres → **Espace administrateur** (#/admin) : corpus actif, import CSV vérifié ligne par ligne (livre, chapitre, plage, catégorie, doublons), export du corpus, sauvegardes de progression. Les joueurs n'ont plus accès à l'import.
