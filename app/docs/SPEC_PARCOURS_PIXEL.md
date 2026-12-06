# Mon Parcours — spécification de reproduction « point pour point »

> Lecture technique de l'image de référence 720 × 1280 (9:16).
> Objectif : identifier ce qui peut être codé et ce qui exige des fichiers sources.

## 1. Grille et mesures (image 720 × 1280)

| Zone | Position (px) | Hauteur | Équivalent 390 px |
|---|---|---|---|
| Marges latérales | 18 px | — | 10 px |
| En-tête | y 14–82 | 68 | 37 |
| Titre + sous-titre | y 92–165 | 73 | 40 |
| Carte « Tribu actuelle » | x 18–702, y 170–432 | 262 | 142 |
| Corps (route + cartes) | y 440–1100 | 660 | 358 |
| Route illustrée | x 18–350, y 440–1100 | 660 | 358 |
| Colonne de cartes | x 362–702 | 660 | 358 |
| Bouton JOUER | x 348–702, y 1028–1116 | 88 | 48 (à droite, pas pleine largeur) |
| Navigation interne | x 18–702, y 1180–1272 | 92 | 50 (4 onglets) |

Points remarquables :
- **JOUER n'est pas pleine largeur** : il occupe la colonne de droite, sous les trois cartes.
- La **route occupe toute la hauteur du corps** (52 % de l'écran) et se poursuit sous le bouton.
- Le **titre est serif**, la carte et les libellés sont en sans arrondi.
- La **barre de navigation interne est visible** en bas, sur 4 onglets.

## 2. Palette échantillonnée

| Rôle | Hex |
|---|---|
| Fond haut | `#012A5E` |
| Fond bas | `#001332` |
| Carte / panneaux | `#062551` → `#001C3A` |
| Bleu de bouton | `#023465` → `#2A63B8` |
| Or clair | `#FAEFBF` |
| Or moyen | `#F7C756` |
| Or foncé / contour | `#AC803A` |
| Vert de jauge | `#4CF737` (dégradé `#1FA757 → #A8F07A`) |
| Texte | `#FFFFFF`, crème `#FFF6DC` |
| Lueur bleue | `#4C8DFF` |

## 3. Typographie

| Élément | Style observé | Piste |
|---|---|---|
| « Mon Parcours » | serif, gras, crème/or, ~42 px | Cinzel / Playfair Display Bold (licence à vérifier) |
| « Tribu de Lévi » | serif, blanc, ~34 px | même famille |
| Logo « Pro Versets+ » | italique très gras, or biseauté | police custom ou Poppins ExtraBold Italic + dégradé |
| Libellés, boutons | sans arrondi, gras | Poppins / Nunito Sans |
| Chiffres (185) | sans très gras | Poppins ExtraBold |

Sans les fichiers de police, le rendu restera proche mais **jamais identique** (métriques différentes).

## 4. Assets graphiques nécessaires

### 4.1 Indispensables (rendu peint 3D impossible en CSS seul)

1. **12 emblèmes de tribus**, PNG transparents 256 × 256, style peint or/émail :
   Ruben (vagues), Siméon (tour), Lévi (tunique), Benjamin (loup), Gad (épée), Aser (olivier),
   Nephtali (biche), Issacar (soleil), Zabulon (navire), Dan (serpent), Joseph (gerbe), Juda (lion).
2. **Illustration de la route** : château sur colline, rayon de soleil, montagnes, arbres, chemin
   sinueux — PNG 1080 × 2160 (ou 720 × 1440) sans les médaillons ni les libellés.
3. **Logo** : livre ouvert + couronne, PNG/SVG 512 × 512 avec reflets.
4. **Bouclier/emblème de la prochaine étape** (cadre doré + drapeau), PNG 256 × 256 ou SVG.

### 4.2 Recréables en CSS/SVG (aucun fichier nécessaire)

- Cadres dorés doubles, biseaux, halos, dégradés de fond, barre de jauge, pastilles, onglets,
  médaillons vides, coches, cadenas, étoiles, diamant, lauriers, icônes (cloche, profil, route,
  couronne-cible, barres, cadeau, trophée, lecture).
- Le **texte** et les **valeurs** sont dynamiques et ne doivent pas être dans une image.

## 5. Ce que le code peut atteindre, par niveau

| Niveau | Contenu | Fidélité estimée | Ce qui manque |
|---|---|---|---|
| A. CSS seul | Dégradés, cadres, ombres, dispositions | ~65–70 % | emblèmes peints, château, police |
| B. CSS + SVG dessiné | Emblèmes vectoriels dorés, paysage SVG, géométrie exacte | ~85 % | rendu peint, textures, lumière |
| C. Assets fournis | Emblèmes PNG, illustration, logo, polices | **~100 %** | rien, hors intégration |

## 6. Écarts constatés dans l'implémentation actuelle

| Élément | Référence | Actuel |
|---|---|---|
| JOUER | colonne droite, 48 px | pleine largeur |
| Route | 52 % de la hauteur, illustrée, chemin lumineux | 40 %, fond vert, château simplifié |
| Emblèmes | peints, relief, 86 px | vectoriels plats, 36–44 px |
| En-tête | logo livre+couronne, cloche, profil | logo couronne, icônes proches |
| Carte tribu | 262 px, biseaux, ruban, jauge 26 px | 142 px, plus plate |
| Navigation | 4 onglets visibles en bas | sous le pli, barre principale à la place |
| Polices | serif + sans arrondi | serif système + sans système |

## 7. Pour atteindre le point pour point

Fournir, dans un dossier `assets/brand/parcours/` :
- `emblems/` : 12 PNG 256 px transparents (ou SVG peints) ;
- `route-castle.png` : illustration 1080 × 2160 sans texte ;
- `logo-mark.png` : 512 px ;
- `next-shield.png` : 256 px ;
- polices : fichiers `.woff2` + licence ;
- éventuellement un export Figma/PSD avec les calques.

Avec ces fichiers, la reproduction peut être au pixel : géométrie mesurée ci-dessus, mêmes couleurs,
mêmes tailles, mêmes ombres. Sans eux, le maximum honnête est le **niveau B (~85 %)**, pas
« point pour point ».
