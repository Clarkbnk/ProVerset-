#!/bin/sh
# Copie la base Supabase (schéma proversets + fonctions public.pv_*) dans la base locale.
# Usage : SUPABASE_DB_URL='postgresql://postgres.<ref>:<mot de passe>@<hôte>:5432/postgres' scripts/migrate-from-supabase.sh
# La base locale doit être vide de données proversets (premier déploiement).
set -eu
cd "$(dirname "$0")/.."
: "${SUPABASE_DB_URL:?SUPABASE_DB_URL manquant}"
dump=backups/supabase-$(date +%Y%m%d-%H%M%S).sql
mkdir -p backups && chmod 700 backups

echo "1/4 Export du schéma proversets et des fonctions public.pv_* depuis Supabase…"
docker run --rm -e PGURL="$SUPABASE_DB_URL" postgres:17-alpine \
  sh -c 'pg_dump "$PGURL" --no-owner --no-privileges --schema=proversets' > "$dump"
docker run --rm -i -e PGURL="$SUPABASE_DB_URL" postgres:17-alpine \
  sh -c 'psql "$PGURL" -v ON_ERROR_STOP=1 -At -f -' >> "$dump" <<'SQL'
select pg_get_functiondef(p.oid) || ';'
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname like 'pv\_%';
SQL
chmod 600 "$dump"
echo "   $(wc -c < "$dump") octets → $dump"

echo "2/4 Import dans la base locale…"
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d proversets < "$dump"

echo "3/4 Droits du rôle service_role (comme sur Supabase)…"
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d proversets <<'SQL'
revoke all on schema proversets from public, anon, authenticated;
grant usage on schema proversets to service_role;
grant select, insert, update, delete on all tables in schema proversets to service_role;
grant usage, select on all sequences in schema proversets to service_role;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'public' and p.proname like 'pv\_%') or n.nspname = 'proversets' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop; end $$;
notify pgrst, 'reload schema';
SQL

echo "4/4 Contrôle…"
docker compose exec -T db psql -U postgres -d proversets -At -c \
  "select 'comptes: ' || count(*) from proversets.accounts union all
   select 'fonctions pv_*: ' || string_agg(proname, ', ' order by proname) from pg_proc where proname like 'pv\_%'"
