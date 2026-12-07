begin;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists proversets;
revoke all on schema proversets from public, anon, authenticated;
grant usage on schema proversets to service_role;

create table if not exists proversets.accounts (
  id uuid primary key default gen_random_uuid(),
  pseudo text not null, pseudo_key text not null unique,
  password_hash text not null, recovery_hash bytea not null,
  created_at timestamptz not null default now(),
  classique_until timestamptz, premium_until timestamptz
);
create table if not exists proversets.sessions (
  token_hash bytea primary key, account_id uuid not null references proversets.accounts on delete cascade,
  expires_at timestamptz not null default (now() + interval '30 days')
);
create index if not exists pv_sessions_account on proversets.sessions(account_id);
create table if not exists proversets.auth_limits (
  bucket text primary key, since timestamptz not null, attempts integer not null
);
create table if not exists proversets.links (
  id uuid primary key default gen_random_uuid(), owner uuid not null references proversets.accounts on delete cascade,
  kind text not null check (kind in ('group','challenge','gift','quote')),
  title text not null, message text not null default '', capacity integer not null check(capacity between 1 and 60),
  starts_at timestamptz, expires_at timestamptz, closed_at timestamptz,
  created_at timestamptz not null default now(), data jsonb not null default '{}'
);
create index if not exists pv_links_owner on proversets.links(owner,kind,created_at desc);
create table if not exists proversets.members (
  link_id uuid references proversets.links on delete cascade, account_id uuid references proversets.accounts on delete cascade,
  joined_at timestamptz not null default now(), primary key(link_id,account_id)
);
create index if not exists pv_members_account on proversets.members(account_id);
create table if not exists proversets.progress (
  account_id uuid references proversets.accounts on delete cascade, event_id text,
  kind text not null check(kind in ('reading','practice','session','mastered')),
  reference text not null default '', happened_at timestamptz not null default now(),
  primary key(account_id,event_id)
);
create index if not exists pv_progress_account_date on proversets.progress(account_id,happened_at desc);
create table if not exists proversets.goals (
  link_id uuid references proversets.links on delete cascade, account_id uuid references proversets.accounts on delete cascade,
  title text not null, updated_at timestamptz not null default now(), primary key(link_id,account_id)
);
create table if not exists proversets.reader_state (
  account_id uuid references proversets.accounts on delete cascade, chapter text,
  content jsonb not null, saved_at timestamptz not null default now(), primary key(account_id,chapter)
);
create table if not exists proversets.deck (
  id text primary key, reference text not null, book text not null, chapter integer not null, verse integer not null,
  content jsonb not null
);
create table if not exists proversets.answers (
  link_id uuid references proversets.links on delete cascade, account_id uuid references proversets.accounts on delete cascade,
  question integer, choice integer not null, points integer not null,
  primary key(link_id,account_id,question)
);

alter table proversets.accounts enable row level security;
alter table proversets.sessions enable row level security;
alter table proversets.auth_limits enable row level security;
alter table proversets.links enable row level security;
alter table proversets.members enable row level security;
alter table proversets.progress enable row level security;
alter table proversets.goals enable row level security;
alter table proversets.reader_state enable row level security;
alter table proversets.deck enable row level security;
alter table proversets.answers enable row level security;
grant select, insert, update, delete on all tables in schema proversets to service_role;

create or replace function public.pv_dispatch(action text, input jsonb, session_token text, request_source text)
returns jsonb language plpgsql volatile security invoker set search_path = '' as $$
declare
  me proversets.accounts%rowtype;
  link proversets.links%rowtype;
  secret text; recovery text; name text; pass text; identity_key text; action_bucket text;
  limit_count int; total int; is_member boolean; now_at timestamptz := clock_timestamp();
  key uuid; target uuid; begins timestamptz; cap int;
  mode text; index_now int; selected int; definition jsonb; q proversets.deck%rowtype;
  question_ids text[]; question_refs text[]; prefer_passage boolean;
  schedule jsonb; slot jsonb; elapsed int; starts_in int; round_count int;
  round_now int; closed_questions int; correction_duration int; phase_now text; ends_at timestamptz;
  answer proversets.answers%rowtype; payload jsonb; records jsonb;
begin
  if char_length(coalesce(session_token,'')) = 64 then
    select a.* into me from proversets.sessions s join proversets.accounts a on a.id=s.account_id
    where s.token_hash=extensions.digest(session_token,'sha256') and s.expires_at>now_at;
  end if;

  if action in ('signup','signin','recover') then
    name := btrim(coalesce(input->>'pseudo','')); pass := coalesce(input->>'password',''); identity_key := lower(name);
    if name !~ '^[[:alnum:]_][[:alnum:]_.-]{2,23}$' or octet_length(pass) not between 10 and 72 then
      return jsonb_build_object('error','Utilisez 3 à 24 caractères pour le pseudo et au moins 10 caractères pour le mot de passe.');
    end if;
    delete from proversets.auth_limits where since < now_at - interval '2 days';
    foreach action_bucket in array array['ip:' || request_source, 'name:' || identity_key] loop
      insert into proversets.auth_limits(bucket,since,attempts) values(action_bucket,now_at,1)
      on conflict(bucket) do update set attempts=case when auth_limits.since < now_at - interval '15 minutes' then 1 else auth_limits.attempts+1 end,
        since=case when auth_limits.since < now_at - interval '15 minutes' then now_at else auth_limits.since end
      returning attempts into limit_count;
      if limit_count > (case when action_bucket like 'ip:%' then 48 else 12 end) then
        return jsonb_build_object('error','Trop de tentatives. Réessayez dans quelques minutes.');
      end if;
    end loop;
    select * into me from proversets.accounts where pseudo_key=identity_key;
    if action='signup' then
      recovery := encode(extensions.gen_random_bytes(18),'hex');
      insert into proversets.accounts(pseudo,pseudo_key,password_hash,recovery_hash)
      values(name,identity_key,extensions.crypt(pass,extensions.gen_salt('bf',11)),extensions.digest(recovery,'sha256'))
      on conflict(pseudo_key) do nothing returning * into me;
      if me.id is null then return jsonb_build_object('error','Ce pseudo est déjà utilisé.'); end if;
    elsif action='recover' then
      if me.id is null or me.recovery_hash is distinct from extensions.digest(lower(btrim(coalesce(input->>'recovery',''))),'sha256') then
        return jsonb_build_object('error','Pseudo ou code de récupération incorrect.');
      end if;
      recovery := encode(extensions.gen_random_bytes(18),'hex');
      update proversets.accounts set password_hash=extensions.crypt(pass,extensions.gen_salt('bf',11)), recovery_hash=extensions.digest(recovery,'sha256')
      where id=me.id and recovery_hash=me.recovery_hash;
      if not found then return jsonb_build_object('error','Le code de récupération a déjà été utilisé.'); end if;
      delete from proversets.sessions where account_id=me.id;
    else
      if me.id is null or extensions.crypt(pass,me.password_hash) is distinct from me.password_hash then
        return jsonb_build_object('error','Pseudo ou mot de passe incorrect.');
      end if;
    end if;
    delete from proversets.sessions where expires_at<=now_at;
    secret := encode(extensions.gen_random_bytes(32),'hex');
    insert into proversets.sessions(token_hash,account_id) values(extensions.digest(secret,'sha256'),me.id);
    return jsonb_build_object('id',me.id,'pseudo',me.pseudo,'token',secret,'recovery',recovery,
      'premiumUntil',me.premium_until,'classiqueUntil',me.classique_until);
  end if;

  if coalesce(input->>'id','') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then key := (input->>'id')::uuid; end if;
  if action in ('preview','join','group','goal','close','challenge','answer','thanks','revoke','leave','remove','reschedule') then
    if action in ('join','close','revoke','reschedule') then
      select * into link from proversets.links where id=key for update;
    else
      select * into link from proversets.links where id=key;
    end if;
    if link.id is null then return jsonb_build_object('error','Ce lien est introuvable.'); end if;
    select count(*)::int, coalesce(bool_or(account_id=me.id),false) into total,is_member from proversets.members where link_id=key;
    if action='preview' then
      select pseudo into name from proversets.accounts where id=link.owner;
      return jsonb_build_object('id',key,'kind',link.kind,'title',link.title,'message',link.message,'owner',name,
        'capacity',link.capacity,'total',total,'member',is_member,'mine',me.id=link.owner,'start',link.starts_at,
        'rounds',case when link.kind='challenge' then coalesce((link.data->>'rounds')::int,1) end,
        'closed',link.closed_at is not null,'expired',coalesce(link.expires_at<=now_at,false),
        'data',case when link.kind in ('quote','gift') then link.data - 'thanks' else '{}'::jsonb end);
    end if;
  end if;
  if me.id is null then return jsonb_build_object('error','Connectez-vous pour continuer.','code','AUTH'); end if;

  case action
    when 'me' then return jsonb_build_object('id',me.id,'pseudo',me.pseudo,'premiumUntil',me.premium_until,'classiqueUntil',me.classique_until,'challengeRounds',3);
    when 'signout' then
      delete from proversets.sessions where token_hash=extensions.digest(session_token,'sha256');
    when 'create' then
      mode := input->>'kind'; name := btrim(coalesce(input->>'title',''));
      if mode not in ('group','challenge','gift','quote') or mode is null or char_length(name) not between 1 and 100 then
        return jsonb_build_object('error','Vérifiez le titre et le type de partage.');
      end if;
      if (select count(*) from proversets.links where owner=me.id and created_at>now_at-interval '1 day') >= 50 then
        return jsonb_build_object('error','Limite quotidienne de créations atteinte.');
      end if;
      cap := case when mode in ('gift','quote') then 1 else coalesce((input->>'capacity')::int,0) end;
      payload := '{}'::jsonb;
      if mode='challenge' then
        begins := (input->>'start')::timestamptz;
        if cap not between 1 and 20 or begins is null or begins < now_at + interval '10 seconds' or begins > now_at + interval '90 days' then
          return jsonb_build_object('error','Choisissez entre 1 et 20 places et une heure de départ future.');
        end if;
        question_ids := '{}'::text[];
        question_refs := '{}'::text[];
        round_count := coalesce((input->>'rounds')::int,2);
        if round_count not between 1 and 3 then return jsonb_build_object('error','Choisissez entre 1 et 3 tours.'); end if;
        schedule := '[]'::jsonb;
        starts_in := 0;
        for position in 1..(5*round_count) loop
          prefer_passage := random() < 0.6;
          select d.* into q from proversets.deck d
            where d.reference <> all(question_refs)
            order by ((right(d.id,5)='-mots') = prefer_passage) desc, random() limit 1;
          if not found then return jsonb_build_object('error','Les questions ne sont pas encore disponibles.'); end if;
          question_ids := array_append(question_ids,q.id);
          question_refs := array_append(question_refs,q.reference);
          correction_duration := case when right(q.id,5)='-mots' then
            greatest(10,ceil(cardinality(regexp_split_to_array(btrim(q.content->>'text'),'\s+'))/1.8)::int+4) else 10 end;
          schedule := schedule || jsonb_build_array(jsonb_build_object('open',starts_in,'answerEnd',starts_in+30,
            'correctionEnd',starts_in+30+correction_duration));
          starts_in := starts_in+30+correction_duration+
            case when position%5=0 and position<5*round_count then 12 else 0 end;
        end loop;
        payload := jsonb_build_object('questions',question_ids,'rounds',round_count,'schedule',schedule);
      elsif mode='group' then
        if cap not between 1 and 60 then return jsonb_build_object('error','Choisissez entre 1 et 60 places.'); end if;
      elsif mode='gift' then
        if coalesce(input->>'offer','') not in ('classique','premium') then return jsonb_build_object('error','Choisissez un pass.'); end if;
        payload := jsonb_build_object('offer',input->>'offer');
      else
        if char_length(coalesce(input->>'text','')) not between 1 and 500 then return jsonb_build_object('error','Sélectionnez un extrait de 500 caractères maximum.'); end if;
        payload := jsonb_strip_nulls(jsonb_build_object('text',input->>'text','book',input->'book','chapter',input->'chapter','verse',input->'verse'));
      end if;
      insert into proversets.links(owner,kind,title,message,capacity,starts_at,expires_at,data)
      values(me.id,mode,name,left(coalesce(input->>'message',''),240),cap,begins,
        case when mode='gift' then now_at+interval '30 days' when mode='challenge' then begins+interval '7 days' end,payload)
      returning id into key;
      return jsonb_build_object('id',key);
    when 'list' then
      select coalesce(jsonb_agg(x order by x.created_at desc),'[]') into records from (
        select l.id,l.kind,l.title,l.starts_at,l.created_at,l.closed_at,l.owner=me.id as mine,
          (select count(*) from proversets.members m where m.link_id=l.id) as total,
          case when l.owner=me.id and l.kind='gift' then l.data->>'thanks' end as thanks
        from proversets.links l left join proversets.members m on m.link_id=l.id and m.account_id=me.id
        where l.owner=me.id or m.account_id=me.id order by l.created_at desc limit 150
      ) x;
      return jsonb_build_object('items',records);
    when 'join' then
      if is_member then return jsonb_build_object('ok',true); end if;
      if link.kind='quote' or (link.kind in ('gift','group') and link.owner=me.id) then
        return jsonb_build_object('error','Ce lien est destiné à une autre personne.');
      end if;
      if link.closed_at is not null or link.expires_at<=now_at or (link.kind='challenge' and link.starts_at<=now_at) then
        return jsonb_build_object('error','Les inscriptions sont fermées ou le lien a expiré.');
      end if;
      if total>=link.capacity then return jsonb_build_object('error','Complet. Toutes les places ont été réservées.','code','FULL'); end if;
      if input->>'accepted' is distinct from 'true' then return jsonb_build_object('error','Acceptez l’invitation pour réserver votre place.'); end if;
      insert into proversets.members(link_id,account_id) values(key,me.id);
      if link.kind='gift' then
        if link.data->>'offer'='premium' then
          update proversets.accounts set premium_until=greatest(premium_until,now_at)+interval '30 days' where id=me.id;
        else
          update proversets.accounts set classique_until=greatest(classique_until,now_at)+interval '1 day' where id=me.id;
        end if;
      end if;
    when 'close', 'revoke' then
      if link.owner<>me.id then return jsonb_build_object('error','Accès réservé au créateur du lien.'); end if;
      if link.kind='gift' and total>0 then return jsonb_build_object('error','Ce pass a déjà été activé.'); end if;
      update proversets.links set closed_at=coalesce(closed_at,now_at) where id=key;
    when 'reschedule' then
      begins := (input->>'start')::timestamptz;
      if link.owner<>me.id or link.kind<>'challenge' or link.starts_at<=now_at or begins is null or
        begins<now_at+interval '10 seconds' or begins>now_at+interval '90 days' then
        return jsonb_build_object('error','Ce défi ne peut pas être reporté à cette date.');
      end if;
      update proversets.links set starts_at=begins,expires_at=begins+interval '7 days' where id=key;
    when 'thanks' then
      if link.kind<>'gift' or not is_member then return jsonb_build_object('error','Ce cadeau ne vous appartient pas.'); end if;
      update proversets.links set data=jsonb_set(data,'{thanks}',to_jsonb(left(coalesce(input->>'message',''),240))) where id=key;
    when 'leave', 'remove' then
      if link.kind<>'group' or (action='remove' and link.owner<>me.id) then return jsonb_build_object('error','Accès refusé.'); end if;
      target := case when action='leave' then me.id else (input->>'target')::uuid end;
      delete from proversets.goals where link_id=key and account_id=target;
      delete from proversets.members where link_id=key and account_id=target;
    when 'activity' then
      if jsonb_typeof(input->'events') is distinct from 'array' or jsonb_array_length(input->'events')>50 then
        return jsonb_build_object('error','Activité invalide.');
      end if;
      insert into proversets.progress(account_id,event_id,kind,reference)
      select me.id,left(event->>'id',100),event->>'kind',left(coalesce(event->>'reference',''),60)
      from jsonb_array_elements(input->'events') event
      where char_length(event->>'id') between 1 and 100 and event->>'kind' in ('reading','practice','session','mastered')
      on conflict(account_id,event_id) do nothing;
    when 'personal' then
      if (me.classique_until is null or me.classique_until<=now_at) and (me.premium_until is null or me.premium_until<=now_at) then
        return jsonb_build_object('error','Activez votre pass pour ouvrir ce bilan.');
      end if;
      cap := case when me.premium_until>now_at then 30 else 1 end;
      select jsonb_build_object('sessions',count(*) filter(where kind='session'),
        'practiced',count(distinct reference) filter(where kind='practice' and reference<>''),
        'mastered',count(distinct reference) filter(where kind='mastered' and reference<>''),
        'chapters',count(distinct reference) filter(where kind='reading'),'days',cap) into payload
      from proversets.progress where account_id=me.id and happened_at>=now_at-make_interval(days=>cap);
      if cap=30 then
        select coalesce(jsonb_agg(recent order by recent.day desc),'[]') into records from (
          select (happened_at at time zone 'UTC')::date as day,count(distinct reference) filter(where kind='practice' and reference<>'') as practiced
          from proversets.progress where account_id=me.id and happened_at>=now_at-interval '30 days' group by 1 order by 1 desc
        ) recent;
        payload := payload || jsonb_build_object('daily',records);
      end if;
      return payload;
    when 'group' then
      if link.kind<>'group' or (link.owner<>me.id and not is_member) then return jsonb_build_object('error','Ce groupe est privé.'); end if;
      cap := case when input->>'days'='7' then 7 else 30 end;
      begins := now_at-make_interval(days=>cap);
      if link.owner=me.id then
        select coalesce(jsonb_agg(row_data order by row_data.pseudo),'[]') into records from (
          select a.id,a.pseudo,m.joined_at,g.title as goal,
          count(p.event_id) filter(where p.kind='session' and p.happened_at>=begins) as sessions,
          count(distinct p.reference) filter(where p.kind='practice' and p.reference<>'' and p.happened_at>=begins) as practiced,
          count(distinct p.reference) filter(where p.kind='mastered' and p.reference<>'' and p.happened_at>=begins) as mastered,
          count(distinct p.reference) filter(where p.kind='practice' and p.reference<>'' and p.happened_at<begins) as previous_practiced,
          count(distinct p.reference) filter(where p.kind='reading' and p.reference<>'' and p.happened_at>=begins) as chapters,
          max(p.happened_at) filter(where p.happened_at>=begins) as last_activity
          from proversets.members m join proversets.accounts a on a.id=m.account_id
          left join proversets.goals g on g.link_id=m.link_id and g.account_id=m.account_id
          left join proversets.progress p on p.account_id=m.account_id and p.happened_at>=greatest(m.joined_at,now_at-make_interval(days=>2*cap))
          where m.link_id=key group by a.id,a.pseudo,m.joined_at,g.title
        ) row_data;
        return jsonb_build_object('members',records);
      end if;
      select title into name from proversets.goals where link_id=key and account_id=me.id;
      select jsonb_build_object('sessions',count(p.event_id) filter(where p.kind='session'),
        'practiced',count(distinct p.reference) filter(where p.kind='practice' and p.reference<>''),
        'mastered',count(distinct p.reference) filter(where p.kind='mastered' and p.reference<>'')) into payload
      from proversets.members m left join proversets.progress p on p.account_id=m.account_id and p.happened_at>=greatest(m.joined_at,begins)
      where m.link_id=key and m.account_id=me.id;
      return jsonb_build_object('goal',name,'stats',payload);
    when 'goal' then
      target := (input->>'target')::uuid; name := btrim(coalesce(input->>'text',''));
      if link.kind<>'group' or link.owner<>me.id or char_length(name) not between 1 and 200 or not exists (
        select 1 from proversets.members where link_id=key and account_id=target) then return jsonb_build_object('error','Objectif invalide.'); end if;
      insert into proversets.goals(link_id,account_id,title) values(key,target,name)
      on conflict(link_id,account_id) do update set title=excluded.title,updated_at=now_at;
    when 'reader_get', 'reader_save' then
      if me.premium_until is null or me.premium_until<=now_at then return jsonb_build_object('error','La synchronisation est incluse dans Premium.'); end if;
      name := coalesce(input->>'chapter','');
      if name !~ '^[0-9]{1,2}\.[0-9]{1,3}$' then return jsonb_build_object('error','Chapitre invalide.'); end if;
      if action='reader_get' then
        select content into payload from proversets.reader_state where account_id=me.id and chapter=name;
        return jsonb_build_object('notes',payload);
      end if;
      if jsonb_typeof(input->'notes') is distinct from 'array' or octet_length((input->'notes')::text)>240000 then return jsonb_build_object('error','Annotations trop volumineuses.'); end if;
      insert into proversets.reader_state(account_id,chapter,content) values(me.id,name,input->'notes')
      on conflict(account_id,chapter) do update set content=excluded.content,saved_at=now_at;
    when 'challenge', 'answer' then
      if link.kind<>'challenge' or (not is_member and link.owner<>me.id) then return jsonb_build_object('error','Réservez votre place pour rejoindre ce défi.'); end if;
      if link.closed_at is not null and link.closed_at<link.starts_at and total=0 then return jsonb_build_object('error','Ce défi a été fermé.'); end if;
      round_count := coalesce((link.data->>'rounds')::int,1);
      if now_at<link.starts_at then return jsonb_build_object('phase','waiting','start',link.starts_at,'now',now_at,'total',total,'rounds',round_count); end if;
      elapsed := floor(extract(epoch from now_at-link.starts_at))::int;
      if link.data ? 'schedule' then
        select s.value,s.ordinality::int-1 into slot,index_now
        from jsonb_array_elements(link.data->'schedule') with ordinality s(value,ordinality)
        where (s.value->>'open')::int<=elapsed order by s.ordinality desc limit 1;
        if elapsed<(slot->>'answerEnd')::int then
          phase_now := 'live';
          ends_at := link.starts_at+make_interval(secs=>(slot->>'answerEnd')::int);
        elsif elapsed<(slot->>'correctionEnd')::int then
          phase_now := 'correction';
          ends_at := link.starts_at+make_interval(secs=>(slot->>'correctionEnd')::int);
        elsif index_now+1<5*round_count then
          phase_now := 'round_end';
          ends_at := link.starts_at+make_interval(secs=>(link.data->'schedule'->(index_now+1)->>'open')::int);
        else
          phase_now := 'done';
        end if;
      else
        index_now := elapsed/30;
        phase_now := case when index_now>=5 then 'done' else 'live' end;
        ends_at := link.starts_at+make_interval(secs=>(index_now+1)*30);
      end if;
      round_now := least(round_count,index_now/5+1);
      if action='answer' and phase_now<>'live' then
        return jsonb_build_object('error','Cette question n’accepte plus cette réponse.');
      end if;
      if phase_now in ('round_end','done') then
        closed_questions := 5*round_now;
        select coalesce(jsonb_agg(x order by x.score desc,x.pseudo),'[]') into records from (
          select a.pseudo,coalesce(sum(s.points),0) as score,
            array(select coalesce(sum(p.points),0) from generate_series(1,round_now) r(n)
              left join proversets.answers p on p.link_id=key and p.account_id=a.id
                and p.question>=(r.n-1)*5 and p.question<r.n*5
              group by r.n order by r.n) as "roundScores"
          from proversets.members m join proversets.accounts a on a.id=m.account_id
          left join proversets.answers s on s.link_id=key and s.account_id=m.account_id and s.question<closed_questions
          where m.link_id=key group by a.id,a.pseudo
        ) x;
        if phase_now='round_end' then return jsonb_build_object('phase',phase_now,'now',now_at,'ends',ends_at,
          'round',round_now,'rounds',round_count,'ranking',records); end if;
        select jsonb_agg(jsonb_build_object('reference',d.reference,'book',d.book,'chapter',d.chapter,'verse',d.verse,
          'text',d.content->>'text','points',coalesce(s.points,0),'round',(ord-1)/5+1) order by ord) into payload
        from jsonb_array_elements_text(link.data->'questions') with ordinality questions(id,ord)
        join proversets.deck d on d.id=questions.id left join proversets.answers s on s.link_id=key and s.account_id=me.id and s.question=ord-1;
        return jsonb_build_object('phase','done','rounds',round_count,'ranking',records,'review',payload);
      end if;
      select * into q from proversets.deck where id=link.data->'questions'->>index_now;
      definition := q.content;
      if action='answer' then
        selected := (input->>'choice')::int;
        if not is_member or (input->>'question')::int is distinct from index_now or selected is null or selected<0 or selected>=jsonb_array_length(definition->'options') then
          return jsonb_build_object('error','Cette question n’accepte plus cette réponse.');
        end if;
        insert into proversets.answers(link_id,account_id,question,choice,points)
        values(key,me.id,index_now,selected,case when selected=(definition->>'answer')::int then 10 else 0 end)
        on conflict(link_id,account_id,question) do nothing;
        insert into proversets.progress(account_id,event_id,kind,reference) values(me.id,'challenge:'||key||':'||index_now,'practice',q.reference)
        on conflict(account_id,event_id) do nothing;
      end if;
      select * into answer from proversets.answers where link_id=key and account_id=me.id and question=index_now;
      if phase_now='correction' then
        return jsonb_build_object('phase',phase_now,'now',now_at,'ends',ends_at,'question',index_now,'round',round_now,'rounds',round_count,
          'kind',case when right(q.id,5)='-mots' then 'recitation' else 'reference' end,
          'reference',q.reference,'book',q.book,'chapter',q.chapter,'verse',q.verse,
          'text',definition->>'text','points',coalesce(answer.points,0));
      end if;
      return jsonb_build_object('phase','live','now',now_at,'ends',ends_at,'round',round_now,'rounds',round_count,
        'kind',case when right(q.id,5)='-mots' then 'recitation' else 'reference' end,
        'question',index_now,'prompt',definition->>'prompt','text',definition->>'visible','options',definition->'options',
        'answered',answer.choice is not null,'picked',answer.choice);
    else return jsonb_build_object('error','Action indisponible.');
  end case;
  return jsonb_build_object('ok',true);
exception when invalid_text_representation or numeric_value_out_of_range or datetime_field_overflow or invalid_datetime_format then
  return jsonb_build_object('error','Vérifiez les informations saisies.');
end;
$$;
revoke all on function public.pv_dispatch(text,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.pv_dispatch(text,jsonb,text,text) to service_role;
commit;
