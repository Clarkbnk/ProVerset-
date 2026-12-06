# Guide d'installation, d'utilisation et de mise à jour

## 1. Prérequis

- Un navigateur **Chromium** récent (Chrome, Edge) pour la dictée vocale. Firefox et Safari affichent un repli de saisie.
- Pour la voix : page servie en `https://` **ou** sur `localhost` / `127.0.0.1` (exigence de sécurité du navigateur).
- Pour servir l'application : Node.js 18+ (aucune dépendance à installer) ou n'importe quel serveur statique.

## 2. Démarrer

```bash
cd pro-versets-plus
node server.mjs            # http://127.0.0.1:5183
node server.mjs 8080       # autre port
```

Ouvrir `http://127.0.0.1:5183/index.html`.

**Sans serveur**, un double-clic sur `index.html` fonctionne aussi (le corpus et le code sont chargés par balises `<script>`), mais :
- la reconnaissance vocale est indisponible en `file://` (contexte non sécurisé) ;
- le service worker et l'installation PWA sont désactivés.

### Jeu de démonstration

Pour découvrir les écrans avec des données cohérentes, ouvrir `…/index.html#/focus?demo=1`, ou utiliser le bouton « Charger un jeu de démonstration » du Focus vide. Les données sont **explicitement identifiées** comme démonstration (badge dans Focus, mention dans Paramètres) et effaçables d'un geste. Aucune donnée réelle n'est présentée comme simulée, ni l'inverse.

## 3. Installation sur mobile (PWA)

1. Servir l'application en HTTPS (ou localhost).
2. Chrome Android : menu ⋮ → « Installer l'application ». Safari iOS : Partager → « Sur l'écran d'accueil ».
3. L'application se lance en plein écran, avec la barre d'état adaptée.

Le service worker (`sw.js`) précache la coque applicative : les quatre onglets, le corpus, l'entraînement et la lecture fonctionnent **hors connexion**. La dictée vocale, elle, requiert le réseau (service du navigateur).

## 4. Utilisation en 2 minutes

| Écran | À faire | Ce qui se passe |
|---|---|---|
| **Focus** | Toucher « Mon prochain pas » | Ouvre l'entraînement conseillé (révision de passages faibles, ou suite de l'engagement) |
| **Avancer** | « M'entraîner » → choisir une source | Carte question → réfléchir → **Voir la réponse** → **Suivant**. Aucun micro, aucun point |
| **Avancer** | Nouvel engagement | Assistant 4 étapes : quantité → sélection → dates → confirmation |
| **Défi** | « Jouer » → mode → LANCER | 3 s de préparation, micro automatique, 5 s pour commencer, transcription en direct, note /10 |
| **Défi** | « Me tester » depuis un engagement | Évaluation notée sur les passages de l'engagement ; le résultat alimente la maîtrise |
| **Progression** | Changer de période, toucher un chiffre | Recalcul cohérent des KPI et de la courbe ; modale explicative puis détail |
| **Profil** | Avatar en haut à droite | Nom, repères, accès aux paramètres (aucun cinquième onglet) |

### Raccourcis clavier

- `Échap` ferme la modale courante (empilement conservé : on revient à la précédente).
- `Entrée` valide le premier bouton de la modale.

## 5. Structure du projet

```
pro-versets-plus/
├─ index.html                  coque, ordre de chargement
├─ manifest.webmanifest        installation PWA
├─ sw.js                       précache hors-ligne
├─ server.mjs                  serveur statique sans dépendance
├─ assets/
│  ├─ css/  tokens · base · components · screens
│  ├─ icons/
│  └─ js/
│     ├─ core/    util · store · ui · modal · router
│     ├─ engine/  mastery · scoring · analytics · voice · session
│     ├─ data/    corpus.js (généré, 500 passages)
│     └─ screens/ focus · avancer · training · engagement · defi · play · progression · transverse
├─ tools/
│  ├─ build_corpus.py          génère corpus.js depuis la source biblique
│  ├─ test.mjs                 tests de logique
│  ├─ shot.mjs                 captures pilotées par le protocole DevTools
│  ├─ probe.mjs                inspection d'état dans la page
│  ├─ make_icons.py            icônes PWA
│  └─ corpus_report.txt        rapport du dernier import
└─ docs/  CONFORMITE · METRIQUES · DROITS · RECETTE · GUIDE
```

Aucun bundler, aucune dépendance npm : les scripts sont chargés dans l'ordre déclaré par `index.html`. Les modules sont des IIFE attachées à `window.PV`, ce qui permet d'ouvrir l'application sans build tout en gardant des responsabilités séparées.

## 6. Modèle de données local

Clé : `localStorage["pv.state.v1"]` (schéma 1).

```js
{
  schema: 1,
  profile: { name, createdAt },
  prefs:   { quality, fx, motion, sound, translation, demo },
  attempts:   [{ id, at, passageId, type, level, score, max, fidelity,
                 transcript, expected, confidence, uncertain, source, durationMs, detail }],
  events:     [{ id, at, type: 'mastery_gain'|'mastery_loss', passageId, skill }],
  activities: [{ id, at, ms, kind }],
  sessions:   [{ id, at, mode, level, questions, players, durationMs }],
  engagements:[{ id, target, passageIds, start, end, status }],
  flags:      { seenIntro, revoir: { [passageId]: timestamp } }
}
```

- Sauvegarde automatique à chaque mutation (`store.emit`).
- Export / import JSON dans **Paramètres → Données**.
- Aucune donnée ne quitte l'appareil.

## 7. Mettre à jour

### 7.1 Le corpus de passages

1. Remplacer `tools/refs_500.json` (références, catégories, thèmes) et/ou `tools/ls1910_raw.json` (texte).
2. `python tools/build_corpus.py`
3. Contrôler `tools/corpus_report.txt` : 0 problème, 500 passages, 66 livres.
4. `node tools/test.mjs` → 46 assertions.
5. Incrémenter `VERSION` dans `sw.js` (sinon les anciens caches servent l'ancien corpus).

Les identifiants `passage_id` doivent rester stables : ils portent l'historique. Ne jamais renuméroter un passage existant ; en ajouter un nouveau avec un identifiant neuf.

### 7.2 La traduction

Voir `docs/DROITS.md` §1.2. Le champ `translation` et `translationLabel` sont portés par chaque passage ; l'écran Paramètres permet d'indiquer la traduction active.

### 7.3 Les écrans

1. Créer `assets/js/screens/mon_ecran.js` avec `PV.screens.monEcran = render;`
2. Ajouter le `<script>` dans `index.html` **avant** `app.js`.
3. Déclarer la route dans `ROUTES` (`assets/js/app.js`) avec `tab`, `immersive` et `keepShell` si nécessaire.
4. Respecter les jetons de `tokens.css` et les composants de `components.css` ; ne pas introduire de couleur hors palette.

### 7.4 Un nouveau mode de jeu

Étendre `MODES` et `buildPhases()` dans `engine/session.js`. Le reste du parcours (studio, concentration, résultat, classement) est générique et consomme `session.turns`.

### 7.5 Un nouveau moteur de reconnaissance

Remplacer `PV.voice.listen()` en conservant le contrat :
```js
{ isDemo, stop(), abort(), text, confidence }
```
et les rappels `onTranscript(text, {confidence}), onEnd(text, confidence), onError(code), onFallback(reason)`.

## 8. Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| « Reconnaissance vocale indisponible » | Page en `file://`, navigateur non Chromium, ou permission refusée | Servir en `http://localhost`, autoriser le micro, ou utiliser la saisie de secours |
| La dictée ne démarre pas | Service du navigateur inaccessible (réseau) | Vérifier la connexion ; le message d'erreur propose « Réessayer » ou la saisie de secours |
| Les chiffres de Progression ne changent pas | Aucune évaluation notée sur la période | L'entraînement libre ne crée aucune tentative : jouer un défi ou une évaluation d'engagement |
| Une note semble injuste | Transcription incertaine | « Voir le détail » affiche la transcription et le barème ; « Contester la transcription » signale le cas |
| L'application affiche une ancienne version | Cache du service worker | Incrémenter `VERSION` dans `sw.js`, recharger, ou vider le cache du site |
| Les données ont disparu | Navigation privée, stockage vidé, ou « Réinitialiser » | Utiliser une fenêtre normale ; restaurer depuis une sauvegarde JSON |
| Le micro fonctionne mais la transcription est vide | Silence détecté (fin automatique) | Parler dans les 5 s après le décompte ; la question est relancée via « Réessayer » |

## 9. Vérifications avant diffusion

- [ ] Droits de la traduction confirmés (voir `docs/DROITS.md`)
- [ ] Validation humaine du classement 1–500
- [ ] Maquette Progression (image 14) approuvée
- [ ] Test micro réel sur Android et desktop
- [ ] Politique de confidentialité mentionnant le service de reconnaissance du navigateur
- [ ] Version du service worker incrémentée
