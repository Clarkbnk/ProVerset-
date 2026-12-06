# Audit & intégration V05 — Protocole 01 édition 02 + Protocole 02

> Date : 01/12/2026 · Aucune publication effectuée : modifications en environnement local uniquement.
> Sources : `Pro_Versets_Plus_700_Extraits_Ludiques_Prompt_Actualise_V05.xlsx` (feuille 18),
> `Protocole_01_Edition_02`, `Protocole_02_Edition_02`, deux protocoles lus intégralement.

## 1. Audit AVANT / APRÈS

| Domaine | État avant | État après | Verdict |
|---|---|---|---|
| Corpus | 500 passages (ids slugs), texte = passage entier | 700 passages `PV26-0001…0700`, texte source + extrait joué + correction balisée | Conforme V05 |
| Anciens versets | Chargés dans l'application | **Écrasés** : le corpus V05 remplace le catalogue ; les 500 anciens identifiants sont mappés | Conforme |
| Questions | Portaient sur le passage entier | Portent sur l'extrait joué `Q` uniquement | Conforme |
| Correction | Extraits soulignés sans source complète | Source intégrale + soulignement de `Q` seul | Conforme |
| Statuts par mode | Inexistants | `modes.dictee/reference/mots` issus des feuilles 02/03/04 | Conforme |
| Référence | 5 options générées, parfois fictives | 5 options réelles fournies par la feuille 03, mode désactivé sinon | Conforme |
| Mots du verset | Options générées, clés variables | 10 propositions officielles, clés ordonnées dans `Q` (3/4/5/5) | Conforme |
| Niveaux | 3 niveaux (facile/moyen/pro) | 4 niveaux N1–N4, libellés et cartes | Conforme |
| Parcours | Une voie, seuils 0/50/120… | **Deux voies** Dictée / Mots-Référence, seuils cumulés 12…342 | Conforme |
| Matrice N1–N4 | Absente | Matrice validée par tribu, tirage par question | Conforme |
| Étoiles | Barème 0/1/3 appliqué sans mention | Conservé **provisoire**, statut « À VALIDER » affiché, aucun bonus | Partiel (en attente) |
| Bonus / pertes / rétrogradation | Actifs (protection, −8) | **Désactivés** : aucun bonus, aucune perte, aucune descente | Conforme (non activés) |
| Historique joueurs | Attempts par anciens ids | Conservé ; résolution des anciens ids vers les nouveaux passages | Conforme |
| Chrono global | Absent | Non implémenté | Manquant |
| Défi Classique / Chrono verrouillé | Choix du jeu seulement | 4 niveaux ajoutés ; formats non implémentés | Partiel |
| Accueil 6 questions | Absent | Non implémenté | Manquant |
| Preuves / sceaux | Espacement 3×≥9/10 sur 7 jours | Modèle de preuves (1/jour, 3 jours, ≥10 jours → Ancré) + API ; interface non branchée | Partiel |
| Portail admin / import | CSV 500 | Non adapté aux colonnes V05 | Manquant |

## 2. Changements réellement codés

- **Données** : `assets/js/data/corpus700.js` généré depuis le classeur (source, extrait, correction, niveaux, statuts, options référence et mots, catégories, seuils, matrice). 700 entrées, 500 anciens identifiants appariés.
- **Chargement** : `index.html` ne charge plus l'ancien `corpus.js` ; `app.js` démarre sur `PV_CORPUS_V05`. L'ancien fichier reste sur disque pour le rollback.
- **Store** : deux voies `tracks.dictee` / `tracks.motsref` (migration de l'ancienne progression vers Dictée), preuves de mémoire (`addEvidence`, `sealFor`, une preuve par jour), résolution des anciens identifiants (`resolveId`, `attemptsFor`).
- **Moteur de session** : éligibilité par mode publié, extraction de `Q`, matrice N1–N4 par tribu, mode texte/vocal, quatre niveaux.
- **Tribus** : seuils cumulés validés `12, 26, 42, 59, 78, 100, 126, 157, 194, 238, 290, 342`, `tribeForBalance`, franchissement sans remise à zéro, bonus/protection/descente neutralisés, barème étoiles isolé sous `STAR_SCALE.status = 'À VALIDER'`.
- **Parcours UI** : sélecteur de voie, progression vers la fin de tribu, récompenses clarifiées, aide « Comment gagner des étoiles ? » réécrite (barème provisoire).
- **Quiz** : options officielles de mots (10) et de référence (5 réelles), correction affichant la source entière avec `Q` souligné.
- **Résultat / déblocage** : application par voie, écran de déblocage sans bonus fictif.
- **Défi** : quatre niveaux N1–N4 et libellés ; avertissement N4 (3 questions actives).
- **Tests** : suite réécrite pour le corpus V05, les deux voies, les preuves et les seuils.

## 3. Tests et captures

- **88 tests automatisés, 0 échec** (`node tools/test.mjs`) : intégrité des 700, contiguïté extrait/source, soulignement unique, statuts, 5 options réelles, 10 mots ordonnés, seuils, franchissement, voies indépendantes, preuves (1/jour, Ancré ≥10 jours), distribution, éligibilité.
- **Captures** : `shots/36-parcours-voies.png`, `shots/37-quiz-officiel.png`, `shots/38-correction-source.png`.
- **Contrôles navigateur locaux** : Focus, Avancer, Défi, Progression, Parcours sans erreur JS ; quiz mots avec 10 options ; correction avec source complète soulignée.

## 4. Questions actives / suspendues

| Mode | Publiées | Suspendues | N1 | N2 | N3 | N4 |
|---|---|---|---|---|---|---|
| Dictée | 562 | 138 (revue éditoriale) | 169 | 291 | 99 | **3** |
| Référence | 508 | 192 (183 revue + 9 ambiguës) | 153 | 262 | 90 | **3** |
| Mots | 561 | 139 | 168 | 291 | 99 | **3** |

**Alerte N4** : 131 passages classés N4, seulement 3 questions actives. Joseph (60 % N4) et Juda (80 %) ne peuvent pas être déployés comme si l'offre était suffisante. Aucun reclassement ni doublon n'a été créé. Le sélecteur Défi affiche l'avertissement.

## 5. Migration et rollback

- Migration additive : `tracks`, `evidences` ajoutés à l'état ; l'ancien `flags.tribes` est lu une fois et copié vers la voie Dictée, jamais supprimé.
- Les tentatives, sessions, étoiles et preuves existantes sont conservées ; les anciens identifiants sont résolus vers les nouveaux passages.
- **Rollback** : remettre `corpus.js` dans `index.html` et `PV_CORPUS` dans `app.js` ; l'état local reste compatible (les champs ajoutés sont ignorés). Aucune donnée n'est détruite par le retour arrière.

## 6. Décisions à valider (non activées)

1. Barème score → étoiles (0/1/2/3 proposé ; l'existant 0/1/3 est conservé comme provisoire).
2. Bonus d'excellence, de série, de franchissement ; plafonds.
3. Pertes d'étoiles, protection débutants, rétrogradation (désactivées).
4. Durées exactes du chrono global et du Défi chrono.
5. Seuils « À consolider » et cadence J30/J60/J120.
6. Deux preuves de référence sur deux jours (maîtrise combinée).

## 7. Testé / non testé

**Testé localement** : intégrité des données, éligibilité, quiz, correction, parcours, deux voies, seuils, preuves, non-régression des écrans.

**Non testé** : appareil physique, dictée vocale réelle (ASR), chrono global (non codé), invitations Défi (non codées), import admin V05 (non adapté), production (aucun déploiement).

**Non implémenté dans cette passe** : chrono global, formats Défi et verrouillage des paramètres, accueil 6 questions, feuille de route 40 passages, interface des sceaux, collision de références au-delà des 9 cas déjà désactivés, enrichissement N4.

## 8. Compléments implémentés (même journée)

| Élément | État | Détail |
|---|---|---|
| Chrono global | ✅ | Enveloppe globale, sans expiration par question ; pastille flottante ; arrêt à 0 et classement sur les réponses validées. Durée d'essai 2:20 → 4:10, **désactivée par défaut** (réglage Paramètres). |
| Défi : format | ✅ | Classique / Chrono global choisis avant la partie ; durées 2:20, 3:00, 5:00 proposées comme essai ; paramètres figés au lancement. |
| Accueil 6 questions | ✅ | Fenêtre unique, sans score, 6 questions + objectif modifiable (20/40/60/100), « Passer » possible ; relançable depuis Paramètres. |
| Feuille de route | ✅ | Objectif enregistré (prefs.objective), affiché dans Progression. |
| Sceaux de mémoire | ✅ | Preuves autonomes enregistrées sur résultat ≥ 9/10 sans aide ; compteurs Retrouvé / Retenu / Ancré dans Progression. |
| Défi 4 niveaux | ✅ | Facile = N1, Moyen = N2, Maîtrise = N3, Pro = N4, avec avertissement N4. |

Tests : **93 automatisés, 0 échec** (dont chrono, objectif, sceaux, voies, seuils).

Reste en attente : import admin V05, enrichissement N4, invitations/salons, supervision de groupe, collisions de références au-delà des 9 cas désactivés.
