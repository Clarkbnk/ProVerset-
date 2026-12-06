# Audit & optimisation UX mobile — PRO VERSETS+

> Mandat : spécification exécutable `Specification_Prompt_Audit_UX_Mobile_Jeu_Quiz.pdf` (30.11.2026).
> Périmètre mesuré : 8 écrans × 4 largeurs (320×568, 360×800, 390×844, 430×932) = 32 états, captures et mesures DOM automatiques.
> Aucune règle de jeu, de score, de contenu ou de stockage n'a été modifiée.

## 1. Diagnostic global

L'application était **lisible et sans débordement** (0 débordement horizontal, 0 texte tronqué par un conteneur, 0 élément hors écran dès la mesure initiale), mais souffrait d'un **cumul de micro-typographie et de cibles tactiles trop petites** : 540 textes sous 12 px et 109 cibles sous 44 px sur les 32 états mesurés. Deux défauts d'adaptation aux très petits écrans ont été révélés par la mesure : chevauchement de la marque et des pastilles à 320 px, et mention de bas d'écran coupée dans les jeux sur 320×568.

La personnalité visuelle (palette nuit/or, serif d'Écriture, cartes signatures, arène octogonale, effets) est **conservée à l'identique**. Les corrections sont des réglages de jetons et de composants, pas un redessin.

**Mesures globales**

| Indicateur | Avant | Après |
|---|---|---|
| Textes utiles < 12 px | 540 | **0** |
| Cibles tactiles < 44 px | 109 | **0** |
| Textes tronqués (overflow) | 0 | **0** |
| Éléments hors écran | 0 | **0** |
| Débordement horizontal | 0 | **0** |

## 2. Tableau des problèmes

| # | Écran | Symptôme | Cause | Gravité | Correction minimale | Preuve |
|---|---|---|---|---|---|---|
| P1-1 | Tous | 540 textes < 12 px : onglets 9,3 px, sous-titres 11,5 px, badges 11,5 px, pastilles 10,2 px | jetons `--fs-xs`/`--fs-sm` trop bas et tailles locales en `rem` | P1 | relèvement des jetons + tailles locales | `shots/audit/avant-*.png` |
| P1-2 | Tous | 109 cibles < 44 px : aide 28, fermeture coach 22, boutons ronds 38, petits boutons 38, référence 24, avatar 36 | hauteurs fixes héritées | P1 | minima 44 px sur boutons, pastilles, avatar, fermetures | `avant-*` / `final3-*` |
| P1-3 | Chrome racine | marque chevauchant l'avatar et les pastilles à 320 px | chrome non adapté sous 360 px | P1 | marque réduite au sceau sous 360 px, écarts resserrés | `petit-focus-320x568.png` |
| P1-4 | Jeu mots / blocs | mention de bas de page coupée à 320×568, risque de boutons hors écran quand la zone de réponse grandit | arène non défilante sur écran court | P1 | arène défilante + compactage vertical sous 660 px de haut | `quiz320c-quiz-mots-320x568.png` |
| P2-1 | Progression | étiquettes du graphique à 8 px | `font-size: 8px` sur les `<text>` SVG | P2 | 12 px, contraste relevé | `final3-progression-*` |
| P2-2 | Tous | toast large sur 320 px, texte en escalier | pas de largeur maximale | P2 | largeur bornée, texte centré | `final3-*` |
| P2-3 | Tous | hauteur d'application en `100vh` | barres d'outils mobiles qui se rétractent | P2 | `100dvh` avec repli | capture 320 |

## 3. Corrections réalisées

**Jetons et composants partagés** (aucun correctif local dupliqué) :

- `--fs-xs` 0,72 → **0,8 rem**, `--fs-sm` 0,82 → **0,88 rem**, `--view-pad` 20 px → **14 px sous 360 px**.
- Barre d'onglets : 5 colonnes, libellés **0,75 rem** avec retour à la ligne autorisé, onglet central surélevé.
- Boutons : `btn-sm` 38 → **44 px**, `chip` 36 → **44 px**, `icon-btn` 40 → **44 px** (+ largeur minimale), `orb-btn` 38 → **44 px**, `btn-quiet` 40 → **44 px**.
- Pastilles d'en-tête : 28 → **36 px**, texte **12,2 px** ; aide 28 → **44 px** ; fermeture du coach 22 → **44 px** ; avatar 36 → **44 px** (zone d'atteinte) ; référence 36 → **44 px**.
- Feuilles modales : `max-height: 88dvh`.
- Graphique : étiquettes **12 px**, contraste `--ivory-60`.
- Chrome racine : sous 360 px, la marque garde son sceau, le mot disparaît, les écarts se resserrent.
- Jeux : arène défilante, compactage vertical sous 660 px, mention entièrement visible à 320×568.
- Hauteur applicative en `100dvh` (repli `100vh`), focus clavier visible partout.

**Invariants respectés** : scores, niveaux, barèmes, banques de questions, délais, progression et stockage inchangés ; effets, transitions et vibrations conservés ; préférence « réduire les animations » toujours honorée ; aucun écran ni parcours ajouté.

## 4. Captures avant / après

Comparatif 320 px : `shots/audit/00-avant-apres-320.png` (Focus et jeu des mots, avant puis après).

Jeux complets par largeur : `shots/audit/avant-<écran>-<largeur>.png` et `shots/audit/final3-<écran>-<largeur>.png` pour les 8 écrans × 4 largeurs.

## 5. Tests de non-régression

- **86 tests logiques** : corpus, score, maîtrise, distribution, tribus, jeux sans dictée, profil — 0 échec.
- **Audit automatisé final** : 0 texte < 12 px, 0 cible < 44 px, 0 troncature, 0 hors-écran, 0 débordement sur les 32 états.
- Parcours vérifiés par sonde : Défi → dictée → résultat ; Défi → mots/blocs → résultat → question suivante ; Parcours → choix du jeu → palier → étoiles.
- **Non vérifié** : appareil physique, rotation paysage, clavier ouvert, réseau lent, lecteur d'écran, zoom navigateur 200 %, iOS (Web Speech partiel). Ces points ne sont pas déclarés testés.

## 6. Reste à traiter et justification

| Point | Décision | Justification |
|---|---|---|
| Étiquettes de graphique à 12 px et non 14 | conservé | densité nécessaire sur 4 colonnes ; contraste relevé, valeurs lisibles au toucher |
| Micro-mentions légales à 12 px | conservé | signature `© bnk+`, non essentielle à l'action |
| Pas de disposition paysage dédiée | hors périmètre | l'application est portrait-first ; à traiter si usage tablette confirmé |
| Zoom 200 % et lecteur d'écran | à tester sur appareil | non mesurable en émulation de façon fiable |
| Toasts sur 320 px | améliorés, à revoir | largeur bornée ; un message long reste sur deux lignes |
