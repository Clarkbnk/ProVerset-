# PRO VERSETS+ — application iOS et Android (Expo)

L'application mobile embarque **l'application web de `../app` telle quelle**. Mêmes écrans, mêmes animations, même code.
Une WebView affiche la page, servie dans l'application par un petit serveur HTTP natif sur `http://127.0.0.1:51830`.

Pourquoi un serveur local plutôt que `file://` :

- le backend Supabase n'accepte que le site public et `http://localhost|127.0.0.1:<port>` (voir `backend/index.ts`) ;
- `fetch()` du texte biblique (`assets/reader/bible/*.json`) ne fonctionne pas en `file://` sur Android ;
- localhost est un contexte sécurisé : micro, presse-papiers et reconnaissance vocale restent disponibles.

## Ce que le natif ajoute

Tout passe par `src/bridge.ts`, un script injecté avant le chargement de la page. Le code web n'est pas modifié.

| Fonction | iOS | Android |
| --- | --- | --- |
| Reconnaissance vocale (`webkitSpeechRecognition`) | native (`expo-speech-recognition`) | native (absente de la WebView) |
| Lecture vocale (`speechSynthesis`) | WebView (comme Safari) | native (`expo-speech`) |
| `navigator.share` / `navigator.clipboard` | feuille de partage native | feuille de partage native |
| Bouton retour | — | ferme la feuille ouverte, revient en arrière, puis quitte depuis l'accueil |
| Zones sûres | page sous l'encoche, `env(safe-area-inset-*)` comme la PWA | page dans la zone sûre, sur la couleur du thème |
| Progression | localStorage + copie de secours dans un fichier, restaurée si la WebView est vidée | idem |

Les liens partagés pointent vers `https://pro-versets-plus-chi.vercel.app` (`PV.util.publicOrigin()` dans le code web).
Les liens externes (WhatsApp, PDF du guide) s'ouvrent hors de l'application.
Les liens `proversets://lien/<id>` ouvrent l'écran correspondant.

## Commandes

```bash
npm install
npm run ios          # copie ../app, compile et lance sur le simulateur iOS
npm run android      # idem sur l'émulateur ou un téléphone Android
npm start            # Metro seul, pour une version de développement déjà installée
npm run sync-web     # recopie ../app dans le module natif (après une modification web)
npm run typecheck
```

Chaque modification de `../app` doit être recopiée (`npm run sync-web`), puis l'application recompilée.
Le JavaScript de `App.tsx` se recharge avec Metro, mais pas les fichiers web, qui font partie du paquet natif.

Versions de production (EAS) : `npx eas-cli@latest build -p ios|android`. Le hook `eas-build-post-install`
recopie l'application web sur le serveur de build.

## Organisation

```
App.tsx                      WebView plein écran, ponts natifs, splash, retour, liens
src/bridge.ts                script injecté dans la page (API Web Speech, partage, stockage…)
modules/web-host/            module Expo local : serveur HTTP (Swift / Kotlin)
  ios/www, android/…/www     copie de ../app (générée, ignorée par git)
plugins/with-web-host.js     copie au prebuild, HTTP local autorisé (ATS / network security config)
scripts/sync-web.mjs         copie ../app sans les outils de développement ni sw.js
```

## Avant la publication

- Identifiant `com.proversetsplus.app` (iOS et Android) : à confirmer avant le premier envoi aux stores, il ne pourra plus changer.
- Tester la récitation vocale sur de vrais appareils (le simulateur iOS n'a pas de micro réel).
