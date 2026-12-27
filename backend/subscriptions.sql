-- À appliquer après schema.sql et access.sql. Les anciens liens gardent leur durée.
begin;
create table if not exists proversets.pass_orders (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references proversets.accounts(id) on delete cascade,
  tier int not null check (tier in (1,2)),
  operation text not null check (operation in ('new','renew','keep','restart')),
  amount int not null check (amount>0), credit int not null default 0 check(credit>=0),
  created_at timestamptz not null default now(),
  valid_until timestamptz not null,
  prior uuid, prior_end timestamptz,
  approved_by uuid references proversets.accounts(id) on delete set null,
  approved_at timestamptz, link_hash bytea unique,
  activated_at timestamptz, begins timestamptz, ends timestamptz
);
alter table proversets.pass_orders drop constraint if exists pass_orders_operation_check, drop constraint if exists pass_orders_amount_check;
alter table proversets.pass_orders add constraint pass_orders_operation_check check(operation in ('new','renew','keep','restart','gift')),
 add constraint pass_orders_amount_check check((operation='gift' and amount=0 and credit=0) or (operation<>'gift' and amount>0));
create index if not exists pv_pass_account on proversets.pass_orders(account_id,activated_at desc);
revoke all on proversets.pass_orders from public,anon,authenticated;
grant select,insert,update on proversets.pass_orders to service_role;

create table if not exists proversets.group_readings (
  link_id uuid primary key references proversets.links on delete cascade,
  book int not null check(book between 1 and 66),
  first_chapter int not null, last_chapter int not null,
  first_day date not null, last_day date not null,
  check(first_chapter between 1 and last_chapter and last_chapter<=150 and last_day>=first_day)
);
revoke all on proversets.group_readings from public,anon,authenticated;
grant select,insert,update on proversets.group_readings to service_role;

-- Les jours sont calculés dans un seul fuseau, sans changement d’heure.
create or replace function public.pv_subscription(action text,input jsonb,session_token text)
returns jsonb language plpgsql security invoker set search_path='' set timezone='UTC' as $$
declare
  actor uuid; customer uuid; issuer boolean; tm timestamptz:=now();
  req proversets.pass_orders%rowtype; prev proversets.pass_orders%rowtype;
  active_pass proversets.pass_orders%rowtype; queued boolean;
  current_tier int:=0; desired int; op text; secret text; ledger jsonb; cutoff timestamptz;
  grp uuid; host_id uuid; plan proversets.group_readings%rowtype;
  fraction numeric; price int; rebate int:=0; token_hash_value bytea;
begin
  select s.account_id into actor from proversets.sessions s where s.expires_at>tm
    and s.token_hash=extensions.digest(session_token,'sha256');
  if actor is null then return jsonb_build_object('error','Connecte-toi à ton compte.','code','AUTH'); end if;
  customer:=actor;
  issuer:=exists(select 1 from proversets.access_issuers i where i.account_id=actor);
  if action in ('pass_lookup','pass_confirm') then
    if not issuer then return jsonb_build_object('error','Action réservée au gestionnaire.'); end if;
    if coalesce(input->>'id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return jsonb_build_object('error','Référence de commande incorrecte.'); end if;
    select o.account_id into customer from proversets.pass_orders o where o.id=(input->>'id')::uuid;
    if customer is null or customer=actor then return jsonb_build_object('error','Commande introuvable ou non autorisée.'); end if;
  end if;
  perform 1 from proversets.accounts a where a.id=customer for update;
  select o.* into prev from proversets.pass_orders o where o.account_id=customer and activated_at is not null
    order by o.ends desc,o.activated_at desc limit 1;
  select o.* into active_pass from proversets.pass_orders o where o.account_id=customer and o.activated_at is not null
    and o.begins<=tm and o.ends>tm order by o.activated_at desc limit 1;
  current_tier:=coalesce(active_pass.tier,0);
  queued:=exists(select 1 from proversets.pass_orders where account_id=customer and operation='gift' and ends>tm);
  if action='pass_status' then
    select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'tier',o.tier,'op',o.operation,'cost',o.amount,'credit',o.credit,
      'paid',o.approved_at,'expiredLink',coalesce(o.operation='keep' and o.activated_at is null and o.prior_end<=tm,false),'at',o.activated_at,'from',o.begins,'end',o.ends) order by o.approved_at desc),'[]'::jsonb)
    into ledger from proversets.pass_orders o where o.account_id=customer and o.approved_at is not null;
    return jsonb_build_object('tier',current_tier,'history',ledger,'issuer',issuer,'today',tm::date);
  end if;
  if action in ('pass_plan','pass_plan_save') then
    begin
      grp:=(input->>'id')::uuid;
      select l.owner into host_id from proversets.links l where l.id=grp and l.kind='group' and l.closed_at is null;
      if host_id is null or (host_id<>actor and (action='pass_plan_save' or not exists(
        select 1 from proversets.members m where m.link_id=grp and m.account_id=actor))) then
        return jsonb_build_object('error','Ce groupe est privé.');end if;
      if host_id=actor and current_tier<>2 then return jsonb_build_object('error','Pass Pro+ requis.');end if;
      if action='pass_plan_save' then
        insert into proversets.group_readings values(grp,(input->>'book')::int,(input->>'first')::int,
          (input->>'last')::int,(input->>'start')::date,(input->>'end')::date)
        on conflict(link_id) do update set book=excluded.book,first_chapter=excluded.first_chapter,
          last_chapter=excluded.last_chapter,first_day=excluded.first_day,last_day=excluded.last_day;
      end if;
      select * into plan from proversets.group_readings where link_id=grp;
      if not found then return jsonb_build_object('plan',null);end if;
      select jsonb_object_agg(v.id,v.n) into ledger from (
        select m.account_id as id,count(distinct p.reference) as n from proversets.members m
        left join proversets.progress p on p.account_id=m.account_id and p.kind='reading'
          and p.happened_at>=greatest(m.joined_at,plan.first_day::timestamptz) and p.happened_at<plan.last_day+1
          and p.reference in (select plan.book::text||'.'||n from generate_series(plan.first_chapter,plan.last_chapter) n)
        where m.link_id=grp and (actor=host_id or m.account_id=actor) group by m.account_id
      ) v;
      return jsonb_build_object('plan',to_jsonb(plan),'counts',coalesce(ledger,'{}'::jsonb));
    exception when data_exception or integrity_constraint_violation then
      return jsonb_build_object('error','Vérifie les dates et les chapitres du plan.');
    end;
  end if;
  if action='pass_guard' then
    -- Le membre garde son accès individuel. Le tableau complet appartient au responsable.
    if input->>'operation'='group' and exists(select 1 from proversets.links l
      where l.id=(input->>'id')::uuid and l.owner<>actor and l.kind='group') then
      return jsonb_build_object('ok',true);
    end if;
    if current_tier < (case when input->>'level'='2' then 2 else 1 end) then
      return jsonb_build_object('error','Cette fonctionnalité nécessite un pass actif.'); end if;
    return jsonb_build_object('ok',true);
  end if;
  if action='pass_order' then
    if exists(select 1 from proversets.pass_orders where account_id=actor and approved_at is not null and activated_at is null
      and (operation<>'keep' or prior_end>tm)) then
      return jsonb_build_object('error','Tu as déjà un pass payé. Active le lien reçu avant de commander.');end if;
    desired:=case input->>'tier' when '1' then 1 when '2' then 2 else 0 end;
    if desired=0 or desired<current_tier then return jsonb_build_object('error','Pass incompatible avec ton abonnement actuel.'); end if;
    op:=case when current_tier=0 then 'new' when current_tier=desired then 'renew' when input->>'op'='restart' then 'restart' else 'keep' end;
    if queued and (active_pass.operation='gift' or op='restart') then op:='renew';end if;
    price:=case desired when 1 then 200 else 500 end;
    cutoff:=tm+interval '24 hours';
    if current_tier>0 then cutoff:=least(cutoff,active_pass.ends);end if;
    if op in ('keep','restart') then
      -- Les prolongations déjà réglées sont prises en compte une seule fois.
      select sum((o.ends::date-greatest(tm::date,o.begins::date))::numeric/
        greatest(1,o.ends::date-o.begins::date)) into fraction from proversets.pass_orders o
        where o.account_id=customer and o.tier=1 and o.operation<>'gift' and o.activated_at is not null and o.ends>tm
          and (not queued or o.ends<=active_pass.ends);
      if op='restart' and prev.ends>tm+interval '15 months' then
        return jsonb_build_object('error','Garde ton échéance pour préserver les mois déjà payés.'); end if;
      rebate:=round(200*fraction);
      price:=case when op='keep' then greatest(1,round(300*fraction)) else 500-rebate end;
    end if;
    select o.* into req from proversets.pass_orders o where o.account_id=customer
      and o.prior is not distinct from prev.id and o.operation=op and o.tier=desired and o.amount=price
      and o.credit=rebate and o.valid_until>tm and o.approved_at is null order by o.created_at desc limit 1;
    if not found then
      insert into proversets.pass_orders(account_id,tier,operation,amount,credit,valid_until,prior,prior_end)
       values(customer,desired,op,price,rebate,cutoff,prev.id,case when op='keep' and queued then active_pass.ends else prev.ends end) returning * into req;
    end if;
    return jsonb_build_object('id',req.id,'cost',price,'credit',rebate,'op',op,'tier',desired,'validUntil',req.valid_until,
      'until',case op when 'keep' then req.prior_end when 'renew' then prev.ends+interval '15 months' else tm+interval '15 months' end);
  end if;
  if action in ('pass_lookup','pass_confirm') then
    select o.* into req from proversets.pass_orders o where o.id=(input->>'id')::uuid for update;
    if req.activated_at is not null then return jsonb_build_object('error','Ce pass a déjà été activé.');end if;
    if req.operation='keep' and req.prior_end<=tm then return jsonb_build_object('error','Échéance dépassée. Vérifier le règlement avec le bénéficiaire.');end if;
    if req.approved_at is null and (req.valid_until<=tm or prev.id is distinct from req.prior) then
      return jsonb_build_object('error','Devis expiré. Demande une nouvelle commande avant tout paiement.');end if;
    if action='pass_lookup' then
      return jsonb_build_object('pseudo',(select a.pseudo from proversets.accounts a where a.id=customer),
        'tier',req.tier,'cost',req.amount,'op',req.operation,'approved',req.approved_at is not null);
    end if;
    if exists(select 1 from proversets.pass_orders o where o.account_id=customer and o.id<>req.id
      and o.approved_at is not null and o.activated_at is null and (o.operation<>'keep' or o.prior_end>tm)) then
      return jsonb_build_object('error','Un pass réglé reste à activer.');end if;
    secret:=encode(extensions.gen_random_bytes(32),'hex');
    update proversets.pass_orders set approved_at=coalesce(approved_at,tm),approved_by=coalesce(approved_by,actor),
      link_hash=extensions.digest(secret,'sha256') where id=req.id;
    return jsonb_build_object('token',secret);
  end if;
  if action not in ('pass_preview','pass_redeem') then return jsonb_build_object('error','Action inconnue.');end if;
  token_hash_value:=extensions.digest(input->>'token','sha256');
  select o.* into req from proversets.pass_orders o where o.account_id=actor and o.link_hash=token_hash_value and o.approved_at is not null for update;
  if not found then return jsonb_build_object('error','Lien invalide ou réservé à un autre compte.');end if;
  if req.activated_at is not null then return jsonb_build_object('until',req.ends,'start',req.begins,'tier',req.tier,'activated',true,'already',true);end if;
  if prev.id is distinct from req.prior then return jsonb_build_object('error','Abonnement modifié. Contacte le gestionnaire.');end if;
  req.begins:=case when req.operation='renew' then greatest(tm,prev.ends) else tm end;
  req.ends:=case when req.operation='keep' then req.prior_end else req.begins+interval '15 months' end;
  if req.ends<=tm then return jsonb_build_object('error','Échéance dépassée. Contacte le gestionnaire avec le numéro de commande.');end if;
  if action='pass_redeem' then
    update proversets.pass_orders set activated_at=tm,begins=req.begins,ends=req.ends where id=req.id;
    -- Compatibilité avec la synchronisation du lecteur et les anciens bilans.
    update proversets.accounts set premium_until=greatest(premium_until,req.ends) where id=actor;
  end if;
  return jsonb_build_object('until',req.ends,'start',req.begins,'tier',req.tier,'cost',req.amount,'activated',action='pass_redeem');
end $$;
revoke all on function public.pv_subscription(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.pv_subscription(text,jsonb,text) to service_role;
notify pgrst,'reload schema';
commit;
