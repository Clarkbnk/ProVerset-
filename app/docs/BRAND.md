# Logo et identité — PRO VERSETS+

## Le symbole

Une **couronne** posée sur un **livre ouvert**, dans un anneau doré. Trois idées en un signe : la Parole (le livre), le défi (la couronne), la maîtrise (l'anneau). Aucune référence biblique littérale, aucun décor répétitif : le signe reste lisible à 16 px comme à 1024 px.

## Fichiers

| Fichier | Usage |
|---|---|
| `assets/brand/logo-emblem.svg` | Emblème seul — favicon, en-tête, filigrane |
| `assets/brand/logo-horizontal.svg` | Logo complet (emblème + mot-symbole + devise) — en-tête, documents |
| `assets/brand/logo-mono.svg` | Version monochrome ivoire — fonds sombres, impression 1 couleur |
| `assets/brand/logo-app.svg` | Icône d'application (carré navy arrondi) — PWA, stores |
| `assets/brand/emblem-1024.png` · `emblem-512.png` · `emblem-256.png` | Exports PNG transparents |
| `assets/brand/horizontal-1680x400.png` | Export PNG du logo complet (fond transparent) |
| `assets/brand/app-512.png` · `app-192.png` · `app-180.png` | Icônes PWA / iOS |
| `assets/brand/mono-512.png` | Export monochrome |

Les PNG sont régénérés par `node tools/render_logo.mjs` (rendu navigateur, 2×, fond transparent).

## Couleurs

| Rôle | Valeur |
|---|---|
| Bleu nuit profond (fond) | `#071735` |
| Bleu de scène | `#123a78` → `#0a2450` |
| Or champagne (accent) | `#BD9143` |
| Or clair (lumière) | `#E3C07A` |
| Ivoire (lecture) | `#F6F2E6` |
| Vert réussite | `#2FA36B` |
| Orange à renforcer | `#E0893F` |

Dégradé du symbole : `#FFF7E0 → #F0D9A4 → #E3C07A → #BD9143 → #8C6624` (135°).

## Règles d'usage

- **Zone de respiration** : au moins la largeur de la couronne (≈ 0,25 × hauteur du symbole) autour du logo.
- **Taille minimale** : 24 px de haut pour l'emblème, 120 px de large pour le logo horizontal.
- **Fond** : toujours sur bleu nuit ou ivoire ; jamais sur une photo chargée, ni sur l'or (contraste insuffisant).
- **Ne pas** : déformer, incliner (l'italique fait partie du mot-symbole, pas du symbole), ajouter d'ombre portée extérieure, recolorer le symbole hors palette, utiliser le mot-symbole seul sans emblème dans un contexte de marque.
- **Version monochrome** réservée aux fonds sombres ou à l'impression à une couleur.

## Typographie du mot-symbole

« PRO VERSETS+ » : sans-serif très gras, **italique**, interlettrage +0,04 em, dégradé or.
Remplacer par la police de marque dès qu'elle est disponible (Montserrat Black Italique ou équivalent), en conservant proportions et interlettrage.

## Déclinaisons à prévoir

1. **Bannière** 1500 × 500 (Vercel, réseaux) — emblème centré + devise.
2. **Avatar social** 400 × 400 — icône app, sans texte.
3. **Timbre / badge** 256 × 256 monochrome pour les captures d'écran.
4. **Écran de lancement** (PWA) — emblème 40 % de la hauteur sur fond `#071735`.
5. **Version animée** : tracé de l'anneau en 600 ms puis apparition de la couronne (option « animations réduites » respectée).

## Cohérence dans l'application

- L'en-tête des quatre fenêtres utilise l'emblème + le mot-symbole (`PV.ui.lockup`), la même géométrie que les fichiers ci-dessus.
- Le favicon et les icônes PWA pointent vers `assets/brand/`.
- L'écran de concentration conserve l'emblème seul, sans devise, pour rester sobre.
