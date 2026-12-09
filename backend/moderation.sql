-- Suppression du compte par l’utilisateur et signalement des contenus (App Store 5.1.1(v) et 1.2).
-- Rejouable : « if not exists » et « create or replace ».
begin;

create table if not exists proversets.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references proversets.accounts on delete set null,
  link_id uuid references proversets.links on delete set null,
  target text not null check (target in ('message','title','thanks','goal')),
  reported_account uuid references proversets.accounts on delete set null,
  reported_pseudo text not null default '',
  excerpt text not null default '',
  reason text not null check (reason in ('inapproprie','harcelement','spam','autre')),
  details text not null default '',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution text check (resolution in ('rejete','retire','banni'))
);
create index if not exists pv_reports_open on proversets.reports(created_at desc) where resolved_at is null;
create unique index if not exists pv_reports_once on proversets.reports(reporter,link_id,target,reported_account)
  where resolved_at is null and reporter is not null;
alter table proversets.reports enable row level security;
revoke all on proversets.reports from public, anon, authenticated;
grant select, insert, update, delete on proversets.reports to service_role;

create or replace function public.pv_moderation(action text, input jsonb, session_token text, request_source text)
returns jsonb language plpgsql volatile security invoker set search_path = '' as $$
declare
  me proversets.accounts%rowtype;
  link proversets.links%rowtype;
  report proversets.reports%rowtype;
  key uuid; who uuid; who_name text; part text; why text; quote text; tries int;
  now_at timestamptz := clock_timestamp();
  moderator boolean := false;
begin
  if coalesce(session_token,'') ~ '^[0-9a-f]{64}$' then
    select a.* into me from proversets.sessions s join proversets.accounts a on a.id=s.account_id
    where s.token_hash=extensions.digest(session_token,'sha256') and s.expires_at>now_at;
  end if;
  moderator := me.id is not null and exists(select 1 from proversets.access_issuers i where i.account_id=me.id);

  if action='report' then
    part := input->>'target'; why := input->>'reason';
    if part is null or part not in ('message','title','thanks','goal') or why is null or why not in ('inapproprie','harcelement','spam','autre') then
      return jsonb_build_object('error','Choisissez un motif de signalement.');
    end if;
    if coalesce(input->>'id','') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then key := (input->>'id')::uuid; end if;
    select * into link from proversets.links where id=key;
    if link.id is null then return jsonb_build_object('error','Ce contenu est introuvable.'); end if;
    -- 20 signalements par heure et par compte (ou par adresse sans compte).
    delete from proversets.auth_limits where since < now_at - interval '2 days';
    insert into proversets.auth_limits(bucket,since,attempts)
    values('report:' || coalesce(me.id::text, coalesce(request_source,'?')),now_at,1)
    on conflict(bucket) do update set attempts=case when auth_limits.since < now_at - interval '1 hour' then 1 else auth_limits.attempts+1 end,
      since=case when auth_limits.since < now_at - interval '1 hour' then now_at else auth_limits.since end
    returning attempts into tries;
    if tries > 20 then return jsonb_build_object('error','Trop de signalements. Réessayez plus tard.'); end if;

    if part='thanks' then
      select m.account_id into who from proversets.members m where m.link_id=link.id order by m.joined_at limit 1;
      quote := coalesce(link.data->>'thanks','');
    elsif part='goal' then
      -- L’objectif est écrit par le responsable du groupe et lu par le membre qui signale.
      who := link.owner;
      select g.title into quote from proversets.goals g where g.link_id=link.id and g.account_id=me.id;
      if quote is null then return jsonb_build_object('error','Ce contenu est introuvable.'); end if;
    else
      who := link.owner;
      quote := case when part='title' then link.title
        when link.kind='quote' then coalesce(link.data->>'text', link.message) else link.message end;
    end if;
    select a.pseudo into who_name from proversets.accounts a where a.id=who;
    insert into proversets.reports(reporter,link_id,target,reported_account,reported_pseudo,excerpt,reason,details)
    values(me.id,link.id,part,who,coalesce(who_name,''),left(coalesce(quote,''),600),why,left(btrim(coalesce(input->>'details','')),500))
    on conflict do nothing;
    return jsonb_build_object('ok',true);
  end if;

  if me.id is null then return jsonb_build_object('error','Connectez-vous pour continuer.','code','AUTH'); end if;

  if action='delete_account' then
    if extensions.crypt(coalesce(input->>'password',''),me.password_hash) is distinct from me.password_hash then
      return jsonb_build_object('error','Mot de passe incorrect.');
    end if;
    -- La suppression du compte efface en cascade sessions, liens, adhésions, progression, objectifs,
    -- lecture, réponses, passes reçus et salles Kids.
    delete from proversets.accounts where id=me.id;
    return jsonb_build_object('ok',true,'deleted',true);
  end if;

  if not moderator then return jsonb_build_object('error','Accès réservé à la modération.'); end if;

  if action='reports_list' then
    return jsonb_build_object('reports',coalesce((
      select jsonb_agg(jsonb_build_object('id',r.id,'link',r.link_id,'target',r.target,'pseudo',r.reported_pseudo,
        'account',r.reported_account,'excerpt',r.excerpt,'reason',r.reason,'details',r.details,'at',r.created_at,
        'reporter',(select a.pseudo from proversets.accounts a where a.id=r.reporter),
        'count',(select count(*) from proversets.reports o where o.link_id=r.link_id and o.target=r.target and o.resolved_at is null))
        order by r.created_at desc)
      from proversets.reports r where r.resolved_at is null),'[]'::jsonb));
  end if;

  if action='report_resolve' then
    if coalesce(input->>'id','') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then key := (input->>'id')::uuid; end if;
    select * into report from proversets.reports where id=key and resolved_at is null;
    if report.id is null then return jsonb_build_object('error','Signalement introuvable ou déjà traité.'); end if;
    why := input->>'decision';
    if why is null or why not in ('rejete','retire','banni') then return jsonb_build_object('error','Choisissez une décision.'); end if;
    if why in ('retire','banni') and report.link_id is not null then
      if report.target='message' then
        update proversets.links set message='', data=case when kind='quote' then data - 'text' else data end where id=report.link_id;
      elsif report.target='title' then
        update proversets.links set title='Contenu retiré', closed_at=coalesce(closed_at,now_at) where id=report.link_id;
      elsif report.target='thanks' then
        update proversets.links set data=data - 'thanks' where id=report.link_id;
      elsif report.target='goal' then
        delete from proversets.goals where link_id=report.link_id and account_id=report.reporter;
      end if;
    end if;
    update proversets.reports set resolved_at=now_at, resolution=why
    where resolved_at is null and (id=report.id or (link_id=report.link_id and target=report.target));
    if why='banni' and report.reported_account is not null and report.reported_account<>me.id then
      delete from proversets.accounts where id=report.reported_account;
    end if;
    return jsonb_build_object('ok',true);
  end if;

  return jsonb_build_object('error','Action indisponible.');
exception when invalid_text_representation then
  return jsonb_build_object('error','Vérifiez les informations saisies.');
end;
$$;
revoke all on function public.pv_moderation(text,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.pv_moderation(text,jsonb,text,text) to service_role;
commit;
