# Fiche de conformité — PRO VERSETS+

> Document exigé par l'addendum obligatoire (§0) : « la lecture et la compréhension doivent être confirmées dans une courte fiche de conformité : références utilisées, règles respectées, écarts éventuels et justification ».
> Version applicative : **1.0.0** · Date : 29 novembre 2026 · Auteur : équipe de réalisation.

## 1. Références lues et utilisées

| Référence | Contenu | Utilisation dans le produit |
|---|---|---|
| Cahier des charges, p. 1–12 | Vision, 4 onglets, parcours de jeu, notation, charte, critères C01–C16 | Architecture des 4 fenêtres, moteur de notation, charte, critères d'acceptation |
| Annexe de conception, p. 18–26 | Fenêtres 11 à 14, implémentation, recette, image 14 à créer | Structure des écrans Focus / Avancer / Défi / Progression, assistants, tests |
| Annexe normative, p. 27–30 | Modales, corpus de 500 passages, reporting, livrables | Corpus réel, modèle de données, métriques, scénarios de validation |
| Addendum obligatoire, p. 13–17 | Trois informations max, boutons avant formulaires, analyse au clic, filtres temporels | Ergonomie, modales analytiques, composant de période |
| Images 1–10 (p. 5–10) | Références d'ambiance du jeu (studio, dictée, résultat, compétition, lecture) | Palette, hiérarchie, sobriété des écrans immersifs |
| Images 11–13 (p. 19–21) | Focus, Avancer, Défi (références esthétiques) | Proportions, cartes, barre basse à quatre onglets |
| Image 14 | Annoncée comme non produite / à valider | **Écart E07** : l'écran Progression a été conçu et codé, mais non validé comme maquette graphique |

**Règle de priorité appliquée** en cas de divergence : (1) contraintes fonctionnelles écrites, (2) architecture des quatre menus, (3) identité visuelle des images 1–10, (4) propositions de détail. Les images 11–14 n'ont jamais été prises pour les maquettes finales des quatre menus (C16) : elles ont servi de référence d'ambiance, et les compositions ont été recréées selon les fiches écrites.

## 2. Règles structurantes respectées

| Règle | Mise en œuvre | Vérification |
|---|---|---|
| Quatre onglets exactement nommés | `Focus · Avancer · Défi · Progression`, barre basse commune | `assets/js/app.js` (TABS), captures 01–04 |
| Barre identique et stable sur les 4 racines | Composant unique `#tabbar`, état actif or, même ordre | captures 01–04 ; masquée sur les écrans immersifs |
| Trois blocs d'information max par écran | Focus = verset (bandeau d'identité) + 3 cartes ; Avancer = recherche + engagement + 2 actions ; Défi = arène + engagement + dernier défi ; Progression = 3 blocs | revue écran par écran (§5) |
| Une seule action dominante | Un seul `.btn-primary` par écran ; actions secondaires en `btn-ghost` / `btn-quiet` | captures |
| Boutons avant formulaires | Puces, cartes sélectionnables, segments, quantités prédéfinies ; champs libres limités à recherche, nom, objectif personnalisé, code de salle | `screens/engagement.js`, `screens/avancer.js`, `screens/defi.js` |
| Du regroupé au détaillé | Tout KPI / point de courbe ouvre une modale contextualisée, puis liste filtrée, puis fiche passage, puis historique | `screens/progression.js`, `screen/focus.js` |
| Modales pour expliquer, parcours en étapes pour agir | `PV.modal` (feuille + pile de contexte) ; assistant d'engagement en 4 étapes | `core/modal.js`, `screens/engagement.js` |
| Entraînement sans note ni micro | Écran `M'entraîner` : `Voir la réponse`, `Suivant`, `Répéter`, `À revoir` ; aucun `addAttempt` sur ce parcours | `screens/training.js` ; test automatisé « aucun point » |
| Défi centralise toutes les évaluations notées | Seuls les parcours `defi/*` appellent `addAttempt` | `engine/session.js` |
| Filtres Jour/Semaine/Mois/Période cohérents | Un seul `rangeFor()` alimente KPI, courbe, listes et comparaisons | `engine/analytics.js` |
| Accessibilité et qualité réglables | Qualité (Économique/Standard/Ultra), intensité d'effets, animations réduites, sons | `screens/transverse.js` |
| États vides / erreurs sans données inventées | `empty()` honnête partout ; aucune série simulée hors mode démonstration identifié | captures et code |

## 3. Conformité aux critères C01–C16

| Critère | Statut | Preuve / implémentation |
|---|---|---|
| C01 — onglets nommés exactement | ✅ | `app.js` TABS ; captures 01–04 |
| C02 — Focus ni engagement complet, ni tableau surchargé | ✅ | 3 cartes, aucun tableau ; détails en modales |
| C03 — recherche par mots, référence, thème, catégorie | ✅ | `screens/avancer.js` (`results()`), puces de filtres |
| C04 — entraînement sans micro, dictée, score ni points | ✅ | `screens/training.js` ; aucune écriture dans `attempts` |
| C05 — engagement créé/suivi dans Avancer, évaluation dans Défi | ✅ | `engagementWizard`, `engagementDetail`, `/defi/modes?engagement=` |
| C06 — Solo, Entre amis, À distance + évaluation d'engagement | ✅ | `screens/defi.js` (4 entrées) |
| C07 — 3 s de préparation, micro automatique, 5 s pour commencer | ✅ | `screens/play.js` (`prep` interval, `startTimer`) |
| C08 — concentration : nom, question, zone, temps discret | ✅ | `.concentration` ; aucune navigation, aucun score |
| C09 — moteur distinguant récitation et référence, sans livre inventé | ✅ | `engine/scoring.js` ; test « livre inconnu non inventé » |
| C10 — corrections orales et réponses partielles sans complétion | ✅ | `applyCorrections()`, LCS, `noInvention` |
| C11 — note et fidélité après la réponse, détails sur demande | ✅ | `screens/play.js` (`renderResultat`, modale de détail) |
| C12 — maîtrise par réussites espacées, régressions visibles | ✅ | `engine/mastery.js` ; événements `mastery_gain/loss` datés |
| C13 — nouvelles fenêtres dans la charte | ✅ | jetons `tokens.css`, captures |
| C14 — au plus 3 infos principales + 1 action dominante | ✅ | §5 |
| C15 — Josué 1:8 à chaque ouverture, avec référence et version | ✅ | bandeau Focus, modale du verset |
| C16 — images 11–14 non reprises comme maquettes finales | ✅ | compositions recréées ; voir §1 |

## 4. Conformité à l'annexe normative (p. 27–30)

| Exigence | Statut | Détail |
|---|---|---|
| Corpus de **500 passages distincts** au minimum | ✅ | 500 exactement, rangs 1–500 sans doublon |
| Texte issu d'une traduction identifiée, non généré par IA | ✅ | Louis Segond 1910, texte importé (getbible.net / CrossWire) |
| Rang 1–500 éditorial, méthode documentée | ✅ | `docs/DROITS.md` §3 ; champ `rank` + `rankMethod` |
| Catégorie principale obligatoire + thèmes multiples | ✅ | 12 catégories, 1 principale + 1–3 thèmes |
| Champs minimaux en base | ✅ | `passage_id, book_id, chapter, start_verse, end_verse, translation_id, text, rank, primary_category, theme_ids, testament, keywords, word_count, difficulty, active, source, rights` |
| Import avec vérification (livre, chapitre, plage, doublons, droits) | ⚠️ E03 | Import réalisé par `tools/build_corpus.py` (rapport de validation à 0 rejet sur 500). Pas d'écran d'import administrateur dans l'app. |
| Persistance, indexation, mise à jour sans perte de scores | ✅ | Corpus versionné (`corpus.js` généré) + état utilisateur séparé (`localStorage`, `pv.state.v1`) |
| Historisation des tentatives (type, version, transcription, confiance, score, date, impact) | ✅ | `attempts[]` + `events[]` |
| Conservation des audios bruts limitée et transparente | ✅ | Aucun audio conservé (transcriptions seules), mentionné dans Paramètres |

## 5. Contrôle qualité par écran (exigence §13)

| Écran | (a) Capture | (b) Trois informations principales | (c) Action prioritaire | (d) Options masquées | (e) Parcours au clic | (f) Règles de calcul |
|---|---|---|---|---|---|---|
| **Focus** | `shots/01-focus.png` | passages maîtrisés · engagement actif · prochain pas | bouton du « prochain pas » | notifications, profil, acquis détaillés, verset complet | carte maîtrise → modale acquis → liste → fiche → historique ; engagement → synthèse → passages | `mastery.masteredCountAt`, `analytics.kpis` (voir METRIQUES) |
| **Avancer** | `shots/02-avancer.png` | recherche · engagement · deux parcours | « M'entraîner » | catégories, rappels, nouveaux engagements | recherche → filtres → fiche ; entraînement → voir la réponse | aucun calcul de maîtrise |
| **Défi** | `shots/03-defi.png` | arène/jouer · évaluer l'engagement · dernier défi | « Jouer » | difficulté, format, joueurs, salon | mode → réglages → studio → concentration → résultat → classement → rapport | barème /10 (voir METRIQUES) |
| **Progression** | `shots/04-progression.png` | maîtrise + variation · courbe · activité | « Détail » du bloc maîtrise | analyses, rapports, engagements, passages à renforcer | variation → 12/4/net → listes → fiche ; point de courbe → journée ; durée → séances | `analytics.kpis`, `masterySeries` |
| Studio | `shots/08-defi-studio.png` | joueur actif · tour · LANCER | LANCER | quitter (confirmation) | LANCER → concentration | — |
| Concentration | `shots/11-defi-concentration.png` | nom · question · zone de réponse | aucune (dictée automatique) | temps discret | fin auto → résultat | — |
| Résultat | `shots/12-defi-resultat.png` | note /10 · fidélité · verdict | « Question suivante » | détail, contestation | détail → barème/écarts | `scoring.scoreReference`, `scoreRecitation` |
| Maîtrise (modale) | `shots/10-focus-modal.png` | acquis · régressions · net | « Analyser dans Progression » | liste complète | ligne → fiche passage | événements datés |
| Assistant engagement | `shots/13-engagement-wizard.png` | quantité · sélection · dates | « Continuer » | sélection manuelle | 4 étapes → confirmation | — |

## 6. Écarts déclarés (et justification)

| Id | Écart | Justification | Impact |
|---|---|---|---|
| **E01** | Reconnaissance vocale via Web Speech API du navigateur (Chrome/Edge), et non un moteur ASR serveur spécialisé | Aucun service ASR n'était disponible dans l'environnement de livraison ; l'API fournit une transcription FR en direct, avec confiance par résultat. Le code isole le moteur derrière `PV.voice` pour un remplacement sans toucher aux écrans. | Qualité de transcription dépendante du navigateur ; réseau requis (Chrome envoie l'audio au service du navigateur). Un repli de saisie explicite est proposé. |
| **E02** | Mode « À distance » : salon à code et déroulé local, sans synchronisation temps réel | Aucun backend n'était dans le périmètre technique fourni. L'UI, les codes, l'équité des questions et le tour par tour sont implémentés. | Le multijoueur distant réel nécessite un serveur de salons (point d'extension documenté). |
| **E03** | Import du corpus par script (`tools/build_corpus.py`) et non par un écran d'administration Excel | Le corpus est un livrable figé et vérifié ; l'écran d'import administrateur n'était pas identifiable comme requis pour l'usage joueur. | Mise à jour du corpus = régénération + rapport de validation. |
| **E04** | Aucun audio brut conservé | Choix plus strict que l'exigence (conservation « limitée et transparente ») | Contestation d'une transcription possible, sans réécoute. |
| **E05** | Maîtrise « passage » pilotée par la récitation ; la référence est suivie séparément | Le spec demande de suivre les deux compétences séparément ; la récitation est la compétence principale affichée. | Affichage explicite des deux statuts sur la fiche passage. |
| **E06** | Option « Sons » présente, sans banque sonore | Éviter des effets non validés par la charte (pas de sonorités inventées). | L'interrupteur reste sans effet audible. |
| **E07** | Image 14 (Progression) non validée comme maquette | L'annexe indique que l'image 14 reste à produire et à faire approuver ; l'écran a été conçu en code conformément aux règles écrites. | Validation graphique à faire avant verrouillage (prévu par l'annexe). |

Aucune de ces divergences ne contredit une contrainte fonctionnelle écrite ; elles portent sur des moyens techniques ou des éléments explicitement laissés ouverts par le cahier des charges, et sont signalées ici pour approbation.

## 7. Livrables remis
| Livrable | Emplacement |
|---|---|
| Code et composants réutilisables | `assets/js/core` (util, store, ui, modal, router), `assets/js/engine` (mastery, scoring, analytics, voice, session) |
| Corpus de 500 passages validés + fichier d'import | `assets/js/data/corpus.js`, `tools/refs_500.json`, `tools/ls1910_raw.json`, `tools/corpus_report.txt` |
| Documentation du classement et des droits | `docs/DROITS.md` |
| Captures des quatre menus et modales | `shots/01…14` (`tools/shot.mjs` reproductible) |
| Scénarios de tests avec résultats | `docs/RECETTE.md`, `tools/test.mjs` |
| Documentation des métriques et règles de calcul | `docs/METRIQUES.md` |
| Guide de mise à jour | `docs/GUIDE.md` |


## 8. Annexe normative « Visuels 1 à 4 » (pages 31–41)

Annexe reçue après la première livraison ; elle prime sur les descriptions purement visuelles antérieures. Les quatre écrans du parcours de jeu ont été reconstruits en composants réels (aucune image aplatie) :

| Exigence de l'annexe | Mise en œuvre | Preuve |
|---|---|---|
| Studio : arche, logo, devise, commandes, trois badges, panneau central, LANCER, cartes joueurs, Bible décorative | `archSvg` + `lockup` + `hexPlate` + `.stage` octogonal + `.players` + podium | `shots/08-studio.png` |
| LANCER dominant, transition 0,5–0,8 s, question non dévoilée, double clic neutralisé | `lancer()` : 620 ms, `btn.disabled`, question révélée seulement en concentration | `play.js` |
| Récitation : logo, identité, anneau, instruction, référence encadrée, zone de réponse, onde | `.conc-*`, `.timer-ring`, `hexPlate`, `.answer`, `PV.ui.wave` | `shots/09-concentration-recitation.png` |
| Aucun classement, score, menu ni bouton micro pendant la dictée | Écran immersif sans ces éléments | captures 09/10 |
| Préparation 3 s, micro auto, 5 s pour commencer, fin adaptative | `prepTimer`, `startTimer` (5 s), silence 2,2 s, durée estimée | `play.js` |
| Référence : passage encadré, cadre doré interne, référence progressive | `.verse-plate`, `.ref-field`, `renderReference()` segment par segment | `shots/10-concentration-reference.png` |
| Résultat : note circulaire, ruban, lauriers, fidélité, métriques, réponse attendue, deux boutons | `.score-circle` SVG animé, `.ribbon`, `laurel()`, `.metrics-row`, `.expected-card` | `shots/11-resultat.png` |
| Métriques de référence = livre / chapitre / versets | Branche dédiée dans `renderResultat` | `shots/10-…` (résultat de référence) |
| Détail en trois étapes | Modale `detailsModal` : note et critères → comparaison → conseil | `play.js` |
| Continuer : joueur suivant / classement / fin | `nextStep()` + `isTourEnd` | `play.js` |
| 9:16, tailles relatives, lisibilité, défilement de la transcription | Captures 390 × 844 @2× ; `.answer-body` défile sans masquer la question | toutes captures |

**Écarts propres à cette annexe** (détaillés dans `docs/VISUELS_1_A_4.md` §6) :
- **V08** — portraits photographiques remplacés par des monogrammes dorés (aucun portrait réel fourni ; des visages inventés seraient trompeurs).
- **V09** — quatre cartes joueurs en 2 × 2 au-delà de deux joueurs, pour la lisibilité à 390 px.
- **V10** — notes entières (barème par points) ; le format décimal s'affiche si la note n'est pas entière.
- **V11** — Bible et podium en SVG stylisé, faute d'assets 3D.

## 9. Guidage et explicitation des processus

Le cahier des charges demande que l'utilisateur comprenne les parcours, pas seulement qu'il puisse les emprunter.

| Processus | Guidage | Preuve |
|---|---|---|
| Découverte de l'application | visite guidée de 5 étapes à la première ouverture, rejouable par le bouton « ? » | `shots/22-guide.png` |
| Focus | encart « Votre journée en un regard », puis 3 cartes | `shots/01-focus.png` |
| Avancer | encart « Apprendre sans pression », séance mise en avant | `shots/02-avancer.png` |
| Séance | encart 3 passes, guide détaillé, progression 1/6 | `shots/20-seance.png` |
| Défi | encart « Tout ce qui est noté se passe ici », guide studio → dictée → note | `shots/03-defi.png` |
| Progression | encart « Des chiffres qui s'expliquent » | `shots/04-progression.png` |
| Administration | encart « L'import est réservé à l'administrateur » | `shots/21-admin.png` |

Chaque guide est court (3 à 5 étapes), refermable, et ne bloque jamais l'action : « Passer » reste visible. L'état « guide vu » est mémorisé par appareil et réinitialisable avec les données.

## 10. Harmonisation visuelle et design ludique

- Document de référence : `docs/DESIGN_SYSTEM.md` (jetons, composants, mouvement, accessibilité, checklist).
- Boucle et récompenses : `docs/GAME_DESIGN.md` (niveaux réels, séries de jours, combo de session, collection, célébrations).
- Implémenté : chrome d'arène commun aux quatre fenêtres (niveau, série, aide), cartes à liseré doré, badges de série, bandeau « nouveau passage maîtrisé », collection en 12 albums, flash de transition, lumière de scène orientée vers le joueur actif.
- Contrainte respectée : aucun point d'expérience en apprentissage, aucune monnaie, aucun classement non vérifiable ; les niveaux et séries sont calculés depuis les tentatives et les séances réelles.

## 11. Addendum v2 du 30.11.2026

| Exigence | État | Mise en œuvre |
|---|---|---|
| Corpus populaire, score de popularité, sourced | ✅ | `popularity` 0–100 dérivée du rang, `extract` par positions, traduction et référence complètes |
| Quatre niveaux intrinsèques (1–4) | ✅ | `level` calculé (versets + longueur) ; 18 passages de niveau 4 |
| Soulignement exact de l'extrait, y compris multi-versets | ✅ | `PV.ui.verseWithExtract` + `.extract-mark` (fiche, question, résultat, jeux) |
| Référence complète, jamais isolée pour un extrait | ✅ | `ref` construite sur la plage complète |
| Distribution probabiliste par mode et niveau | ✅ | `session.DISTRIBUTION`, tirage pondéré reproductible, `draws` journalisés |
| Deux nouveaux jeux (mots, référence en 3 blocs) | ✅ | `screens/games.js` : 10 propositions/ordre exact ; 3 × 5, fautes cumulées |
| Parcours des douze tribus, Juda dernier | ✅ | `engine/tribes.js` + `screens/parcours.js` |
| Étoiles 0/1/3, bonus 0–3 majoré et plafonné, protection, descente amortie | ✅ | constantes nommées, modale « Pourquoi ce bonus ? » |
| Une seule action principale, trois informations maximum | ✅ | voir `PLAN_V2.md` §6 |
| Mention « pas d'ia… » et © bnk+ | ✅ | bas des écrans de jeu |
| Jetons, offres, groupes, salons temps réel, PDF | ⛔ | documentés comme nécessitant backend/paiement (`PLAN_V2.md` §3) |
| Machine à écrire / lecture auto | ⏳ | phase 2 (préférences déjà modélisées) |

## 12. Évolutions demandées par le client (30.11.2026, v2.1)

| Demande | Mise en œuvre | Effet sur la conformité |
|---|---|---|
| Adresse sans « arnaudbanaken » | projet Vercel renommé `pro-versets-plus-bnk` + domaine `pro-versets-plus-bnk.vercel.app` | le caractère `+` n'est pas autorisé dans un nom d'hôte ; « bnk » représente « bnk+ » |
| Onglet Parcours au milieu, comme onglet principal | 5 onglets : Focus · Avancer · **Parcours** · Défi · Progression ; l'onglet central est surélevé, doré et marqué `main` | déroge au « quatre onglets » initial (C01) : évolution demandée, documentée |
| Deux jeux au choix dans Défi **et** Parcours | sélecteur « Dictée vocale » / « Mots & référence » ; le second alterne mots du verset et référence en trois blocs, sans microphone | le barème, la maîtrise et les scores restent identiques ; seule la modalité change |

Les deux jeux partagent le même moteur : 5 questions, 20 points chacune au parcours, note /10 par question au défi. Les tentatives alimentent la maîtrise avec la compétence correspondante (mots → récitation, blocs → référence).

## 13. Parcours — références figées (30.11.2026)

| Exigence | État | Mise en œuvre |
|---|---|---|
| Ordre figé des douze tribus, Juda dernier | ✅ | Ruben, Siméon, Lévi, Benjamin, Gad, Aser, Nephtali, Issacar, Zabulon, Dan, Joseph, Juda |
| Sens et message par tribu | ✅ | `meaning` et `message` dans `engine/tribes.js` ; jamais « maîtrise suprême » |
| Accueil mobile : carte de tribu, étoiles, barre, chemin, trois cartes, JOUER | ✅ | `screens/parcours.js` + `parcours.css` ; chemin vertical, paysage CSS, médaillons et cadenas |
| Accueil PC panoramique | ✅ | à partir de 1024 px : carte large, chemin horizontal, cartes en colonnes, JOUER centré |
| Fiche de tribu : « Ce que représente le niveau » | ✅ | modale bleu/or, seuil, étoiles, action de jeu |
| Tribu verrouillée | ✅ | modale contextuelle avec cadenas, seuil et étoiles manquantes ; consultation seule |
| Résultat de partie : score, étoiles, bonus, solde, calcul | ✅ | écran de résultat + « Comment ce montant a-t-il été calculé ? » |
| Nouvelle tribu débloquée | ✅ | écran dédié : emblème, nom, niveau, bonus de protection, deux actions |
| Descente de niveau | ✅ | écran dédié : ancien → nouveau, solde, pénalité, chemin de retour, explication |
| Comment gagner des étoiles ? | ✅ | trois cartes Jouer / Être régulier / Progresser + solde |
| Mes récompenses | ✅ | grille 4 × 3, états acquis / actuel / verrouillé, conservés après descente |
| Mon évolution | ✅ | courbe du journal, KPI, état vide explicite |
| Comprendre mon parcours | ✅ | aide en trois étapes, Suivant/Précédent/Fermer |
| Journal des mouvements d'étoiles | ✅ | `tribesState().history` horodaté, avec montée/descente et session |
| Aucune fenêtre générique | ✅ | toutes les modales passent par `PV.modal` et la charte |

**Limites assumées** : les illustrations 3D des captures (emblèmes peints, paysage) sont remplacées par des **emblèmes vectoriels** et un paysage CSS ; la barre inférieure reste à **cinq onglets** (demande explicite du client) et non quatre ; le barème des seuils reste la proposition documentée, à arrêter définitivement.
