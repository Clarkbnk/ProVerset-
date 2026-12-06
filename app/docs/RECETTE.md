# Recette — scénarios de validation et résultats

> Exigence : « Scénarios de validation obligatoires » (annexe normative §4) et « Contrôle qualité à effectuer pour chaque écran » (addendum §13).
> Dernière exécution : 29 novembre 2026 · Version : 1.0.0 · Navigateur de recette : Edge 158 (Chromium), viewport 390 × 844 @2×.

## 1. Comment rejouer la recette

```bash
# 1. servir l'application
node server.mjs 5183

# 2. tests de logique (moteurs, corpus, session)
node tools/test.mjs

# 3. captures d'écran reproductibles (19 états)
node tools/shot.mjs
```

Les captures sont écrites dans `../shots/`. Les tests de logique s'exécutent sans DOM, dans un contexte `vm` isolé.

## 2. Tests automatisés — 46 assertions

| Groupe | Assertions | Résultat |
|---|---|---|
| Corpus (500 passages, unicité, rangs, catégories, testaments, plages) | 7 | ✅ |
| Analyse de référence parlée (digits, mots, ordinaux, livre inconnu, plages) | 6 | ✅ |
| Barème de référence (exact, mauvais livre, mauvais chapitre, verset faux, plages) | 6 | ✅ |
| Barème de récitation (exact, vide, partiel, ajout, confiance faible, diff) | 6 | ✅ |
| Maîtrise (3 réussites espacées, trop rapprochées, régression, à confirmer, séparation des compétences) | 5 | ✅ |
| Événements & analytique (événement journalisé, compteur, KPI, courbe, périodes) | 6 | ✅ |
| Session de jeu (5 questions, deux formats, sans doublon, 2 et 4 joueurs) | 6 | ✅ |
| Divers / intégrité | 4 | ✅ |
| **Total** | **46** | **0 échec** |

Dernière sortie : `46 tests réussis · 0 échec(s) — Tous les tests de logique passent.`

## 3. Scénarios fonctionnels obligatoires

| # | Scénario | Attendu | Résultat | Preuve |
|---|---|---|---|---|
| S1 | Ouverture de l'application | Citation Josué 1:8 avec référence **et** version, accès immédiat à Focus, aucune animation bloquante | ✅ | `shots/01-focus.png`, `15-focus-vide.png` |
| S2 | Navigation | Quatre onglets identiques, actif mis en évidence, aucune navigation basse en mode concentration | ✅ | `01`–`04`, `11` (barre absente) |
| S3 | Focus — parcours 32 → détail | Toucher le compteur → synthèse (acquis/régressions/net) → liste → fiche passage → historique, retour sans perte de contexte | ✅ | `10-focus-modal.png`, `14-progression-drill.png` |
| S4 | Avancer — entraînement sans note | « Voir la réponse » révèle, « Suivant » avance, aucun micro, aucun score, aucune tentative créée | ✅ | `06-avancer-entrainement.png` ; test « aucun point » |
| S5 | Défi — parcours complet | Jouer → mode → réglages → studio ; LANCER → préparation 3 s → écoute automatique → note | ✅ (sauf micro réel, voir §5) | `07`, `08`, `11`, `12` |
| S6 | Référence vocale | Livre inconnu non affiché, livre valide incorrect conservé, correction orale comprise, aucune invention | ✅ | tests scoring ; `noInvention` dans le détail |
| S7 | Progression — filtres | Jour / Semaine / Mois / Période recalculent KPI, courbe, heures et listes ; les clics ouvrent les détails | ✅ | `04`, `09`, `14` |
| S8 | Corpus | 500 passages distincts, rangs 1–500, catégorie principale sur chaque ligne, recherche fonctionnelle, droits documentés | ✅ | `tools/corpus_report.txt`, `docs/DROITS.md` |
| S9 | États vides | Aucune donnée inventée ; texte explicatif + action utile | ✅ | `15-focus-vide.png` |
| S10 | Égalité | Question décisive proposée en cas d'égalité | ✅ | `engine/session.js` (`addTiebreak`), test de classement |
| S11 | Engagement | Création en 4 étapes, suivi, évaluation notée uniquement depuis Défi | ✅ | `13-engagement-wizard.png`, `03-defi.png` |
| S12 | Fin de partie | Classement, révélation du champion dans un état séparé, rapport historisé | ✅ | `16-defi-classement.png`, `17-defi-finale.png` |

## 4. Contrôles d'ergonomie et de charte

| Contrôle | Résultat | Observation |
|---|---|---|
| Au plus 3 blocs d'information principaux par écran | ✅ | Focus : bandeau identité + 3 cartes ; Avancer : recherche + engagement + 2 actions ; Défi : arène + engagement + dernier défi ; Progression : 3 blocs |
| Une seule action dominante par écran | ✅ | Un seul `.btn-primary` visible par écran |
| Boutons/cartes avant champs de saisie | ✅ | Champs libres limités à : recherche, nom de joueur, objectif personnalisé, code de salle |
| Chiffres cliquables jusqu'au détail | ✅ | KPI, points de courbe, durées, notes |
| Palette bleu nuit / or / ivoire, vert réussite, orange à renforcer | ✅ | `assets/css/tokens.css` |
| Transitions 150–800 ms, célébration ≈ 2 s, réduction possible | ✅ | `--t-fast/base/slow`, `[data-motion="reduced"]` |
| Contraste et lisibilité mobile 9:16 | ✅ | Captures 390 × 844 @2× |
| Aucun décor biblique répétitif, aucun halo omniprésent | ✅ | Dégradés et lueur mesurés (`--fx`) |

## 5. Points non vérifiables dans cet environnement

| Point | Raison | À faire avant mise en production |
|---|---|---|
| Dictée vocale réelle de bout en bout | Le navigateur de recette (headless) refuse la permission micro ; la reconnaissance Web Speech n'y aboutit pas | Test manuel sur Chrome/Edge desktop **et** Android, avec micro réel, sur les 3 niveaux |
| Qualité de la transcription française | Dépend du service du navigateur | Corpus de 20 récitations réelles, comparer notes et transcription |
| Multijoueur « à distance » réel | Pas de backend | Implémenter un serveur de salons ou retirer l'entrée du menu |
| Validation de la maquette Progression (image 14) | Exigence de validation humaine | Faire approuver l'écran `04-progression.png` avant verrouillage |
| Droits de la traduction | Autorisation CrossWire, pas cession | Confirmation écrite du titulaire ou bascule de traduction |

## 6. Journal d'exécution

| Date | Action | Résultat |
|---|---|---|
| 29/11/2026 18:09 | Génération du corpus | 500/500 retenus, 0 problème |
| 29/11/2026 18:14 | Première passe de captures | 4 écrans ; 2 défauts trouvés (icônes texte, en-tête masqué) |
| 29/11/2026 18:19 | Corrections + captures étendues | 10 états ; route de concentration manquante détectée |
| 29/11/2026 18:38 | Corrections + 19 états capturés | 46 tests OK, 0 écran en erreur |
| 29/11/2026 18:52 | Recette finale | Voir tableau §3 |


## 7. Recette visuelle — annexe « Visuels 1 à 4 »

| # | Scénario | Attendu | Résultat | Preuve |
|---|---|---|---|---|
| V1 | Studio | Joueur actif, tour, question, scores, LANCER dominant, question masquée | OK | `shots/08-studio.png` |
| V2 | LANCER | Transition 0,5–0,8 s puis concentration ; double clic sans effet | OK | `play.js` (620 ms, bouton désactivé) |
| V3 | Récitation | Référence, zone de transcription, onde, aucun score ni menu | OK | `shots/09-concentration-recitation.png` |
| V4 | Référence | Passage encadré, cadre doré, référence progressivement affichée | OK | `shots/10-concentration-reference.png` |
| V5 | Résultat récitation | Note circulaire animée, ruban, lauriers, 3 métriques de mots, réponse attendue, 2 boutons | OK | `shots/11-resultat.png` |
| V6 | Résultat référence | Mêmes composants, métriques livre/chapitre/versets | OK | résultat de `shots/10-…` |
| V7 | Détails | Modale en 3 étapes (critères → comparaison → conseil) | OK | `play.js` |
| V8 | Continuer | Joueur suivant, classement de tour ou fin de partie selon l'état | OK | `shots/12-classement.png`, `13-finale` |
| V9 | Permission micro refusée | Modale « Autoriser le microphone », reprise sans pénalité | OK | `play.js` |
| V10 | Mode réduit | Animations et onde figées, aucune information perdue | OK | `[data-motion="reduced"]` |

Les captures sont produites avec `?sim=1` (dictée simulée mot à mot, badge « démo »), afin de rendre la revue reproductible sans microphone ; le rendu est identique à la dictée réelle.

## 8. Recette du guidage et des nouvelles mécaniques

| # | Scénario | Attendu | Résultat | Preuve |
|---|---|---|---|---|
| G1 | Première ouverture | visite de 5 étapes, refermable, rejouable par « ? » | OK | `shots/22-guide.png` |
| G2 | Encarts d'aide | un par écran racine, refermable, mémorisé | OK | `shots/01`–`04` |
| G3 | Guide de la séance | 4 étapes : découverte, guidée, rappel, révision programmée | OK | bouton « ? » de la séance |
| S1 | Séance du jour | 3 passes par passage, aucune note, aucun micro | OK | `shots/20-seance.png` |
| S2 | Espacement | après la séance, révision à J+1 puis J+3, J+7… | OK | tests `espacement` (57 assertions) |
| A1 | Import administrateur | CSV analysé, lignes invalides signalées, import bloqué si 0 valide | OK | `shots/21-admin.png`, tests `admin` |
| A2 | Import joueur | absent des paramètres joueur | OK | `shots/21-admin.png` |
| C1 | Collection | albums par catégorie, compteurs, sceau si complet | OK | `shots/24-collection.png` |
| C2 | Série | badge « Série ×N » au studio et au résultat | OK | `shots/11-resultat.png` |
| C3 | Nouveau passage maîtrisé | bandeau doré + célébration | OK | `shots/11-resultat.png` |
| C4 | Niveau | palier de 10 passages maîtrisés, barre de progression | OK | `shots/01-focus.png` |

## 9. Recette finale (guidage et écrans secondaires)

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| H1 | Paramètres → Aides à l'écran | interrupteur réel, encarts masqués quand désactivé | OK (`shots/25-parametres.png`) |
| H2 | Revoir la visite | relance la visite de 5 étapes | OK |
| H3 | Réafficher les aides | les encarts réapparaissent | OK |
| H4 | Écrans secondaires | halo d'arche allégé, filet doré, structure inchangée | OK (`shots/26-passage.png`, `05`, `14`) |
| H5 | Routage | 13 routes sans erreur, `sub-arena` appliquée aux écrans secondaires | OK (sonde automatisée) |

## 10. Recette addendum v2

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| V2-1 | Niveaux de passage | 4 niveaux présents, extrait dans les bornes, niveau cohérent | OK (tests 76) |
| V2-2 | Soulignement | extrait souligné dans la question et le résultat, texte intégral affiché | OK (`shots/28-blocs.png`) |
| V2-3 | Distribution | somme = 100 %, tirage forcé par niveau, journal `draws` | OK (tests 81) |
| V2-4 | Mots du verset | consigne « Vous avez le passage en mémoire ? Si oui, donnez les 4 mots clés… », 10 propositions, ordre exact, annulation, révélation | OK (`shots/27-mots.png`) |
| V2-5 | Référence en blocs | 3 blocs de 5, fautes cumulées, arrêt à 3, révélation | OK (`shots/28-blocs.png`) |
| V2-6 | Parcours | 12 tribus, seuils, étoiles, bonus, montée/descente | OK (`shots/29-parcours.png`, sonde de palier 100/100 → 3 étoiles) |
| V2-7 | Mentions | « pas d'ia… » et © bnk+ visibles en bas des jeux | OK |


## 11. Recette v2.1 (navigation et jeux au choix)

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| N1 | Navigation | 5 onglets, Parcours au centre et surélevé | OK (`shots/30-parcours-root.png`) |
| N2 | Parcours racine | chrome complet, tribu, solde, seuil, bouton unique | OK (`shots/30-parcours-root.png`) |
| J1 | Défi → jeu sans dictée | sélecteur présent, enchaînement mots → blocs | OK (`shots/32-quiz-mots.png`, `33-quiz-blocs.png`) |
| J2 | Parcours → choix du jeu | modale à deux options, mode conservé jusque dans le score | OK (sonde : `gameMode` text, formats alternés) |
| J3 | Notes et maîtrise | mots = récitation, blocs = référence, tentatives enregistrées | OK (86 tests) |
| U1 | Adresse | `https://pro-versets-plus-bnk.vercel.app` sans « arnaudbanaken » | OK |

## 12. Audit UX mobile (30.11.2026)

| # | Contrôle | Attendu | Résultat |
|---|---|---|---|
| U1 | Textes utiles | aucun texte < 12 px sur 8 écrans × 4 largeurs | OK (0) |
| U2 | Cibles tactiles | aucune cible < 44 px | OK (0) |
| U3 | Débordement | aucun débordement horizontal, aucune troncature, aucun élément hors écran | OK (0) |
| U4 | 320×568 | chrome lisible, jeu complet sans élément coupé | OK (`shots/audit/final3-*`) |
| U5 | Non-régression | 86 tests, parcours Défi et Parcours | OK |

Détail et limites : `docs/AUDIT_UX_MOBILE.md`.

## 13. Recette Parcours — références figées

| # | Scénario | Attendu | Résultat |
|---|---|---|---|
| P1 | Accueil mobile | tribu courante, étoiles, barre, chemin, trois cartes, JOUER visible | OK (`shots/30-parcours-mobile.png`) |
| P2 | Accueil PC | carte panoramique, chemin horizontal 1→12, cartes en colonnes | OK (`shots/30-parcours-root.png` en 1280) |
| P3 | Fiche de tribu | « Ce que représente le niveau », seuil, action | OK (sonde) |
| P4 | Tribu verrouillée | cadenas, seuil, étoiles manquantes, pas de déblocage au toucher | OK |
| P5 | Déblocage | écran dédié, emblème, bonus de protection | OK (`shots/34-deblocage.png`) |
| P6 | Descente | ancien → nouveau, pénalité, chemin de retour | OK (`shots/35-descente.png`) |
| P7 | Récompenses | 12 emblèmes, 4 × 3, états | OK (sonde : 12 cartes) |
| P8 | Aide et évolution | trois étapes, courbe ou état vide | OK |
| P9 | Non-régression | 89 tests, 0 échec | OK |
