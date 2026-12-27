begin;

create table if not exists proversets.access_issuers (
  account_id uuid primary key references proversets.accounts(id) on delete cascade
);

create table if not exists proversets.access_passes (
  link_hash bytea primary key,
  issuer uuid references proversets.accounts(id) on delete set null,
  recipient uuid not null references proversets.accounts(id) on delete cascade,
  tier text not null check (tier in ('classique', 'premium')),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  redeemed_at timestamptz,
  access_until timestamptz
);
revoke all on proversets.access_issuers, proversets.access_passes from public, anon, authenticated;
grant select on proversets.access_issuers to service_role;
grant select, insert, update on proversets.access_passes to service_role;

create or replace function public.pv_access(action text, input jsonb, session_token text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actor_id uuid;
  recipient_id uuid;
  pass proversets.access_passes%rowtype;
  token text;
  offer text;
  until_at timestamptz;
  now_at timestamptz := now();
begin
  if session_token ~ '^[0-9a-f]{64}$' then
    select s.account_id into actor_id from proversets.sessions s
    where s.expires_at>now_at and s.token_hash=extensions.digest(session_token,'sha256');
  end if;
  if action='access_manager' or action='access_issue' then
    if not exists(select 1 from proversets.access_issuers issuers where issuers.account_id=actor_id) then
      if action='access_manager' then return jsonb_build_object('canIssue',false); end if;
      return jsonb_build_object('error','Émission réservée au gestionnaire des accès.','code','AUTH');
    end if;
    if action='access_manager' then return jsonb_build_object('canIssue',true); end if;
    offer := input->>'tier';
    if (offer is null or offer not in ('classique','premium')) then
      return jsonb_build_object('error','Choisis le type d’accès.');
    end if;
    select a.id into recipient_id from proversets.accounts a
    where a.pseudo_key=lower(btrim(coalesce(input->>'pseudo','')));
    if recipient_id is null or recipient_id=actor_id then
      return jsonb_build_object('error','Indique le pseudo du compte destinataire.');
    end if;
    token := encode(extensions.gen_random_bytes(32),'hex');
    insert into proversets.access_passes(link_hash,issuer,recipient,tier)
    values(extensions.digest(token,'sha256'),actor_id,recipient_id,offer);
    return jsonb_build_object('token',token);
  end if;

  token := input->>'token';
  if token is null or token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('error','Lien d’accès invalide.'); end if;
  if action='access_preview' then
    select l.* into pass from proversets.access_passes l where l.link_hash=extensions.digest(token,'sha256');
    if not found or (pass.redeemed_at is null and pass.expires_at<=now_at) then
      return jsonb_build_object('error','Ce lien a expiré ou est introuvable.');
    end if;
    return jsonb_build_object('tier',pass.tier,'activated',pass.redeemed_at is not null,
      'until',case when pass.recipient=actor_id then pass.access_until end);
  end if;
  if action<>'access_redeem' then return jsonb_build_object('error','Action inconnue.'); end if;
  if actor_id is null then return jsonb_build_object('error','Connecte-toi au compte prévu.','code','AUTH'); end if;
  select l.* into pass from proversets.access_passes l where l.link_hash=extensions.digest(token,'sha256') for update;
  if not found or pass.recipient<>actor_id then
    return jsonb_build_object('error','Ce lien est réservé au compte destinataire.');
  end if;
  if pass.redeemed_at is not null then return jsonb_build_object('until',pass.access_until,'tier',pass.tier,'already',true); end if;
  if pass.expires_at<=now_at then return jsonb_build_object('error','Ce lien a expiré.'); end if;
  if pass.tier='premium' then
    update proversets.accounts a set premium_until=greatest(a.premium_until,now_at)+interval '18 months'
    where a.id=actor_id returning a.premium_until into until_at;
  else
    update proversets.accounts a set classique_until=greatest(a.classique_until,now_at)+interval '18 months'
    where a.id=actor_id returning a.classique_until into until_at;
  end if;
  update proversets.access_passes l set redeemed_at=now_at,access_until=until_at where l.link_hash=pass.link_hash;
  return jsonb_build_object('until',until_at,'tier',pass.tier);
end
$$;
revoke all on function public.pv_access(text,jsonb,text) from public, anon, authenticated;
grant execute on function public.pv_access(text,jsonb,text) to service_role;
commit;
