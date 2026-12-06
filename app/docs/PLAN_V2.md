# Plan d'implémentation — addendum v2 (30.11.2026)

> Lecture intégrale du PDF (22 pages) : addendum fonctionnel (corpus, niveaux, distribution, tribus, étoiles, invitations, défis) + cahier « Champion en verset » (deux nouveaux jeux, machine à écrire, rapports Premium, groupes, offres).
> Principe conservé : **Focus** — trois informations maximum, une action dominante, détail à la demande. Aucun écran ajouté ne doit créer un quatrième bloc.

## 1. Ce qui est déjà là (et qui sert de socle)

| Exigence v2 | Existant réutilisé |
|---|---|
| Corpus 500 passages populaires, texte intégral, traduction, références | `corpus.js` (500 passages LSG 1910, rangs 1–500) |
| Difficulté et longueur | `difficulty` 1–3, `wordCount` |
| Questions notées, barème, maîtrise espacée | `engine/scoring`, `engine/mastery`, `engine/session` |
| Séance, engagements, progression, collections | `screens/seance`, `engagement`, `progression`, `collection` |
| Studio, dictée, résultat, classement | `screens/play` + `arena.css` |
| Profils, réglages, import admin | `store`, `screens/transverse`, `screens/admin` |

## 2. Ce qui est implémenté dans cette passe (état : fait, 30.11.2026)

### 2.1 Corpus enrichi (addendum §1–3)
- `popularity` : score 0–100 dérivé du rang éditorial (documenté, non mesuré).
- `level` : **1 à 4** selon le nombre de versets et la longueur.
- `extract` : `{start, end}` en positions de caractères dans le texte intégral, avec sélection de la clause la plus « clé » (mots-clés), sans jamais inventer de texte.
- Affichage : le texte intégral est montré ; **l'extrait est souligné** (`.extract-mark`), y compris quand il traverse deux versets.
- La référence complète est toujours affichée (ex. `Jean 3:16-17`), jamais une référence isolée pour un extrait multi-versets.

### 2.2 Distribution probabiliste (addendum §4)
- Tirage pondéré par mode et niveau, **reproductible** (graine), journalisé (`session.draws`).
- Table appliquée (propositions du document, y compris les valeurs à valider) :
  - Solo Facile 70/30/0/0 · Solo Moyen 30/40/30/0 · Solo Maîtrise 10/25/45/20 · Solo Pro 10/10/20/60
  - Groupe Facile 100 N1 · Moyen 100 N2 · Maîtrise 100 N3 · Pro 100 N4
- Évite les répétitions rapprochées (mémoire des 12 derniers passages).

### 2.3 Deux nouveaux jeux (cahier Champion en verset §3–4)
- **Les mots du verset** : 10 boutons, 3/4/5 bonnes réponses selon la difficulté, ordre exact du texte, intrus issus d'autres passages, zone de réponse ordonnée, annulation du dernier choix, vérification, révélation.
- **Retrouver la référence** : trois blocs de cinq (livre, chapitre, verset), une seule bonne par bloc, fautes cumulées sans remise à zéro, arrêt au seuil (3 fautes, proposition à valider), numéros bibliquement plausibles.
- Les deux jeux alimentent les tentatives réelles (`type: recitation` pour les mots, `reference` pour les blocs) et donc la maîtrise.

### 2.4 Parcours des douze tribus (addendum §5–7)
- 12 paliers nommés Ruben → Juda, Juda dernier.
- 5 questions par manche, 20 points chacune (score brut /100).
- Étoiles de résultat 0/1/3 selon les seuils du palier ; bonus d'entraînement 0–3 (3 séances sur 7 jours, amélioration observée, révision ciblée terminée), majoré ×1,5 à ×2,2, plafonné à 6.
- Seuils d'entrée, bonus de protection à la première montée, rétrogradation sous seuil −10 avec pénalité de 8, anti-boucle (une seule rétrogradation par partie).
- **Toutes ces valeurs sont des propositions** : elles vivent dans `engine/tribes.js` (constantes nommées) et sont signalées comme à valider.
- Écran `#/parcours` : tribu courante, solde d'étoiles, seuil suivant, liste des 12 tribus, bouton unique « Jouer mon palier ».
- Modale « Pourquoi ce bonus ? » détaillant les critères atteints et non atteints.

### 2.5 Ergonomie et mentions (addendum §13–14, 25)
- Mention discrète en bas de Défi : « pas d'ia, nourrissez votre intelligence et que Dieu vous bénisse » + « © bnk+ ».
- Animation de score (0–100) et constellation d'étoiles ; promotion solennelle, descente douce et motivante.
- Effets désactivables, respect de « réduire les animations ».

### 2.6 Lecture et animation (cahier §5)
- Préférences globales `typewriter` (activé par défaut) et `autoRead` (désactivé), vitesse de lecture.
- Composant partagé de révélation du texte (machine à écrire, toucher pour terminer instantanément), utilisé par les jeux et les écrans de passage.

## 3. Ce qui nécessite une décision ou un serveur (non implémenté ici)

| Bloc v2 | Pourquoi | Proposition |
|---|---|---|
| Jetons d'accès, invitations, offres payantes (§8–9, 13) | Paiement, fiscalité, droit de rétractation, génération de jetons signés | Backend + prestataire de paiement ; jetons signés HMAC, usage unique, expiration ; prix et devise à confirmer (2 000/5 000 sans devise) |
| Salons de défi en temps réel (§10–11, 18–19) | Synchronisation, présence, capacité N, reconnexion | WebSocket/Supabase Realtime ; vérification côté serveur des places et du chrono |
| Comptes multi-profils et récupération (§9, 21) | Authentification, hachage, récupération | Backend d'identité ; sinon profils locaux séparés (une clé `localStorage` par profil) |
| Supervision de groupe (§9, 17) | Rôles, mineurs, consentements | Modèle `Groupe/Membre/PermissionPartage` + politiques d'accès |
| Rapports PDF 9:16 commentés (§8, 12) | Rendu paginé fiable | Génération serveur (Chromium headless) ou impression navigateur ; l'aperçu est déjà imprimable |
| Analyse « intelligente » (§10) | Recommandations explicables | Règles déterministes à partir des événements (pas de modèle opaque) |

## 4. Arbitrages à confirmer (le document les liste lui-même)

1. Distribution Solo Maîtrise (proposé 10/25/45/20) et les 10 % manquants du Solo Pro (proposé 10/10/20/60).
2. Interprétation des seuils « 80/100 » et des majorations 1,5/1,7/2/2,2.
3. Seuils d'étoiles et amortisseurs (protection +10/+15/+20/+25, rétrogradation à seuil −10, pénalité 8).
4. Devise des offres 2 000 / 5 000.
5. Noms et ordre des douze tribus (Juda dernier est imposé).
6. Seuil de fautes du jeu de référence (proposé 3, réutilisant le moteur existant).

## 5. Ordre de réalisation (aligné sur le document)

- **Fait maintenant** : corpus enrichi, soulignement, distribution pondérée, deux jeux, tribus et étoiles, mentions, préférences de lecture.
- **Phase 2** : événements statistiques complets (travail/appris/maîtrisé/consolidé/à revoir), solidité de maîtrise, objectifs 40/10, séances paramétrables.
- **Phase 3** : tableau Premium, rapports commentés, PDF 9:16 modulaire.
- **Phase 4** : groupes, fiches enfants, droits, plans d'action.
- **Phase 5** : offres, aperçus, paiement, conversion.

## 6. Garanties Focus sur les nouveaux écrans

| Nouvel écran | Trois informations | Action dominante |
|---|---|---|
| Les mots du verset | consigne · grille de 10 mots · zone de réponse | « Vérifier » |
| Retrouver la référence | passage · référence en construction · bloc de 5 | sélection (une par bloc) |
| Parcours des tribus | tribu courante · solde d'étoiles · seuil suivant | « Jouer mon palier » |
| Bonus | critère 1 · critère 2 · critère 3 | « Compris » |

Aucun écran n'ajoute de navigation : les jeux se lancent depuis Défi, le parcours depuis Défi/Progression, le bonus est une modale.


## 7. État réel au 30.11.2026

| Bloc | État | Détail |
|---|---|---|
| Corpus enrichi (popularité, niveau 1–4, extrait) | ✅ | 500 passages · niveaux 1:219, 2:246, 3:17, 4:18 · extraits valides |
| Soulignement de l'extrait | ✅ | fiche passage, question de référence, résultat |
| Distribution probabiliste | ✅ | tables §4, tirage pondéré reproductible, journal `draws` |
| Les mots du verset | ✅ | 10 propositions, 3/4/5 mots, ordre exact, annulation, révélation |
| Retrouver la référence | ✅ | 3 blocs de 5, fautes cumulées, seuil 3, arrêt et révélation |
| Parcours des tribus | ✅ | 12 paliers, étoiles 0/1/3, bonus 0–6, protection, descente amortie, historique |
| Mentions | ✅ | « pas d'ia, nourrissez votre intelligence et que Dieu vous bénisse » + © bnk+ sur les écrans de jeu |
| Machine à écrire / lecture auto | ⏳ | préférences prévues, composant à brancher (phase 2) |
| Rapports PDF, groupes, offres, paiement | ⛔ | nécessitent backend, décisions commerciales et juridiques |

**Décision de corpus à valider** : 18 passages de deux versets ont été étendus à quatre versets consécutifs pour alimenter le niveau 4 (addendum §2). Aucune référence n'a été inventée ; les versets ajoutés existent et suivent immédiatement le passage d'origine.
