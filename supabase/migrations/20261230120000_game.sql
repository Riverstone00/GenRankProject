create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null unique check(length(btrim(nickname)) between 1 and 24),
  interests text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.questions (
  slug text primary key,
  category_key text not null,
  prompt text not null,
  active boolean not null default true,
  source_url text not null
);

create table public.snapshots (
  id uuid primary key default gen_random_uuid(),
  slug text not null references public.questions,
  week_start date not null check(extract(dow from week_start)=0),
  measured_at timestamptz not null,
  methodology text not null,
  status text not null check(status in ('pending','valid','invalid')),
  responses jsonb not null check(jsonb_typeof(responses)='object'),
  collected_at timestamptz not null default now(),
  revision int not null default 1 check(revision>0),
  unique(slug,week_start,revision),
  unique(slug,id)
);

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  mode text not null check(mode in ('quiz','prediction','practice')),
  base_week date not null check(extract(dow from base_week)=0),
  target_week date not null check(extract(dow from target_week)=0),
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  status text not null default 'scheduled'
    check(status in ('scheduled','open','closed','pending','settled','void')),
  rules_version text not null,
  score_cap int not null default 100 check(score_cap>=0),
  checkpoint jsonb not null default '{}',
  check(opens_at<closes_at),
  check(mode <> 'quiz' or target_week=base_week),
  check(mode <> 'prediction' or (target_week=base_week+7 and
    closes_at=(target_week::timestamp at time zone 'Asia/Seoul')))
);

create function public.distinct_options(ids text[]) returns boolean
language sql immutable set search_path='' as $$
  select count(distinct id)=cardinality(ids) and bool_and(btrim(id)<>'')
  from unnest(ids) as u(id)
$$;

create table public.items (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds,
  slug text not null references public.questions,
  candidates text[] not null check(cardinality(candidates)=4 and public.distinct_options(candidates)),
  services text[] not null check(cardinality(services)>=4 and public.distinct_options(services)),
  base_snapshot uuid not null,
  result_snapshot uuid,
  answers text[] not null default '{}',
  points int not null check(points>=0),
  void_reason text,
  unique(round_id,slug),
  foreign key(slug,base_snapshot) references public.snapshots(slug,id),
  foreign key(slug,result_snapshot) references public.snapshots(slug,id),
  check(answers <@ candidates and (cardinality(answers)=0 or
    (result_snapshot is not null and public.distinct_options(answers) and void_reason is null)))
);

create table public.plays (
  user_id uuid not null references public.profiles on delete cascade,
  item_id uuid not null references public.items,
  choice text not null,
  display_order text[] not null,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  verdict text not null default 'pending' check(verdict in ('pending','hit','miss','void')),
  eligible boolean not null default false,
  primary key(user_id,item_id)
);
create index plays_item_idx on public.plays(item_id);

create table public.ledger (
  user_id uuid not null,
  item_id uuid not null,
  version int not null check(version>0),
  delta int not null,
  target_week date not null,
  reason text not null check(btrim(reason)<>''),
  created_at timestamptz not null default now(),
  primary key(user_id,item_id,version),
  foreign key(user_id,item_id) references public.plays on delete cascade
);
create index ledger_week_idx on public.ledger(target_week,user_id);

create function public.check_play() returns trigger language plpgsql set search_path='' as $$
declare i public.items; r public.rounds;
begin
  if tg_op='UPDATE' then
    if (new.user_id,new.item_id,new.submitted_at,new.display_order,new.eligible)
      is distinct from (old.user_id,old.item_id,old.submitted_at,old.display_order,old.eligible)
      then raise exception 'immutable submission'; end if;
    if new.choice=old.choice then return new; end if;
  end if;
  select * into strict i from public.items where id=new.item_id;
  select * into strict r from public.rounds where id=i.round_id for share;
  if r.status<>'open' or statement_timestamp()<r.opens_at or statement_timestamp()>=r.closes_at
     or (tg_op='UPDATE' and (r.mode<>'prediction' or old.verdict<>'pending'))
     or (r.mode='practice' and new.eligible)
     then raise exception 'submission unavailable'; end if;
  if not (new.choice=any(i.candidates) and new.display_order @> i.candidates
          and cardinality(new.display_order)=4) then raise exception 'invalid options'; end if;
  new.updated_at=statement_timestamp();
  if tg_op='INSERT' then new.submitted_at=new.updated_at; end if;
  return new;
end $$;
create trigger check_play before insert or update on public.plays
  for each row execute function public.check_play();

create function public.check_award() returns trigger language plpgsql set search_path='' as $$
begin
  if not exists (
    select 1 from public.plays p join public.items i on i.id=p.item_id
    join public.rounds r on r.id=i.round_id
    join public.snapshots s on s.id=i.result_snapshot
    where p.user_id=new.user_id and p.item_id=new.item_id and p.eligible
      and p.verdict in ('hit','miss') and r.mode<>'practice'
      and r.target_week=new.target_week and s.week_start=r.target_week and s.status='valid'
      and (new.version>1 or (p.verdict='hit' and new.delta=i.points and p.choice=any(i.answers)))
  ) then raise exception 'invalid award'; end if;
  return new;
end $$;
create trigger check_award before insert on public.ledger
  for each row execute function public.check_award();

do $$
declare t text;
begin
  foreach t in array array['profiles','questions','snapshots','rounds','items','plays','ledger'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select, insert, update, delete on public.%I to service_role',t);
  end loop;
end $$;
revoke update,delete on public.ledger from service_role;
grant select on public.profiles,public.plays,public.ledger to authenticated;
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy own_plays on public.plays for select to authenticated using(user_id=(select auth.uid()));
create policy own_ledger on public.ledger for select to authenticated using(user_id=(select auth.uid()));
revoke execute on function public.check_play(),public.check_award(),public.distinct_options(text[]) from public,anon,authenticated;
grant execute on function public.distinct_options(text[]) to service_role;
