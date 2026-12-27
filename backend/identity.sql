-- Seule la passerelle vérifie le code OAuth et fournit l'identité Supabase.
begin;
create table if not exists proversets.identities(
 subject uuid primary key, account_id uuid not null references proversets.accounts on delete cascade,
 created_at timestamptz not null default now()
);
create table if not exists proversets.auth_tickets(
 digest bytea primary key, subject uuid not null, expires_at timestamptz not null
);
revoke all on proversets.identities,proversets.auth_tickets from public,anon,authenticated;
grant select,insert,update,delete on proversets.identities,proversets.auth_tickets to service_role;
create or replace function public.pv_identity(action text,input jsonb,session_token text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 principal uuid; uid uuid; actor uuid; raw text; backup text; nick text; acc proversets.accounts%rowtype;
begin
 delete from proversets.auth_tickets where expires_at<=now();
 if action='exchange' then
   principal:=(input->>'subject')::uuid;
   if principal is null then return jsonb_build_object('error','Connexion non vérifiée.');end if;
 elsif action='finish' then
   select subject into principal from proversets.auth_tickets
     where digest=extensions.digest(input->>'ticket','sha256') and expires_at>now() for update;
   if not found then return jsonb_build_object('error','Connexion expirée. Réessaie.');end if;
 else return jsonb_build_object('error','Opération inconnue.');end if;
 perform pg_advisory_xact_lock(hashtextextended(principal::text,0));
 select account_id into uid from proversets.identities where subject=principal;
 if action='exchange' and input->>'link'='true' then
   select account_id into actor from proversets.sessions where token_hash=extensions.digest(session_token,'sha256') and expires_at>now();
   if actor is null then return jsonb_build_object('error','Reconnecte-toi avant l’association.');end if;
   if uid is not null and uid<>actor then return jsonb_build_object('error','Ce compte est déjà associé à un autre profil.');end if;
   insert into proversets.identities(subject,account_id) values(principal,actor) on conflict do nothing;
   return jsonb_build_object('linked',true);
 end if;
 if action='exchange' and uid is null then
   raw:=encode(extensions.gen_random_bytes(32),'hex');
   insert into proversets.auth_tickets values(extensions.digest(raw,'sha256'),principal,now()+interval '10 minutes');
   return jsonb_build_object('ticket',raw);
 end if;
 if action='finish' then
   if uid is not null then return jsonb_build_object('error','Profil associé entre-temps. Reconnecte-toi.');end if;
   nick:=btrim(coalesce(input->>'pseudo',''));
   if nick !~ '^[[:alnum:]_][[:alnum:]_.-]{2,23}$' then return jsonb_build_object('error','Choisis un pseudo de 3 à 24 caractères.');end if;
   backup:=encode(extensions.gen_random_bytes(18),'hex');
   insert into proversets.accounts(pseudo,pseudo_key,password_hash,recovery_hash)
   values(nick,lower(nick),extensions.crypt(encode(extensions.gen_random_bytes(32),'hex'),extensions.gen_salt('bf',11)),extensions.digest(backup,'sha256'))
   on conflict(pseudo_key) do nothing returning id into uid;
   if uid is null then return jsonb_build_object('error','Ce pseudo existe déjà. Connecte-toi par pseudo pour associer ton compte.');end if;
   insert into proversets.identities(subject,account_id) values(principal,uid);
   delete from proversets.auth_tickets where subject=principal;
 end if;
 select * into strict acc from proversets.accounts where id=uid;
 raw:=encode(extensions.gen_random_bytes(32),'hex');
 insert into proversets.sessions(token_hash,account_id) values(extensions.digest(raw,'sha256'),uid);
 return jsonb_build_object('id',uid,'pseudo',acc.pseudo,'token',raw,'recovery',backup,
   'classiqueUntil',acc.classique_until,'premiumUntil',acc.premium_until);
end $$;
revoke all on function public.pv_identity(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.pv_identity(text,jsonb,text) to service_role;
notify pgrst,'reload schema';
commit;
