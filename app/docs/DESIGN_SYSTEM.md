# Harmonisation visuelle — design system PRO VERSETS+

> Objectif : une seule scène, un seul langage. Aujourd'hui, l'application juxtapose deux grammaires — des écrans « tableau de bord » (Focus, Avancer, Progression) et des écrans « arène » (Défi, concentration, résultat). L'harmonisation consiste à faire de **tous** les écrans des salles du même studio : même lumière, mêmes cadres, mêmes gestes.

## 1. Principes

1. **Une scène, pas des pages.** Chaque écran est une salle : fond bleu nuit, arche dorée, sol de podium. Ce qui change, c'est l'objet posé au centre (une carte, un verset, une note).
2. **Trois profondeurs, jamais plus.** Fond (dégradés + arche) → scène (panneaux, cadres) → verre (modales, feuilles, guides). Aucune ombre « flottante » hors de ces trois plans.
3. **L'or est une action, pas une décoration.** Le doré massif est réservé à l'action dominante, aux médailles et aux cadres de la scène. Le reste est ivoire ou bleu.
4. **Le chiffre est roi.** Les nombres et références sont les éléments les plus contrastés de l'écran ; les explications passent en second.
5. **Une seule action dominante.** Un seul bouton plein or par écran ; tout le reste est secondaire (contour, fantôme, lien).
6. **Sobriété lumineuse.** Halos < 20 % d'opacité, un seul point chaud par écran, aucune flamme ni particule permanente.

## 2. Couleurs (jetons)

| Jeton | Valeur | Usage |
|---|---|---|
| `--navy-950` | `#04102A` | fond profond, bas d'écran |
| `--navy-900` | `#071735` | fond principal (charte) |
| `--navy-850` | `#081E42` | haut de dégradé |
| `--navy-800` | `#0A2450` | panneaux |
| `--navy-700` | `#0E3268` | panneaux surélevés, scène |
| `--gold` | `#BD9143` | or champagne, action, cadre |
| `--gold-300` | `#E3C07A` | lumière, texte doré clair |
| `--gold-200` | `#F0D9A4` | chiffres, références |
| `--ivory` | `#F6F2E6` | lecture |
| `--azure` | `#4C8DFF` | état interactif, onde, focus |
| `--success` | `#2FA36B` | réussite **uniquement** |
| `--warn` | `#E0893F` | à renforcer **uniquement** |

**Dégradé d'or** (texte et symboles) : `#FFF7E0 → #F0D9A4 → #E3C07A → #BD9143 → #8C6624` à 135°.
**Règle** : jamais de vert pour autre chose que la réussite, jamais d'orange pour autre chose que « à renforcer ».

## 3. Typographie

| Rôle | Police | Taille | Réglages |
|---|---|---|---|
| Titre d'écran | serif | 1,55–2,1 rem | 600, interlettrage −0,01 |
| Nom de joueur / display | sans, 900 italique | 2–3,1 rem | majuscules, `skewX(-5deg)`, or |
| Référence | serif | 1,25 rem | chiffres tabulaires |
| Corps | sans | 0,88–0,95 rem | 1,5 interligne |
| Donnée | sans | 0,62–0,72 rem | capitales, 0,1 em |
| Verset | serif | 1–1,14 rem | 1,6 interligne |

- Les nombres sont toujours en **chiffres tabulaires** (`font-variant-numeric`).
- Les références bibliques gardent la serif : c'est la matière du texte, pas une donnée.
- Aucune police distante : piles système, hors-ligne garanti.

## 4. Grille, formes, profondeur

- Base 4 px, rythme 8 px ; marges d'écran 14 px (immersif) / 20 px (standard).
- Rayons : 10 (petit), 16 (carte), 22 (panneau), 28 (feuille), 999 (pilule).
- Cadres : liseré 1,5 px or à 42 % d'opacité sur les cartes, 2 px sur la scène, jamais sur les champs.
- Ombres : `0 18px 40px -24px rgba(0,0,0,.9)` pour les cartes, `0 26px 60px -30px` pour les feuilles ; jamais d'ombre colorée hors halo.
- Ornements d'angle : deux cornières de 16 px sur les cartes d'action (`card-gold`), pas partout.

## 5. Composants

| Composant | Règles | Classe |
|---|---|---|
| Carte standard | panneau + liseré 1 px, 3 infos max | `.panel` |
| Carte d'action | cornières dorées, une seule par écran | `.card-gold` |
| Plaque hexagonale | contexte (niveau, tour, question), référence de jeu | `.hex`, `.hex-inner` |
| Médaillon joueur | anneau or, initiales, couronne si actif | `.pva` |
| Chip niveau / série | 28 px de haut, chiffres réels | `.chip-level`, `.chip-streak` |
| Bouton primaire | or massif, relief, halo < 0,45 | `.btn-primary`, `.btn-lancer` |
| Bouton secondaire | contour or, fond transparent | `.btn-outline-gold` |
| Bouton fantôme | texte ivoire 80 %, pas de bordure | `.btn-ghost` |
| Barre | 6–8 px, or pour la progression, vert pour la réussite | `.bar`, `.pbar` |
| Badge de statut | point coloré + libellé, jamais seul | `.badge` |
| Feuille | verre bleu nuit, poignée, fermeture | `.sheet` |
| Guide | carte basse, 5 étapes max, « Passer » toujours visible | `.guide-card` |
| Coach | encart refermable en haut d'écran | `.coach` |

## 6. Mouvement

| Geste | Durée | Courbe |
|---|---|---|
| Pression de bouton | 120 ms | ease |
| Changement d'écran | 260 ms | `cubic-bezier(.2,.7,.3,1)` |
| LANCER → concentration | 620 ms | idem |
| Révélation d'une réponse | 320 ms | `popIn` |
| Note et anneau | 1 200 ms | sortie cubique |
| Célébration | 1 900 ms | une fois, courte |
| Onde vocale | 900 ms | alternée |

**Règle** : une seule animation « héroïque » par écran. `prefers-reduced-motion` et le réglage « animations réduites » figent tout, sans perte d'information.

## 7. Iconographie

- Trait 1,7 px, viewBox 24, jamais d'emoji.
- Une icône ne remplace jamais un libellé seul : elle l'accompagne.
- Les icônes de statut reprennent la couleur du statut, rien d'autre.

## 8. Écrans secondaires — même famille

| Écran | Chrome | Traitement |
|---|---|---|
| Recherche | barre de retour + compteur | liste de passages, badges de statut |
| Fiche passage | retour + rang | carte verset centrée, actions en bas |
| Assistant d'engagement | retour + étapes 1/4 | une question par étape, boutons de choix |
| Séance | fermer + progression + aide | carte unique au centre, pas de score |
| Administration | retour + badge « Administrateur » | encarts d'information, actions rares |

**À harmoniser ensuite** : la fiche passage et la recherche n'ont pas encore de fond de scène ; leur appliquer l'arche allégée (opacité 0,4) et le sol de podium en bas, sans changer la structure.

## 9. Accessibilité

- Contraste texte ≥ 4,5:1 (ivoire sur navy : 13:1 ; or sur navy : 6,4:1).
- Cibles tactiles ≥ 44 × 44 px (boutons 48 px, chips 36 px avec zone étendue).
- Focus visible : anneau azur 2 px, jamais supprimé.
- Texte redimensionnable jusqu'à 200 % sans perte d'action.
- Alternatives : tout contenu audio a un équivalent texte ; l'onde vocale est décorative (`aria-hidden`).
- Mouvement : variante réduite ; aucune information portée par la seule animation.

## 10. Checklist de revue (10 points)

1. Une seule action pleine or ?
2. Trois blocs d'information maximum ?
3. Le chiffre principal est-il le plus contrasté ?
4. Les liserés et rayons viennent-ils des jetons ?
5. Pas de vert/orange hors réussite/à renforcer ?
6. Une seule animation héroïque ?
7. Le texte fait-il 44 px de cible minimum pour les actions ?
8. L'écran fonctionne-t-il sans animation ?
9. Les états vide, erreur, hors-ligne sont-ils dessinés ?
10. La capture 390 × 844 tient-elle sans zoom ?

