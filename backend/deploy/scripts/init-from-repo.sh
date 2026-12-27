#!/bin/sh
# Initialise la base avec le schéma du dépôt (en attendant la copie des données Supabase).
# Rejouable : les scripts SQL utilisent « if not exists », « create or replace » et « on conflict ».
set -eu
cd "$(dirname "$0")/.."
SQL=../sql
psql() { docker compose exec -T db psql -v ON_ERROR_STOP=1 -q -U postgres -d proversets "$@"; }

for f in schema.sql access.sql subscriptions.sql gifts.sql identity.sql kids.sql moderation.sql; do
  echo "→ $f"; psql < "$SQL/$f"
done
for f in "$SQL"/deck.generated.*.sql "$SQL"/kids-deck.generated.sql; do
  echo "→ $(basename "$f")"; psql < "$f"
done

echo "→ pv_dispatch_v2 (relais vers pv_dispatch : la version de Supabase n'est pas dans le dépôt)"
psql <<'SQL'
create or replace function public.pv_dispatch_v2(action text, input jsonb, session_token text, request_source text)
returns jsonb language sql volatile security invoker set search_path = '' as $$
  select public.pv_dispatch(action, input, session_token, request_source)
$$;
revoke all on function public.pv_dispatch_v2(text,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.pv_dispatch_v2(text,jsonb,text,text) to service_role;
notify pgrst, 'reload schema';
SQL

psql -At <<'SQL'
select 'fonctions : ' || string_agg(proname, ', ' order by proname) from pg_proc where proname like 'pv\_%';
select 'questions défis : ' || count(*) from proversets.deck;
select 'banques Kids : ' || count(*) from proversets.kids_banks;
select 'comptes : ' || count(*) from proversets.accounts;
SQL
