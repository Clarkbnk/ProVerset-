# Droits, corpus et méthode éditoriale

> Exigences couvertes : « Respecter les droits des traductions ; ne pas supposer que toutes les versions sont libres » (cahier des charges §16), « Ne pas générer librement le texte biblique par IA comme source d'autorité » (annexe normative §3), « Documenter sources, méthode, date et validation humaine » (§3).

## 1. Texte biblique : Louis Segond 1910

| Champ | Valeur |
|---|---|
| `translation_id` | `ls1910` |
| `translation` | Louis Segond 1910 (français) |
| Source du texte importé | `getbible.net` v2, module `ls1910` (chaîne SWORD distribuée par CrossWire) — `https://api.getbible.net/v2/ls1910.json` |
| Date d'import | 29 novembre 2026 |
| Empreinte | 66 livres, 9,95 Mo de JSON source ; texte extrait verset par verset, espaces normalisés |
| Mention de licence de la source | `Copyrighted; Permission to distribute granted to CrossWire` |
| `rights` (champ par passage) | `Statut à vérifier avant redistribution commerciale — voir DROITS.md` |

### 1.1 Ce qui est acquis et ce qui ne l'est pas

- Le texte **n'a pas été généré par IA** : il a été importé d'une édition existante, puis contrôlé verset par verset (livre, chapitre, plage) par `tools/build_corpus.py`.
- La mention de licence de la source indique une **autorisation de diffusion accordée à CrossWire**, pas une renonciation universelle. **Avant toute publication commerciale**, l'éditeur doit obtenir une confirmation écrite du titulaire des droits, ou basculer sur une traduction explicitement libre.
- L'application est conçue pour ce basculement : `translation_id` est porté par chaque passage, affiché dans l'interface (`translationLabel`) et sélectionnable dans les paramètres. Aucun écran ne code en dur « Segond » hors du corpus et du message d'ouverture.

### 1.2 Procédure de substitution de traduction

1. Obtenir le texte autorisé (fichier structuré par livre / chapitre / verset).
2. Exécuter un `build_corpus.py` adapté : il conserve `passage_id`, `rank`, `category`, `themes`, `keywords`, `difficulty` et remplace `text`, `translation`, `translationLabel`, `rights`.
3. Relancer `node tools/test.mjs` (vérifie 500 passages, unicité, plages, catégories) et contrôler `tools/corpus_report.txt` (0 rejet attendu).
4. Déclarer la nouvelle licence dans ce document et dans `window.PV_CORPUS_META`.

Le message d'ouverture (Josué 1:8) doit alors être repris dans la même traduction, avec sa référence et sa version, comme exigé par C15.

## 2. Corpus livré

| Caractéristique | Valeur |
|---|---|
| Passages | **500** (minimum exigé : 500 ; l'extension à 1 000 reste ultérieure) |
| Livres représentés | 66 / 66 |
| Répartition | Ancien Testament 277 (55,4 %) · Nouveau Testament 223 (44,6 %) |
| Catégories | 12, toutes utilisées (25 à 65 passages par catégorie) |
| Difficultés | Facile 200 · Moyen 200 · Pro 100 |
| Versets par passage | 1 à 3 (jamais plus) |
| Longueur moyenne | 24,4 mots |
| Doublons | 0 |
| Rangs | 1 à 500, sans trou ni doublon |

### 2.1 Champs par passage

```json
{
  "id": "jean-3-16",
  "rank": 1,
  "book": "Jean",
  "bookIndex": 43,
  "chapter": 3,
  "start": 16,
  "end": 16,
  "ref": "Jean 3:16",
  "text": "Car Dieu a tant aimé le monde…",
  "translation": "ls1910",
  "translationLabel": "Louis Segond 1910",
  "testament": "NT",
  "category": "Salut et grâce",
  "themes": ["Rédemption", "Amour de Dieu"],
  "keywords": ["aimé", "monde", "fils", "croit"],
  "difficulty": 1,
  "wordCount": 28,
  "search": "jean 3 16 car dieu a tant aime le monde…"
}
```

`search` est une projection normalisée (sans accents, minuscules) utilisée par la recherche ; elle n'est jamais affichée.

## 3. Méthode de classement 1–500 (« les plus utilisés »)

Le rang n'est **pas** une statistique mesurée : c'est un **ordre éditorial documenté**, comme l'exige l'annexe.

**Critères, dans l'ordre :**
1. **Familiarité interconfessionnelle** — passages cités dans les liturgies, catéchismes et recueils de mémoire de plusieurs confessions.
2. **Usage pédagogique** — fréquence dans les programmes d'apprentissage par cœur et les recueils de versets.
3. **Équilibre thématique** — répartition entre les 12 catégories et entre Ancien / Nouveau Testament.
4. **Diversité canonique** — au moins un passage pour chacun des 66 livres.

**Limites assumées :** aucun classement universel n'existe ; les critères ne reposent pas sur un comptage public vérifiable. Le rang est présenté comme éditorial, jamais comme une mesure.

**Validation humaine requise avant diffusion :** relecture par un éditeur biblique (orthographe des références, pertinence catégorie/thèmes, cohérence des difficultés). Aucune validation humaine n'ayant pu être réalisée dans cet environnement, elle est **à faire** et signalée comme telle.

**Version de méthode :** `rank_method_version = "1.0"` — date 29/11/2026.

## 4. Catégories et thèmes

Catégorie principale obligatoire, parmi : Foi et confiance · Prière et communion · Promesses · Sagesse · Amour et relations · Salut et grâce · Repentance et sainteté · Paix et consolation · Courage et combat spirituel · Espérance et persévérance · Vie chrétienne · Famille.

Chaque passage reçoit 1 à 3 thèmes secondaires libres (ex. « Rédemption », « Combat spirituel ») et 2 à 4 mots-clés issus du texte, utilisés par la recherche par mots.

## 5. Contrôle qualité du corpus

`tools/build_corpus.py` vérifie et rejette : livre inconnu, chapitre absent, verset absent, plage inversée, plage > 3 versets, texte trop court, doublon d'identifiant, catégorie invalide, difficulté invalide. Il produit `tools/corpus_report.txt`.

**Résultat du dernier import : 500 passages retenus sur 500 demandés, 0 problème.**

## 6. Données personnelles et conservation

| Donnée | Conservation | Base |
|---|---|---|
| Tentatives (note, type, niveau, transcription, date) | locale, illimitée, supprimable | `localStorage` |
| Confiance de reconnaissance | locale, attachée à la tentative | `localStorage` |
| Audio brut | **jamais conservé** | — |
| Sessions et engagements | locale | `localStorage` |
| Temps actif | locale, par séance | `localStorage` |

- Aucun serveur, aucun compte : rien ne quitte l'appareil.
- Export JSON complet depuis Paramètres (« Exporter »), import avec confirmation.
- Effacement total depuis Paramètres, ou effacement des seules données de démonstration.
- La reconnaissance vocale du navigateur peut transmettre l'audio au service du fournisseur du navigateur (Chrome/Edge) : ce point doit être mentionné dans la politique de confidentialité de la version publiée, et l'application n'en conserve aucune copie.

## 7. Sources et crédits

| Élément | Origine |
|---|---|
| Texte biblique | Louis Segond 1910, import getbible.net v2 (`ls1910`) |
| Catalogue de passages, catégories, thèmes, difficultés | sélection éditoriale interne (liste `tools/refs_500.json`) |
| Charte bleu nuit / or | cahier des charges et images de référence 1–13 |
| Typographies | polices système (aucune ressource externe, hors-ligne garanti) |
| Icônes | tracés SVG internes (`assets/js/core/util.js`) |
| Icônes PWA | générées par `tools/make_icons.py` |

## 8. Note v2 — niveaux et extraits

L'addendum du 30.11.2026 introduit quatre niveaux intrinsèques. Le corpus de 500 passages reste inchangé dans son texte ; chaque passage reçoit :

- `level` 1 à 4 selon le nombre de versets et la longueur ;
- `popularity` 0–100 dérivée du rang éditorial (jamais présentée comme une mesure) ;
- `extract` : positions exactes de l'extrait clé dans le texte intégral, utilisé pour le soulignement et les jeux.

Dix-huit passages de deux versets ont été étendus à quatre versets consécutifs pour que le niveau 4 existe réellement. Les versets ajoutés sont contigus et vérifiés ; aucune référence n'a été inventée. Toute modification de cette sélection doit être validée éditorialement.
