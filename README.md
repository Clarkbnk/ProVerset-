# Pro Versets+

Application de lecture, d’entraînement et de mémorisation biblique. Elle réunit le lecteur Louis Segond 1910, la feuille de route d’apprentissage, le Parcours des 12 tribus et les défis.

## Démarrer en local

```sh
node app/server.mjs 5183
```

Ouvrir `http://127.0.0.1:5183`. Le serveur local ne nécessite aucune installation de dépendances. Les défis à distance et les autres services en ligne nécessitent leur configuration Supabase.

## Contenu

- `app/` contient l’application web, le lecteur compilé, le corpus et les tests.
- `backend/` contient le code du service Supabase, son schéma et les données de jeu générées.
- `reader/` contient l’intégration du lecteur biblique. Sa compilation s’appuie sur le kit source JYO externe, dont le chemin peut être configuré avec `PV_JYO_KITS`.
- `game-studio/` contient les sources des décors, emblèmes et animations utilisés pour la production visuelle.

## Vérifier

```sh
node app/tools/test.mjs
node app/tools/test-study.mjs
```
