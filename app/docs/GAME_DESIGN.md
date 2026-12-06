# Game design — PRO VERSETS+

> Principe directeur : **la sophistication est dans le moteur, la simplicité à l'écran.** Le jeu ne récompense pas la présence, il récompense la mémoire vérifiée. Aucune monnaie, aucune caisse, aucun classement mondial inventé : la seule richesse est la maîtrise réelle, datée et prouvable.

## 1. La boucle

```
Découvrir → Réciter → S'engager → Se tester → Suivre → (retour à Découvrir)
   Avancer            Avancer       Défi        Progression
```

| Étape | Écran | Durée | Ce que le joueur ressent |
|---|---|---|---|
| Découvrir | Séance, passe 1 | 30 s | « Je comprends le texte » |
| Réciter | Séance, passes 2–3 | 60 s | « Je le retrouve sans regarder » |
| S'engager | Assistant 4 étapes | 40 s | « J'ai un cap » |
| Se tester | Studio → note | 60 s | « Je suis évalué, c'est juste » |
| Suivre | Progression | 30 s | « Je vois mes progrès réels » |

**Rythme quotidien cible : 6 à 10 minutes.** Une séance (3 passages × 3 passes) + une série de 5 questions.

## 2. La progression du joueur

| Axe | Nature | Source | Affichage |
|---|---|---|---|
| **Niveau** | 10 passages maîtrisés par palier | `mastery.masteredCountAt` | chip doré + barre de niveau |
| **Série de jours** | jours consécutifs avec activité | tentatives + séances | chip flamme |
| **Combo de session** | réponses ≥ 9/10 consécutives | état de session | badge « Série ×N » |
| **Collection** | 12 albums thématiques | passages maîtrisés par catégorie | grille d'albums, sceau de couronne |
| **Engagement** | objectif + échéance | passages/date | anneau de progression |

Tous ces chiffres sont **réels** : calculés depuis les tentatives et les séances, jamais simulés. Un mode démonstration existe, mais il est étiqueté comme tel et effaçable.

## 3. Les récompenses

| Récompense | Déclencheur | Forme | Durée |
|---|---|---|---|
| Note et ruban | fin de question | note animée + libellé | 1,2 s |
| Célébration dorée | note ≥ 9 | halo bref | 1,9 s |
| **Passage maîtrisé** | 3ᵉ réussite espacée | bandeau « rejoint votre collection » + couronne | 2 s |
| **Combo** | 2ᵉ réussite consécutive | badge flamme dans le studio | persistant |
| **Album complet** | tous les passages d'une catégorie | sceau de couronne sur l'album | persistant |
| Série de jours | activité quotidienne | chip flamme | persistant |

**Interdits de design** : points d'expérience en apprentissage, bonus aléatoires, monnaie premium, classements non vérifiables, notifications culpabilisantes (« vous avez perdu votre série »).

## 4. Les trois modes, trois tensions

| Mode | Tension | Feedback | Échec |
|---|---|---|---|
| **Séance** (sans note) | mémoire en construction | révélation, progression de passes | aucun : on recommence |
| **Défi** (noté) | justesse sous contrainte | note /10, fidélité, détail | note basse + conseil de révision |
| **Engagement** (cap) | régularité | anneau, jours restants | rappel doux, jamais de sanction |

Le joueur peut toujours **baisser la tension** : passer, réécouter, réviser sans note. C'est ce qui rend le défi supportable.

## 5. Écrans et intentions

| Écran | Intention | Élément héroïque | Sortie |
|---|---|---|---|
| Focus | « où j'en suis » | carte maîtrise | action recommandée |
| Avancer | « apprendre » | séance du jour | studio ou recherche |
| Studio | « c'est mon tour » | nom + LANCER | concentration |
| Concentration | « je parle » | question + transcription | résultat |
| Résultat | « voilà ma note » | note circulaire | suivant / classement |
| Classement | « où je finis » | rang 1 couronné | tour suivant / finale |
| Progression | « est-ce que je retiens » | courbe + variation | analyse, collection |
| Collection | « ce que je possède » | albums | fiche passage, révision |

## 6. Propositions « grand jeu » (priorisées)

### P1 — À implémenter maintenant
1. **Scène réactive** : la lumière de l'arche suit le joueur actif (dégradé orienté), l'onde vocale réagit au volume perçu.
2. **Transition de question** : flash doré de 620 ms entre studio et concentration, avec le nom du joueur.
3. **Tableau de chasse** : la collection (albums + sceaux) comme gratification long terme.
4. **Combo visible** : badge flamme dès la 2ᵉ bonne réponse, remis à zéro à la première note basse.

### P2 — Ensuite
5. **Duels asynchrones** : un ami rejoue la même série de 5 questions, comparaison à la fin (nécessite un backend).
6. **Saisons éditoriales** : 30 passages « saison Psaumes », objectif collectif, sans classement individuel public.
7. **Mode express** : 5 questions en 90 secondes, sans dictée, pour les trajets.

### P3 — À étudier
8. **Révision audio mains libres** : dictée de la référence pendant la marche (écran verrouillé).
9. **Coopération** : un binôme se répartit les passages d'un même engagement.
10. **Mode enfant** : passages courts, récompenses visuelles, pas de note chiffrée.

## 7. Économie de l'attention

- Une seule action dominante par écran : le joueur ne choisit jamais entre deux boutons de même poids.
- Aucune boucle infinie : une séance a un début et une fin, une série a 5 questions.
- Les rappels sont informatifs, pas pressants : « 3 passages à confirmer », jamais « vous allez tout perdre ».
- Le mode démonstration est un outil de découverte, pas un contenu de jeu.

## 8. Ton et écriture

- Phrases courtes, verbes à l'impératif, pas d'exclamation en dehors des récompenses.
- On dit « évaluation », pas « test de niveau » ; « à confirmer », pas « oublié ».
- Les erreurs sont factuelles : « livre incorrect », « chapitre manquant », jamais « mauvaise réponse » seul.

## 9. Mesure du plaisir (sans faux chiffres)

| Signal | Où le lire | Interprétation |
|---|---|---|
| Retour à J+1 | séries de jours | la boucle tient |
| Taux de séances terminées | activités / séances | la séance n'est pas trop longue |
| Réussites après révision | progression | l'entraînement sert |
| Régressions | progression | le défi n'est ni trop dur ni trop facile |
| Abandons en concentration | sessions non terminées | friction micro ou question trop longue |

Aucun de ces signaux n'est affiché comme un score de jeu : ils servent à régler le produit.
