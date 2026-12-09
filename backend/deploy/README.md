# Backend PRO VERSETS+ auto-hébergé

Remplace le projet Supabase. Point d'accès public : **https://jyo.mars-hitech.com/pv-api/**
(serveur 194.163.139.39, dossier `/opt/docker/proversets`).

| Service | Rôle |
| --- | --- |
| `gateway` | `../index.ts` inchangé (Deno), publié sur `127.0.0.1:7080` |
| `proxy` | recrée le chemin `/rest/v1` de Supabase devant PostgREST |
| `rest` | PostgREST : expose `public.pv_*` au rôle `service_role` (clé JWT) |
| `db` | PostgreSQL 17, volume `proversets_db-data` |

Le nginx de l'hôte gère le HTTPS. Voir le bloc `location /pv-api/` dans `nginx-jyo-location.conf`.

## Installation (déjà faite)

```sh
cd /opt/docker/proversets/deploy
sh scripts/gen-env.sh          # secrets dans .env (600), jamais commités
docker compose up -d
SUPABASE_DB_URL='postgresql://…' sh scripts/migrate-from-supabase.sh   # une seule fois, base vide
```

## Exploitation

```sh
docker compose ps
docker compose logs -f gateway rest
docker compose exec db pg_dump -U postgres proversets > backups/proversets-$(date +%F).sql
```

Après une modification de `index.ts` : `docker compose restart gateway`.
Après une modification des fonctions SQL : les appliquer avec `docker compose exec -T db psql -U postgres -d proversets < fichier.sql`,
puis `docker compose exec db psql -U postgres -d proversets -c "notify pgrst, 'reload schema'"`.
