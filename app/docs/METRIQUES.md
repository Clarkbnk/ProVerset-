# Métriques, définitions et règles de calcul

> Exigence : « Chaque métrique a une définition, une source de données et un parcours de vérification » et « toutes les valeurs agrégées correspondent à leurs éléments détaillés ».
> Toute valeur affichée est cliquable et mène à ses composants (regroupé → ventilation → liste → fiche → historique).

## 1. Données sources

| Table | Contenu | Rôle |
|---|---|---|
| `attempts[]` | une évaluation notée : `passageId, type (recitation/reference), level, score /10, fidelity, transcript, confidence, source, at` | seule source des scores et de la maîtrise |
| `events[]` | transitions de statut datées : `mastery_gain`, `mastery_loss` | source de la courbe et des variations |
| `activities[]` | temps actif : `at, ms, kind (apprentissage/entrainement/defi/evaluation)` | source des heures |
| `sessions[]` | séances de défi : joueurs, questions, durée | rapports, moyenne par séance |
| `engagements[]` | objectif, passages, dates, statut | progression d'engagement |
| `flags.revoir` | marquages manuels « à revoir » | entraînement, sans effet sur la maîtrise |

L'état complet est persisté sous la clé `localStorage["pv.state.v1"]`, schéma versionné (`schema: 1`), exportable en JSON depuis Paramètres.

## 2. Définitions

### 2.1 Réussite
Une tentative de type `recitation` ou `reference` dont la note est **≥ 9/10** et qui n'est pas marquée `uncertain` (confiance de reconnaissance < 0,5). Une transcription incertaine ne peut ni acquérir ni retirer une maîtrise.

### 2.2 Passage maîtrisé (`mastery.masteredCountAt`)
Un passage est maîtrisé lorsque, pour la **récitation** :
- il existe **au moins 3 réussites** ;
- réparties sur **au moins 2 jours calendaires distincts** ;
- avec un écart **≥ 7 jours** entre la 1ʳᵉ et la 3ᵉ réussite (la « vérification après sept jours ») ;
- et **aucune tentative ultérieure < 7/10**.

Le compteur « passages maîtrisés » (`analytics.kpis().masteredNow`) inclut les passages **à confirmer** (non retestés depuis 30 jours). La modale « Mes acquis » ventile explicitement ce total : `maîtrisé + à confirmer`, et rappelle le nombre de passages `à renforcer`.

### 2.3 Statuts
| Statut | Règle | Affichage |
|---|---|---|
| `nouveau` | aucune tentative | « Non travaillé » |
| `en_cours` | tentatives sans les 3 réussites espacées | « En cours » |
| `maitrise` | conditions 2.2 réunies et testé ≤ 30 j | « Maîtrisé » (vert) |
| `a_confirmer` | maîtrisé mais aucun test depuis > 30 j | « À confirmer » (or) |
| `a_renforcer` | maîtrisé puis réévaluation < 7/10 | « À renforcer » (orange) |

Un passage non retesté **n'est jamais** converti en « oublié » : il passe en « à confirmer ». Une baisse de maîtrise provient toujours d'une tentative notée réelle (ou de la règle des 30 jours explicitement documentée ici).

### 2.4 Variation nette
```
variation nette = nouveaux acquis − régressions
```
- **acquis** : nombre d'événements `mastery_gain` sur la période ;
- **régressions** : nombre d'événements `mastery_loss` sur la période ;
- la valeur peut être négative ; la modale affiche le calcul et la liste des passages concernés.

Un événement n'est créé qu'au moment où le statut change réellement, et il est horodaté (il n'est pas recalculé à l'affichage).

### 2.5 Temps actif
```
temps actif = Σ activities.ms sur la période
```
- enregistré au démarrage d'un parcours (entraînement, séance de défi/évaluation) puis arrêté à la sortie ;
- seuil minimal de 5 s par mesure (élimine les ouvertures involontaires) ;
- une séance n'est comptée **qu'une fois**, dans son mode (`defi` ou `evaluation`) : pas de double comptage ;
- les pauses et onglets inactifs ne sont pas mesurés.

### 2.6 Efficacité
```
efficacité = acquis ÷ (temps actif en heures)
```
Affichée uniquement si le temps actif > 0 ; la période précédente équivalente sert de comparaison.

### 2.7 Fidélité
Moyenne des `fidelity` des tentatives de **récitation** de la période :
```
fidelity = 80 % × couverture + 20 % × précision
couverture = mots exacts ÷ mots attendus
précision  = mots exacts ÷ mots prononcés
```
La fidélité est un indice de correspondance textuelle, **pas** un score moyen : le cahier des charges rappelle qu'un score moyen ne suffit pas à mesurer la mémoire.

### 2.8 Barème de référence (/10)
| Élément | Points |
|---|---|
| Livre | 4 |
| Chapitre | 3 |
| Verset initial | 2 |
| Verset final | 1 |

Règles d'équité : **Facile** = crédit partiel (livre proche, chapitre/verset partiels) ; **Moyen** = mauvais livre ⇒ 0 ; **Pro** = mauvais livre ou mauvais chapitre ⇒ 0. Pour un verset unique, le dernier point récompense l'identification exacte du verset.

### 2.9 Barème de récitation (/10)
```
valeur = couverture × w_c + précision × w_p − pénalités
```
| Niveau | w_c | w_p | pénalité substitution | pénalité omission |
|---|---|---|---|---|
| Facile | 0,60 | 0,40 | 0,01 | 0,01 |
| Moyen | 0,75 | 0,25 | 0,04 | 0,02 |
| Pro | 0,85 | 0,15 | 0,08 | 0,04 |

Puis `note = arrondi(10 × valeur)`, bornée 0–10. Une réponse vide vaut 0 ; une réponse non vide vaut au moins 1. Le débit (fluidité) module la valeur entre 0,96 et 1,00. Si la confiance de reconnaissance est < 0,5, les pénalités ne sont pas appliquées et le résultat est marqué « transcription incertaine ».

## 3. Périodes

| Filtre | Fenêtre | Comparaison |
|---|---|---|
| Jour | aujourd'hui 00:00 → maintenant | veille de durée équivalente |
| Semaine | 7 jours glissants | 7 jours précédents |
| Mois | 30 jours glissants | 30 jours précédents |
| Période | dates choisies (modale calendrier) | fenêtre de même longueur immédiatement antérieure |

- Les filtres s'appliquent **simultanément** aux KPI, à la courbe, aux listes et aux comparaisons (un seul `rangeFor()`).
- Le fuseau affiché est celui du navigateur (`Intl.DateTimeFormat().resolvedOptions().timeZone`), indiqué sous le sélecteur.
- Une courbe de stock conserve sa dernière valeur sur les jours sans séance ; les mesures d'activité restent à zéro (aucune interpolation, aucune valeur inventée).
- Données insuffisantes : l'interface l'écrit explicitement au lieu de conclure.

## 4. Parcours de vérification (au clic)

| Valeur affichée | Clic | Niveau suivant | Détail final |
|---|---|---|---|
| « 32 passages maîtrisés » | modale « Mes acquis » | ventilation acquis/régressions, net, liste | fiche passage → historique des tentatives |
| « +17 nets » | même modale | liste des nouveaux acquis et des régressions | fiche passage |
| Point de courbe | modale « Stock au … » | effectif, gains/pertes du jour | liste des passages |
| « 5 h 02 » | modale « Temps actif » | ventilation par mode + liste des séances | rapport de séance |
| Score /10 | « Voir le détail » | barème point par point ou diff mot à mot | contestation de transcription |
| Engagement | synthèse | passages, échéance, restants | rapport d'engagement |

## 5. Contrôles de cohérence

- `masteredNow` (bloc 1) = valeur du dernier point de la courbe = `maîtrisés + à confirmer` (ventilation affichée).
- `net` (bloc 1) = `acquis − régressions` du même filtre ; la somme des événements listés égale la valeur affichée.
- `temps actif` = somme des ventilations par mode ; la somme des durées des séances listées est ≤ au temps actif (les entraînements ne sont pas des séances).
- `activité` et `nb de séances` proviennent de tables différentes mais du même filtre temporel.

## 6. Limites connues

- La confiance de reconnaissance dépend du navigateur ; elle n'est pas normalisée entre moteurs. Le seuil 0,5 est un garde-fou, pas une mesure calibrée.
- La fidélité compare des tokens : elle ne juge ni le sens ni la prononciation réelle.
- Le mode « À distance » n'ayant pas de backend, aucune session multi-appareils n'est mesurée.
