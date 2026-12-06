# Visuels 1 à 4 — implémentation et correspondance

> Annexe normative « Visuels 1 à 4 » (pages 31 à 41 du PDF `PRO_VERSETS_PLUS_SPECIFICATIONS_VISUELS_1_A_4.pdf`) :
> « implémenter les quatre visuels à l'identique pour la composition, les proportions relatives, la hiérarchie, les couleurs, la typographie perçue, les cadres, les boutons, les éclairages, les positions et les états illustrés. Recréer les composants UI, ne pas utiliser une image aplatie comme interface interactive. »

Tous les composants sont du DOM/CSS/SVG réel : aucun visuel de référence n'est utilisé comme fond ou comme capture. Les contenus (noms, scores, référence, texte, durée) proviennent de l'état de la partie.

## 1. VISUEL 1 — Studio : joueur appelé

| Élément de la référence | Implémentation | Fichier |
|---|---|---|
| Arche bleu nuit / or, éclairages latéraux | Arc SVG (`archSvg`) + faisceaux flous + dégradés radiaux | `screens/play.js`, `arena.css` |
| Logo centré + devise « Apprends · Relève le défi · Deviens champion » | `PV.ui.lockup({tagline:true})`, livre-couronne en SVG | `core/ui.js` |
| Commandes maison / son / réglages (haut) | `.orb-btn` : quitter (modale de reprise), son (bascule), réglages (modale studio) | `play.js` |
| Trois badges de contexte (niveau, tour, question) | Trois plaques hexagonales `hexPlate` : « Niveau : Moyen », « TOUR 1 / 3 », « Question 2 / 5 » | `play.js` |
| Grand panneau central (octogone) | `.stage` en `clip-path` octogonal + liseré doré masqué | `arena.css` |
| Avatar, couronne, prénom, « À toi de jouer ! » | `PV.ui.avatar(..., {crown:true, glow:true})`, `.stage-name` en dégradé doré italique | `ui.js`, `play.js` |
| Bouton doré LANCER dominant, chevauchant le bas du panneau | `.btn-lancer` (relief, halo, position chevauchante) | `arena.css` |
| Quatre cartes joueurs + barres de score | `.players` (2×2 sur téléphone, une ligne jusqu'à 2 joueurs), carte active avec bordure lumineuse | `play.js` |
| Bible décorative sur la scène | SVG `bibleSvg()` au-dessus du podium elliptique | `play.js` |

**Comportement conforme** : la question n'est jamais dévoilée avant LANCER ; double clic neutralisé (`btn.disabled`) ; transition de **620 ms** (0,5–0,8 s) avant la concentration ; halo bref autour de l'avatar à l'appel ; changement de joueur confirmé par la modale de sortie ; carte joueur → fiche compacte (score, questions jouées, détail).

## 2. VISUEL 2 — Réponse : réciter le passage

| Élément | Implémentation |
|---|---|
| Logo centré, identité joueur en haut à gauche | `lockup({small:true})` + `.player-chip` (médaillon + prénom) |
| Anneau de temps en haut à droite | `.timer-ring` SVG, décrémente chaque seconde, préfixe « ≈ » |
| Instruction « Récite le passage de : » | `.conc-instruction` |
| Grande référence dans son cadre doré | `hexPlate` + `.gold-text` (JEAN 3:16) |
| Vaste zone « Ta réponse (en cours…) » | `.answer` + `.answer-head` (micro) + `.answer-body` (transcription en direct, curseur) |
| Onde vocale bleue | `PV.ui.wave(27)` : 27 barres animées, amplitude renforcée à chaque mot reconnu |
| Aucun classement / score / menu / bouton micro | Aucun de ces éléments n'est rendu sur cet écran |

**Séquence** : question affichée → compte à rebours 3-2-1 (overlay) → activation automatique du micro → 5 s pour commencer → transcription continue → fin par silence adaptatif (2,2 s après le dernier mot) ou durée estimée atteinte.
**Cas particuliers** : permission refusée → modale « Autoriser le microphone » avec reprise sans pénalité ; incident réseau → modale de reprise équitable sans révéler la réponse.

## 3. VISUEL 3 — Réponse : donner la référence

| Élément | Implémentation |
|---|---|
| Même structure que le visuel 2 | Mêmes composants, identité SARAH |
| Grande carte du passage entre guillemets | `.verse-plate` |
| Zone de réponse avec cadre interne doré | `.answer` + `.ref-field` (liseré or intérieur) |
| Référence affichée progressivement, en très grand | `renderReference()` : segments « PHILIPPIENS » → « 4 » → « 4:13 », fondu de 180 ms par segment |
| Aucun clavier, aucun bouton dictée | Aucun champ de saisie sur l'écran de dictée |

**Compréhension structurée** : le livre est reconnu d'abord (sinon la zone reste vide), puis chapitre, verset initial, verset final ; jamais de complétion d'un élément non prononcé ; une mauvaise référence plausible reste affichée telle que dite ; « non, je corrige… » est interprété (`PV.voice.applyCorrections`) ; aucune couleur n'indique la justesse pendant la dictée.

## 4. VISUEL 4 — Résultat immédiat

| Élément | Implémentation |
|---|---|
| Logo, avatar, prénom, badge de question | `.result-top` (chip joueur + lockup + `q-badge`) |
| Note circulaire centrale | `.score-circle` : anneau SVG doré animé (1,2 s) + note qui compte |
| Ruban « EXCELLENT ! » | `.ribbon` (découpe en fanion, dégradé or) ; libellé selon la note |
| Couronne de lauriers | `PV.ui.laurel()` SVG (tige + 8 feuilles) de part et d'autre |
| Indicateur de fidélité | `.fidelity-pill` |
| Synthèse mots corrects / oubliés / ajoutés | `.metrics-row` (3 jetons) — remplacés par **livre / chapitre / versets** pour une question de référence |
| Carte « Réponse attendue » | `.expected-card` : référence + texte de la traduction active |
| Deux boutons « Voir les détails » et « Continuer » | `.btn-outline-gold` + `.btn-continue` |

**Comportement conforme** : note et cercle animés 1,2 s puis métriques ; célébration dorée si ≥ 9/10 ; « Voir les détails » ouvre une modale **en trois étapes** (note et critères → texte reconnu / attendu avec omissions et substitutions → explication et conseil de révision) ; « Continuer » enregistre et enchaîne sur le joueur suivant, le classement de tour ou la fin de partie, selon l'état réel.

## 5. Machine à états

```
studio_prêt → transition (620 ms) → préparation_3s → écoute_attente_5s
→ écoute_active → finalisation → évaluation → résultat → (détail | suivant)
```

| État | Entrée | Sortie | Erreur |
|---|---|---|---|
| `studio_prêt` | ouverture du studio | LANCER | — |
| `transition` | clic LANCER | 620 ms écoulées | — |
| `préparation_3s` | écran concentration | compte à rebours terminé | — |
| `écoute_attente_5s` | micro activé | 1er mot (≥ 3 mots) | 5 s sans parole → 0 |
| `écoute_active` | parole détectée | silence 2,2 s / durée atteinte | erreur micro → modale de reprise |
| `finalisation` | fin d'écoute | note calculée | — |
| `évaluation` | note calculée | enregistrement + résultat | — |
| `résultat` | note enregistrée | Continuer | — |

## 6. Adaptations et écarts

| Point | Référence | Implémentation | Raison |
|---|---|---|---|
| Portraits photographiques | Photos de joueurs | **Monogrammes** dans un médaillon doré, teinte dérivée du nom | Aucun portrait réel n'est fourni ; utiliser des photos inventées serait trompeur. Le médaillon, la couronne et le halo sont identiques. |
| Ratio | Images 3:4 (960 × 1280) | 9:16 mobile (390 × 844) | Exigence « comparer sur un format 9:16 » et cible téléphone ; les proportions relatives et l'ordre de lecture sont conservés. |
| Quatre cartes joueurs | Une ligne de 4 | 2 × 2 au-delà de 2 joueurs | Lisibilité des prénoms et des scores à 390 px ; la composition « cartes + barres » est conservée. |
| Note décimale | « 9,5 / 10 » | Note entière (barème par points) | Le barème du cahier des charges produit des points entiers ; le format décimal s'affiche si une note non entière est produite. |
| Décor | Bible et podium très détaillés | SVG stylisé + dégradés | Pas d'assets 3D fournis ; rendu vectoriel sobre, cohérent avec la charte. |
| Effets | Halos, reflets, particules | Halos, dégradés, animations CSS ; variante réduite | Respect de « effets réglables » et « animations réduites ». |

## 7. Recette visuelle

| Contrôle | Résultat | Capture |
|---|---|---|
| Studio : joueur actif, tour, question, scores, LANCER dominant | ✅ | `shots/08-studio.png` |
| Récitation : logo, identité, anneau, référence, zone, onde | ✅ | `shots/09-concentration-recitation.png` |
| Référence : carte du passage, cadre doré, référence progressive | ✅ | `shots/10-concentration-reference.png` |
| Résultat : note circulaire, ruban, lauriers, métriques, réponse attendue, deux boutons | ✅ | `shots/11-resultat.png` |
| Classement de fin de tour (image 5, non normative ici) | ✅ | `shots/12-classement.png` |
| Concentration sans navigation, sans score, sans bouton micro | ✅ | captures 09 et 10 |

**Mode de revue** : les captures sont produites avec `?sim=1`, qui joue le texte mot à mot sans microphone (identifié « démo » dans l'interface). En production, la dictée utilise la reconnaissance du navigateur ; le rendu est identique.
