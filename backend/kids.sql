begin;

create table if not exists proversets.kids_banks (
  level int not null check (level between 1 and 7),
  format text not null check (format in ('fast','grand')),
  bank int not null,
  items jsonb not null,
  primary key (level,format,bank)
);
create table if not exists proversets.kids_rooms (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references proversets.accounts on delete cascade,
  title text not null,
  capacity int not null check (capacity between 2 and 8),
  starts_at timestamptz not null,
  level int not null check (level between 1 and 7),
  format text not null check (format in ('fast','grand')),
  items jsonb not null
);
create table if not exists proversets.kids_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references proversets.kids_rooms on delete cascade,
  guardian uuid not null references proversets.accounts on delete cascade,
  profile text not null,
  pseudo text not null,
  unique (room_id,guardian,profile)
);
create table if not exists proversets.kids_answers (
  player_id uuid not null references proversets.kids_players on delete cascade,
  slot int not null check (slot >= 0),
  correct boolean not null,
  points int not null,
  primary key (player_id,slot)
);
alter table proversets.kids_answers add column if not exists pair_results jsonb;
alter table proversets.kids_banks enable row level security;
alter table proversets.kids_rooms enable row level security;
alter table proversets.kids_players enable row level security;
alter table proversets.kids_answers enable row level security;
grant select, insert, update, delete on proversets.kids_banks, proversets.kids_rooms,
  proversets.kids_players, proversets.kids_answers to service_role;

create or replace function proversets.kids_ranking(room_key uuid, rounds int[], stage int)
returns table(player_id uuid, name text, total int, points int, reached int, qualified boolean)
language sql stable security invoker set search_path = '' as $$
  with scores as (
    select kp.id, kp.pseudo,
      coalesce(sum(ka.points) filter (where ka.slot<rounds[1]),0)::int as a,
      coalesce(sum(ka.points) filter (where ka.slot>=rounds[1] and ka.slot<rounds[1]+rounds[2]),0)::int as b,
      coalesce(sum(ka.points) filter (where ka.slot>=rounds[1]+rounds[2]),0)::int as c
    from proversets.kids_players kp left join proversets.kids_answers ka on ka.player_id=kp.id
    where kp.room_id=room_key group by kp.id,kp.pseudo
  ), first_round as (
    select scores.*,rank() over(order by a desc) as place from scores
  ), second_round as (
    select first_round.*,rank() over(order by a+b desc,b desc) as position from first_round where place<=4
  )
  select f.id,f.pseudo,
    f.a+case when stage>=2 and f.place<=4 then f.b else 0 end+case when stage>=3 and s.position<=2 then f.c else 0 end,
    case stage when 1 then f.a when 2 then f.b else f.c end,
    case when stage>=3 and s.position<=2 then 3 when stage>=2 and f.place<=4 then 2 else 1 end,
    case stage when 1 then f.place<=4 when 2 then coalesce(s.position<=2,false) else false end
  from first_round f left join second_round s on s.id=f.id;
$$;
revoke all on function proversets.kids_ranking(uuid,int[],int) from public, anon, authenticated;
grant execute on function proversets.kids_ranking(uuid,int[],int) to service_role;

create or replace function public.pv_kids(action text, input jsonb, session_token text)
returns jsonb language plpgsql volatile security invoker set search_path = '' as $$
declare
  room proversets.kids_rooms%rowtype;
  player proversets.kids_players%rowtype;
  account_id uuid;
  now_at timestamptz := clock_timestamp();
  start_at timestamptz;
  room_key uuid;
  child_key text := input->>'profile';
  child_name text := btrim(coalesce(input->>'pseudo',''));
  bank_items jsonb;
  item jsonb;
  size int;
  chosen_level int;
  chosen_format text := input->>'format';
  rounds int[];
  total int;
  elapsed int;
  room_duration int;
  round_no int := 0;
  slot_no int;
  preceding int := 0;
  round_elapsed int;
  round_end int;
  step text;
  deadline timestamptz;
  result jsonb;
  scores jsonb;
  history jsonb;
  roster jsonb;
  selected jsonb := input->'value';
  correct_answer boolean;
  pair_results jsonb;
  streak int;
  reached int;
begin
  if session_token ~ '^[0-9a-f]{64}$' then
    select s.account_id into account_id from proversets.sessions s
    where s.token_hash=extensions.digest(session_token,'sha256') and s.expires_at>now_at;
  end if;
  if action<>'kids_view' and account_id is null then
    return jsonb_build_object('error','Connectez le compte du parent.','code','AUTH');
  end if;
  if action='kids_create' then
    if coalesce(input->>'capacity','') !~ '^[2-8]$' or coalesce(input->>'level','') !~ '^[1-7]$'
      or chosen_format is null or chosen_format not in ('fast','grand') or char_length(btrim(coalesce(input->>'name',''))) not between 1 and 60 then
      return jsonb_build_object('error','Renseignez le nom, le niveau et 2 à 8 places.');
    end if;
    begin
      start_at := (input->>'start')::timestamptz;
    exception when invalid_datetime_format or datetime_field_overflow then
      return jsonb_build_object('error','Date de départ invalide.');
    end;
    if start_at is null or start_at<=now_at+interval '20 seconds' or start_at>now_at+interval '30 days' then
      return jsonb_build_object('error','Programmez le départ entre 20 secondes et 30 jours.');
    end if;
    chosen_level := (input->>'level')::int;
    select b.items into bank_items from proversets.kids_banks b
    where b.level=chosen_level and b.format=chosen_format order by random() limit 1;
    if bank_items is null then return jsonb_build_object('error','Les questions de ce niveau sont indisponibles.'); end if;
    delete from proversets.kids_rooms r where r.owner=account_id and r.starts_at<now_at-interval '7 days';
    insert into proversets.kids_rooms(owner,title,capacity,starts_at,level,format,items)
    values(account_id,btrim(input->>'name'),(input->>'capacity')::int,start_at,chosen_level,chosen_format,bank_items)
    returning id into room_key;
    return jsonb_build_object('id',room_key);
  end if;

  if coalesce(input->>'id','') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    room_key := (input->>'id')::uuid;
  end if;
  if action='kids_join' then
    select * into room from proversets.kids_rooms r where r.id=room_key for update;
    now_at:=clock_timestamp();
  else
    select * into room from proversets.kids_rooms r where r.id=room_key;
  end if;
  if room.id is null or room.starts_at<=now_at-interval '7 days' then
    return jsonb_build_object('error','Ce lien est introuvable ou expiré.');
  end if;
  if account_id is not null and child_key is not null then
    select * into player from proversets.kids_players kp
    where kp.room_id=room.id and kp.guardian=account_id and kp.profile=child_key;
  end if;
  select count(*)::int into total from proversets.kids_players kp where kp.room_id=room.id;
  if action='kids_join' then
    if player.id is not null then return jsonb_build_object('accepted',true); end if;
    if room.starts_at<=now_at then return jsonb_build_object('error','Les inscriptions sont closes.'); end if;
    if total>=room.capacity then return jsonb_build_object('error','La salle est complète.','code','FULL'); end if;
    if coalesce(child_key,'') !~ '^child_[a-z0-9]{6,32}$' or char_length(child_name) not between 1 and 22
      or input->'accepted' is distinct from 'true'::jsonb then
      return jsonb_build_object('error','Le parent doit confirmer le profil de l’enfant.');
    end if;
    if exists(select 1 from proversets.kids_players kp where kp.room_id=room.id and lower(kp.pseudo)=lower(child_name)) then
      return jsonb_build_object('error','Ce pseudonyme est déjà utilisé dans la salle.');
    end if;
    insert into proversets.kids_players(room_id,guardian,profile,pseudo) values(room.id,account_id,child_key,child_name);
    return jsonb_build_object('accepted',true);
  end if;

  rounds:=case room.format when 'fast' then array[5,3,2] else array[10,7,5] end;
  elapsed:=floor(extract(epoch from now_at-room.starts_at))::int;
  room_duration:=(rounds[1]+rounds[2]+rounds[3])*35+24;
  step:='waiting'; deadline:=room.starts_at;
  if elapsed>=0 and total<2 then step:='cancelled';
  elsif elapsed>=room_duration then
    step:='report'; round_no:=3; slot_no:=rounds[1]+rounds[2]+rounds[3]; preceding:=rounds[1]+rounds[2];
  elsif elapsed>=0 then
    loop
      round_no:=round_no+1;
      round_elapsed:=elapsed-preceding*35-(round_no-1)*12;
      round_end:=rounds[round_no]*35;
      if round_elapsed<round_end+12 then
        slot_no:=preceding+least(rounds[round_no],round_elapsed/35);
        step:=case when round_elapsed<round_end then 'question' else 'round' end;
        deadline:=room.starts_at+make_interval(secs=>slot_no*35+(round_no-1)*12+
          case when step='round' then 12 else 35 end);
        exit;
      end if;
      preceding:=preceding+rounds[round_no];
    end loop;
  end if;

  if player.id is not null and round_no>1 then
    select r.reached into reached from proversets.kids_ranking(room.id,rounds,round_no) r where r.player_id=player.id;
  else reached:=round_no;
  end if;

  if action='kids_answer' then
    if player.id is null then return jsonb_build_object('error','Ce profil n’a pas de place réservée.'); end if;
    if step<>'question' or input->'slot' is distinct from to_jsonb(slot_no) then
      return jsonb_build_object('error','Cette question est terminée.');
    end if;
    if reached<round_no then return jsonb_build_object('error','Ce profil a terminé sa participation.'); end if;
    item:=room.items->slot_no;
    if item->>'kind'='pairs' then
      if jsonb_typeof(selected) is distinct from 'array' or length(selected::text)>200 then
        return jsonb_build_object('error','Réponse invalide.');
      end if;
    elsif jsonb_typeof(selected) is distinct from 'string' or length(selected::text)>200 then
      return jsonb_build_object('error','Réponse invalide.');
    end if;
    correct_answer:=case when item->>'kind'='letters' then lower(selected #>> '{}')=lower(item->>'correct')
      else selected=item->'correct' end;
    if item->>'kind'='pairs' then
      pair_results:=jsonb_build_array(coalesce(selected->0=item->'correct'->0,false),coalesce(selected->1=item->'correct'->1,false));
    end if;
    select slot_no-1-coalesce(max(previous),-1) into streak from generate_series(0,slot_no-1) previous
    left join proversets.kids_answers ka on ka.player_id=player.id and ka.slot=previous
    where ka.correct is distinct from true;
    insert into proversets.kids_answers(player_id,slot,correct,points,pair_results)
    values(player.id,slot_no,correct_answer,case when correct_answer then 100+case when (streak+1)%3=0 then 30 else 0 end else 0 end,pair_results)
    on conflict (player_id,slot) do nothing;
    return jsonb_build_object('accepted',true);
  end if;

  result:=jsonb_build_object('id',room.id,'title',room.title,'capacity',room.capacity,'total',total,'start',room.starts_at,
    'level',room.level,'format',room.format,'rounds',rounds,'mine',coalesce(room.owner=account_id,false),'joined',player.id is not null,
    'step',step,'serverNow',now_at,'deadline',deadline,'round',round_no,'slot',slot_no,'number',slot_no-preceding+1,
    'eliminated',player.id is not null and reached<round_no);
  if account_id is not null then
    select coalesce(jsonb_agg(kp.profile),'[]'::jsonb) into roster from proversets.kids_players kp
    where kp.room_id=room.id and kp.guardian=account_id;
    result:=result||jsonb_build_object('profiles',roster);
  end if;
  if player.id is not null and step='question' and reached=round_no then
    item:=room.items->slot_no;
    result:=result||jsonb_build_object('question',item-'correct'-'ids','answered',exists(
      select 1 from proversets.kids_answers ka where ka.player_id=player.id and ka.slot=slot_no));
  elsif (player.id is not null or room.owner=account_id) and step in ('round','report') then
    select coalesce(jsonb_agg(jsonb_build_object('name',r.name,'total',r.total,'points',r.points,
      'qualified',r.qualified,'reached',r.reached) order by r.reached desc,r.total desc,r.points desc,r.name),'[]'::jsonb)
      into scores from proversets.kids_ranking(room.id,rounds,round_no) r where step='report' or r.reached=round_no;
    result:=result||jsonb_build_object('scores',scores);
    if step='report' and player.id is not null then
      select result||jsonb_build_object('placement',jsonb_build_object('rank',ranking.place,'total',total)) into result
      from (select r.player_id,rank() over(order by r.reached desc,r.total desc,r.points desc) as place
        from proversets.kids_ranking(room.id,rounds,3) r) ranking where ranking.player_id=player.id;
      select jsonb_agg(jsonb_build_object('ids',room.items->position->'ids','mechanic',room.items->position->>'kind',
        'correct',coalesce(ka.correct,false),'timeout',ka.slot is null,'unseen',ka.slot is null,'results',ka.pair_results,'base',coalesce(ka.points-ka.points%100,0),
        'series',coalesce(ka.points%100,0),'speed',0,'round',case when position<rounds[1] then 0 when position<rounds[1]+rounds[2] then 1 else 2 end)
        order by position) into history
      from generate_series(0,case reached when 1 then rounds[1] when 2 then rounds[1]+rounds[2] else slot_no end-1) position
      left join proversets.kids_answers ka on ka.player_id=player.id and ka.slot=position;
      result:=result||jsonb_build_object('history',history);
    end if;
  end if;
  return result;
end;
$$;
revoke all on function public.pv_kids(text,jsonb,text) from public, anon, authenticated;
grant execute on function public.pv_kids(text,jsonb,text) to service_role;
commit;
