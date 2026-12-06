# AUDIT V05 — RAPPORT CORRECTIF

> Passe corrective du 01/12/2026, après vérification de chaque affirmation dans le code.
> Environnement : local + tests automatisés. Aucune publication avant la fin de ce rapport.

## 1. Anomalies initiales constatées

| # | Anomalie | Gravité | Vérification |
|---|---|---|---|
| A1 | Une preuve de mémoire pouvait être créée sur un simple score ≥ 9/10, y compris en jeu de mots, en blocs ou en mode sans dictée | **Critique** | `recordEvidence` ne filtrait ni le mode ni la modalité |
| A2 | Les anciennes tentatives (corpus 500) étaient résolues vers les nouveaux passages et pouvaient compter comme maîtrise du **nouvel extrait** | **Critique** | `attemptsFor` résolvait les anciens ids sans quarantaine |
| A3 | Aucune version d'extrait sur les preuves : un changement d'extrait n'invalidaient pas les preuves | **Critique** | `addEvidence` ne stockait ni version ni bornes |
| A4 | Aucune migration traçable ni sauvegarde pré-migration | Haute | pas de `migrations`, pas de snapshot |
| A5 | Aucun garde-fou N4 : répétitions possibles, Joseph/Juda silencieusement incomplets | Haute | `pickQuestions` sans mémoire inter-parties |
| A6 | Feuille de route réduite à un compteur | Moyenne | Avancer n'affichait ni révisions ni découvertes |
| A7 | Importateur admin au format 500, remplacement destructif | Haute | `parseCsv` exigeait `text`, `applyCorpus` remplaçait tout |
| A8 | Chrono global sans gestion des interruptions | Moyenne | pas de pause à la mise en arrière-plan |
| A9 | Rapport initial contradictoire (chrono/onboarding « manquants » puis « complétés ») | Moyenne | états mélangés entre rapport et compléments |

## 2. Modifications réellement réalisées

### 2.1 Preuves de mémoire (A1, A3)

- `recordEvidence` exige désormais **toutes** ces conditions : jeu vocal (`gameMode !== 'text'`), question sans format « mots/blocs », réponse non aidée, non incertaine, score ≥ 9, **saisie de secours non utilisée**.
- `addEvidence` **refuse** une preuve non autonome (`non_autonome`) ou non vocale (`modalite_non_vocale`).
- Chaque preuve porte : `corpusVersion`, `excerptKey` (id + bornes), `modality`, `autonomous`, `score`, `mode`, `track`.
- `sealFor` ne retient que les preuves **de la même version et du même extrait**, autonomes et vocales pour la récitation ; une preuve par passage/jour ; trois jours distincts et **≥ 10 jours** pour « Ancré ».
- Compétences Texte et Référence séparées (`kind`).

### 2.2 Migration et conservation (A2, A4)

- Au premier chargement V05 : snapshot `pv.backup.v1` (tentatives, preuves, voies, préférences, profil) puis marquage `legacy: true` + `corpusVersion: 'legacy-500'` sur toutes les tentatives antérieures.
- `attemptsFor` **exclut** les tentatives legacy par défaut ; `{ includeLegacy: true }` les rend consultables (historique préservé).
- Les événements de maîtrise ignorent les tentatives legacy.
- `migrations.v05` conserve la date, le nombre de tentatives, le nombre de legacy et la clé de sauvegarde.
- Restauration : `restoreBackup()` (testée) + bouton admin « Restaurer la sauvegarde pré-migration ».

### 2.3 N4 (A5)

- `build` calcule `n4Eligible` et `n4Limited` (seuil : moins de 5 questions N4 publiées).
- Avertissement visible dans le studio et dans la fenêtre de lancement des paliers Joseph/Juda.
- Mémoire des 40 derniers passages joués : les nouvelles parties évitent les répétitions immédiates.
- Diagnostic éditorial complet des **128 N4 suspendus** : `livrables/N4_diagnostic.csv`.
  - 128/128 ont un extrait **égal au texte source** (aucune coupe artificielle).
  - 0 extrait court (≤ 12 mots) donc **aucun niveau surestimé** détecté.
  - Proposition unique : conserver entier et suspendu tant que la citation longue n'est pas documentée.

### 2.4 Feuille de route (A6)

- Carte « Ma feuille de route » dans Avancer : objectif (ancrés / objectif), « à réviser », « à découvrir », un seul bouton « Continuer ». Trois informations maximum.

### 2.5 Import administrateur (A7)

- Nouveau format V05 : `id;book;chapter;start;end;source;excerpt;level;dictee;reference;mots;category;themes`.
- Validations : identifiant, livre, bornes, **extrait contigu à la source**, niveau 1–4, au moins un mode publié, doublon d'identifiant.
- **Fusion par identifiant** : aucune suppression ; sauvegarde du corpus actif avant écriture ; compte rendu ajouts/fusions.
- Ancien format toujours accepté.
- Testé sur échantillon (1 ligne valide, 1 extrait non contigu rejeté).

### 2.6 Chrono et interruptions (A8)

- Pause automatique quand l'application passe en arrière-plan ; la durée est restituée au retour. Aucune pénalité pour un incident technique.
- Expiration → classement sur les réponses validées, sans expiration par question.

## 3. Fonctionnalités conservées sans modification

Interfaces et charte, parcours de navigation, quiz (mots, blocs), séance guidée, engagements, collections, profil, statistiques, réglages, aides, mode démonstration, structure des 700 passages, seuils des douze tribus, deux voies, statut provisoire du barème. Aucun écran validé n'a été reconstruit.

## 4. Tests exécutés

| Suite | Résultat | Preuve |
|---|---|---|
| Tests logiques | **104 réussis, 0 échec** | `node tools/test.mjs` |
| Données 700 : ids, contiguïté, soulignement, statuts, options | OK | tests corpus |
| Voies indépendantes, seuils 12→342, franchissement | OK | tests tribus |
| Preuves : refus non autonome / non vocal, version d'extrait, 1/jour, Ancré ≥10 jours | OK | tests correctif |
| Migration : trace, sauvegarde, restauration | OK | tests correctif |
| N4 : `n4Limited`, `n4Eligible = 3`, anti-répétition | OK | tests correctif |
| Import V05 : contiguïté, modes, extraction | OK | sonde navigateur |
| Feuille de route | OK | `shots/42-feuille-de-route.png` |
| Administration + restauration | OK | `shots/43-admin-v05.png` |
| Avertissement N4 | OK | `shots/44-n4-limite.png` |
| Chrono : compte à rebours, pause au changement d'onglet | OK | sonde (2:20 → 2:18) |
| **Microphone réel, appareil physique, lecteur d'écran, réseau lent** | **NON TESTÉS** | à faire sur appareil |
| **Invitations/salons et supervision de groupe** | **NON TESTÉS** (backend absent) | non implémenté |

## 5. Données migrées et restauration

- Migration au premier démarrage : snapshot pré-migration, marquage legacy, conversion de la progression unique vers la voie Dictée, création de la voie Mots-Référence à zéro.
- Les résultats, sessions, étoiles et préférences restent visibles ; **aucune tentative legacy n'alimente la maîtrise ni les sceaux**.
- Restauration testée : `restoreBackup()` réinjecte le snapshot, retour `ok: true`.
- Limite : le snapshot est local à l'appareil (`localStorage`). Une sauvegarde serveur reste à prévoir.

## 6. État du corpus par mode et par niveau

| Mode | Publiés | Suspendus | N1 | N2 | N3 | N4 |
|---|---|---|---|---|---|---|
| Dictée | 562 | 138 | 169 | 291 | 99 | **3** |
| Référence | 508 | 192 | 153 | 262 | 90 | **3** |
| Mots | 561 | 139 | 168 | 291 | 99 | **3** |

Déficit N4 : 128 passages suspendus, tous en texte intégral, aucun découpage artificiel. Joseph et Juda sont signalés comme non finalisés dans l'interface.

## 7. Fonctionnalités encore incomplètes

| Élément | État | Impact utilisateur |
|---|---|---|
| Invitations, salons, participants à distance | Non implémenté (backend absent) | Défi local uniquement ; aucune invitation réelle |
| Supervision de groupe / rapports Premium | Non implémenté | pas de suivi multi-enfants |
| Enrichissement N4 | Nécessite travail éditorial | Joseph/Juda limités à 3 questions longues |
| Import 700 complet depuis le classeur | Parseur V05 prêt, fichier global non testé de bout en bout | import par CSV, pas de lecture .xlsx directe |
| Durées du chrono | Essai, non validées | valeurs provisoires |
| Barème score → étoiles | Provisoire | progression lisible mais non officielle |

## 8. Décisions à valider

### 8.1 Barème score → étoiles proposé

Seuils proposés : **0–29 : 0 étoile · 30–49 : 1 · 50–74 : 2 · 75–100 : 3**.

Simulation vers 342 étoiles (5 questions, 100 points) :

| Étoiles moyennes / partie | Parties nécessaires | À 2 parties/jour | À 3 parties/jour |
|---|---|---|---|
| 1,5 | 228 | 114 jours | 76 jours |
| 2,0 | 171 | 86 jours | 57 jours |
| 2,5 | 137 | 69 jours | 46 jours |
| 3,0 | 114 | 57 jours | 38 jours |

Aucun bonus activé. Variante possible : 0–24 / 25–49 / 50–74 / 75–100 (plus douce au début). À valider avant activation.

### 8.2 Autres décisions

- Durées définitives du chrono (2:20 → 4:10 proposé).
- Bonus de franchissement, pertes, protections, rétrogradation.
- Cadence J30/J60/J120 et seuil « À consolider ».
- Deux preuves de référence sur deux jours.

## 9. Verdict

**Partiellement conforme.**

Motifs :
- Conformes et testés : corpus V05, extraits, correction, statuts par mode, deux voies, seuils, preuves strictes, migration/restauration, chrono avec pause, feuille de route, import V05 fusionnel, avertissement N4.
- Non conformes ou incomplets : offre N4 insuffisante (3 questions), invitations/salons et supervision dépendant d'un backend, durées et barème non validés, absence de test sur appareil physique et microphone réel.

Aucune règle non validée n'a été activée. Aucune donnée existante n'a été supprimée.

## 10. Écrans de question (références du 02/12/2026)

Refonte de l'écran de question partagé **Parcours / Défi** (mode Mots & référence) :
en-tête (retour, marque, sous-titre du hub, pause), progression « Question n/5 » et points,
anneau de temps (global si chrono actif, sinon « ≈ 30 s » indicatif), panneau-livre avec
référence ou passage sur fond ivoire, réponse en cases, grille de 10 mots sur 5 colonnes
ou 3+2 pour les livres, indice (testament, nombre de chapitres, localisation), paysage
montagneux en pied d'écran. Pause explicite sans pénalité, reprise au retour.

- Le sous-titre suit le contexte : **Parcours**, **Défi**, ou **Avancer · Entraînement**.
- Les fenêtres connexes réutilisent la même palette et les mêmes boutons ; l'écran de
  concentration vocale et l'entraînement guidé conservent leur structure actuelle
  (alignement cosmétique restant, sans impact fonctionnel).
- Captures : `shots/45-question-mots.png`, `shots/46-question-blocs.png`.

## 11. Accueil Mon Parcours (spécification du 02/12/2026)

Refonte conforme à l'image de référence : en-tête (retour, logo, notifications avec pastille, profil),
titre « Mon Parcours » encadré de lauriers, carte « Tribu actuelle » (emblème, nom, rang /12,
étoiles, jauge sur l'intervalle de la tribu, manque pour la suivante), route verticale illustrée
(château, collines, chemin) avec coches vertes, tribu active dorée, cadenas, recentrage,
trois cartes (prochaine étape, activité de la tribu, récompenses), bouton JOUER et navigation
interne Parcours / Ma progression / Récompenses / Classement.

- Modales : fiche de tribu (sens, objectifs, seuil, conditions), tribu verrouillée, « Comment
  débloquer cette tribu ? », activité par indicateur, récompenses (description, condition, statut, date),
  notifications.
- Animations : apparition de la carte, jauge et compteur animés, halo de l'emblème actif ; pas de
  scintillement permanent. Pause et reprise sans pénalité.
- Deux voies conservées (Dictée / Mots & référence) par un sélecteur discret dans la carte.
- Compteur, seuils et statuts proviennent de la configuration officielle ; les valeurs 185/220 de
  l'image ne sont pas codées.
- Capture : `shots/47-parcours-home.png`.

## 12. Découpes de la référence comme placeholders (02/12/2026)

- Emblème peint de la tribu active (Lévi) et illustration du château extraits de la capture de référence,
  utilisés comme placeholders dans ssets/img/parcours/.
- Les autres emblèmes restent vectoriels (7 tribus sans découpe propre) ; la route et les cartes sont
  dynamiques, la découpe ne fige que l'illustration.
- Géométrie alignée sur l'image : JOUER dans la colonne de droite, route plus haute, navigation interne
  visible au-dessus du menu principal, hero compact.
- Limite : rendu peint non reproductible pour les 11 autres tribus, paysage partiel, polices système.
