-- Cartes de quinze mois. À appliquer après subscriptions.sql.
begin;
create table if not exists proversets.gift_orders(
 id uuid primary key default gen_random_uuid(), owner uuid references proversets.accounts on delete set null,
 request_id uuid not null, tier int not null check(tier in(1,2)), quantity int not null check(quantity between 1 and 60),
 style int not null check(style between 0 and 2), caption text not null, note text not null,
 reserved uuid references proversets.accounts on delete set null, restricted boolean not null default false,
 amount int not null, reason text, created timestamptz not null default now(),
 confirmed timestamptz, issuer uuid references proversets.accounts on delete set null, cancelled timestamptz,
 unique(owner,request_id)
);
create table if not exists proversets.gift_cards(
 id uuid primary key default gen_random_uuid(), parent uuid not null references proversets.gift_orders,
 position int not null, secret text, fingerprint bytea not null unique, sent timestamptz,
 recipient uuid references proversets.accounts on delete set null, activated timestamptz, starts timestamptz, ends timestamptz,
 thanks text, unique(parent,position)
);
create index if not exists pv_gift_owner on proversets.gift_orders(owner,created desc);
create index if not exists pv_gift_recipient on proversets.gift_cards(recipient);
revoke all on proversets.gift_orders,proversets.gift_cards from public,anon,authenticated;
grant select,insert,update on proversets.gift_orders,proversets.gift_cards to service_role;

create or replace function public.pv_gifts(action text,input jsonb,session_token text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 actor uuid; admin boolean; target uuid; offer int; qty int; amount_due int; already boolean;
 ord proversets.gift_orders%rowtype; card proversets.gift_cards%rowtype;
 raw text; at_time timestamptz:=now(); first_day timestamptz; last_day timestamptz; i int;
 result jsonb; restricted_to text:=btrim(coalesce(input->>'reserve',''));
begin
 select s.account_id into actor from proversets.sessions s where s.token_hash=extensions.digest(session_token,'sha256') and s.expires_at>at_time;
 if actor is null and action<>'gift_preview' then return jsonb_build_object('error','Connecte-toi pour continuer.','code','AUTH');end if;
 admin:=exists(select 1 from proversets.access_issuers where account_id=actor);
 if action='gift_list' then
   select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'tier',o.tier,'quantity',o.quantity,'style',o.style,
      'caption',o.caption,'note',o.note,'amount',o.amount,'created',o.created,'confirmed',o.confirmed,'cancelled',o.cancelled,
      'reserve',(select pseudo from proversets.accounts where id=o.reserved),
      'cards',(select jsonb_agg(jsonb_build_object('id',c.id,'number',c.position,'token',c.secret,'sent',c.sent,
        'activated',c.activated,'thanks',c.thanks) order by c.position) from proversets.gift_cards c where c.parent=o.id))
      order by o.created desc),'[]'::jsonb) into result from proversets.gift_orders o where o.owner=actor;
   return jsonb_build_object('orders',result,'admin',admin);
 end if;
 if action in ('gift_order','gift_grant') then
   if action='gift_grant' and (not admin or length(btrim(coalesce(input->>'reason',''))) not between 1 and 160) then
     return jsonb_build_object('error','Don réservé à l’administrateur avec un motif obligatoire.');end if;
   offer:=(input->>'tier')::int; qty:=(input->>'quantity')::int;
   if coalesce(offer,0) not in (1,2) or coalesce(qty,0) not between 1 and 60 or length(input->>'note')>180 or length(input->>'caption')>24
     then return jsonb_build_object('error','Vérifie le pass, la quantité et les textes.');end if;
   if restricted_to<>'' then
     select id into target from proversets.accounts where pseudo_key=lower(restricted_to);
     if target is null or target=actor or qty<>1 then return jsonb_build_object('error','Choisis un autre pseudo existant et une seule carte.');end if;
   end if;
   amount_due:=case when action='gift_grant' then 0 when offer=1 then 200*qty else 500*qty end;
   insert into proversets.gift_orders(owner,request_id,tier,quantity,style,caption,note,reserved,restricted,amount,reason)
   values(actor,(input->>'request')::uuid,offer,qty,(input->>'style')::int,coalesce(input->>'caption',''),coalesce(input->>'note',''),
     target,target is not null,amount_due,case when action='gift_grant' then btrim(input->>'reason') end)
   on conflict(owner,request_id) do nothing returning * into ord;
   if not found then
     select * into ord from proversets.gift_orders where owner=actor and request_id=(input->>'request')::uuid;
     return jsonb_build_object('id',ord.id,'amount',ord.amount,'confirmed',ord.confirmed);
   end if;
   if action='gift_order' then return jsonb_build_object('id',ord.id,'amount',ord.amount);end if;
 elsif action in ('gift_lookup','gift_confirm','gift_cancel') then
   select * into ord from proversets.gift_orders where id=(input->>'id')::uuid for update;
   if not found or ord.cancelled is not null or ord.confirmed is not null or ord.owner is null then
      return jsonb_build_object('error','Commande inexistante ou déjà traitée.');end if;
   if action='gift_cancel' and ord.owner=actor then
     update proversets.gift_orders set cancelled=at_time where id=ord.id;
     return jsonb_build_object('ok',true);
   end if;
   if not admin or actor=ord.owner or action='gift_cancel' then return jsonb_build_object('error','Validation non autorisée.');end if;
   if action='gift_lookup' then
     return jsonb_build_object('pseudo',(select pseudo from proversets.accounts where id=ord.owner),'quantity',ord.quantity,'tier',ord.tier,'amount',ord.amount);
   end if;
 end if;
 if action in ('gift_grant','gift_confirm') then
   update proversets.gift_orders set confirmed=at_time,issuer=actor where id=ord.id;
   for i in 1..ord.quantity loop
     raw:=encode(extensions.gen_random_bytes(32),'hex');
     insert into proversets.gift_cards(parent,position,secret,fingerprint) values(ord.id,i,raw,extensions.digest(raw,'sha256'));
   end loop;
   return jsonb_build_object('id',ord.id,'amount',ord.amount,'confirmed',at_time);
 end if;
 if action in ('gift_sent','gift_replace') then
   select c.* into card from proversets.gift_cards c join proversets.gift_orders o on o.id=c.parent
     where c.id=(input->>'id')::uuid and o.owner=actor and c.activated is null for update of c;
   if not found then return jsonb_build_object('error','Carte indisponible.');end if;
   if action='gift_replace' then
     raw:=encode(extensions.gen_random_bytes(32),'hex');
     update proversets.gift_cards set sent=null,secret=raw,fingerprint=extensions.digest(raw,'sha256') where id=card.id;
   else update proversets.gift_cards set sent=at_time where id=card.id;end if;
   return jsonb_build_object('ok',true);
 end if;
 if action not in ('gift_preview','gift_redeem','gift_thanks') then return jsonb_build_object('error','Opération inconnue.');end if;
 if action='gift_redeem' then perform 1 from proversets.accounts where id=actor for update;end if;
 select * into card from proversets.gift_cards where fingerprint=extensions.digest(input->>'token','sha256') for update;
 if not found then return jsonb_build_object('error','Ce lien est invalide ou a été remplacé.');end if;
 select * into strict ord from proversets.gift_orders where id=card.parent;
 already:=card.activated is not null;
 if action='gift_preview' and already and actor is null then
   return jsonb_build_object('used',true);
 end if;
 if action='gift_preview' and not already and ord.restricted and actor is distinct from ord.owner and actor is distinct from ord.reserved then
   if actor is null then return jsonb_build_object('restricted',true);end if;
   return jsonb_build_object('unavailable',true);
 end if;
 if action='gift_redeem' and input ? 'recipient' and (input->>'recipient') is distinct from actor::text then
   return jsonb_build_object('error','Le compte a changé. Rouvre le lien.');
 end if;
 if card.activated is not null and (actor is null or card.recipient is distinct from actor) then
   return jsonb_build_object('error','Ce cadeau a déjà été activé.');end if;
 if action='gift_thanks' then
   if actor is distinct from card.recipient or length(btrim(coalesce(input->>'text',''))) not between 1 and 180 then
     return jsonb_build_object('error','Remerciement indisponible.');end if;
   update proversets.gift_cards set thanks=btrim(input->>'text') where id=card.id and thanks is null;
   return jsonb_build_object('ok',true);
 end if;
 if card.activated is null then
   select greatest(at_time,max(ends)) into first_day from proversets.pass_orders where account_id=actor and activated_at is not null;
   last_day:=first_day+interval '15 months';
   if action='gift_redeem' then
     if actor=ord.owner or (ord.restricted and actor is distinct from ord.reserved) then return jsonb_build_object('error','Ce cadeau est réservé à un autre compte.');end if;
     if exists(select 1 from proversets.pass_orders where account_id=actor and approved_at is not null and activated_at is null
       and (operation<>'keep' or prior_end>at_time)) then return jsonb_build_object('error','Active d’abord le pass déjà réglé.');end if;
     insert into proversets.pass_orders(account_id,tier,operation,amount,valid_until,approved_by,approved_at,activated_at,begins,ends)
       values(actor,ord.tier,'gift',0,last_day,ord.issuer,at_time,at_time,first_day,last_day);
     update proversets.accounts set premium_until=greatest(premium_until,last_day) where id=actor;
     update proversets.gift_cards set activated=at_time,recipient=actor,secret=null,starts=first_day,ends=last_day where id=card.id;
     card.activated:=at_time;
   end if;
 else first_day:=card.starts;last_day:=card.ends;end if;
 return jsonb_build_object('sender',case when ord.amount=0 then 'L’équipe Pro Versets+' else coalesce((select pseudo from proversets.accounts where id=ord.owner),'Un proche') end,
   'tier',ord.tier,'style',ord.style,'caption',ord.caption,'note',ord.note,'activated',card.activated,'thanks',card.thanks,
   'already',already,'mine',coalesce(ord.owner=actor,false),'restricted',ord.restricted,'start',first_day,'end',last_day);
exception when data_exception or integrity_constraint_violation then
 return jsonb_build_object('error','Données de carte invalides.');
end $$;
revoke all on function public.pv_gifts(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.pv_gifts(text,jsonb,text) to service_role;
notify pgrst,'reload schema';
commit;
