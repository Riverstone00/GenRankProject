create table public.weekly_jobs(
  week_start date not null check(extract(dow from week_start)=0),
  slug text not null,
  category text not null,
  attempts integer not null default 0,
  retry_at timestamptz not null default now(),
  lease uuid,
  state text not null default 'waiting' check(state in ('waiting','collecting','ready','retired')),
  issue text,
  primary key(week_start,slug)
);
alter table public.weekly_jobs enable row level security;
revoke all on public.weekly_jobs from anon,authenticated,public;
grant select,insert,update on public.weekly_jobs to service_role;
create index plays_by_item on public.plays(item_id,verdict) where eligible;

-- Ledger entries are immutable. Corrections append a signed difference.
create function public.guard_points() returns trigger language plpgsql set search_path='' as $$
declare prev int; total bigint; maximum int;
begin
 if tg_op<>'INSERT' then raise exception 'append-only score ledger'; end if;
 select i.points into strict maximum from public.items i join public.plays p on p.item_id=i.id
 where p.item_id=new.item_id and p.user_id=new.user_id for update of p;
 select coalesce(max(version),0),coalesce(sum(delta),0) into prev,total from public.ledger
 where user_id=new.user_id and item_id=new.item_id;
 if new.version<>prev+1 or total+new.delta not between 0 and maximum
 then raise exception 'invalid ledger sequence or total'; end if;
 return new;
end $$;
create trigger score_guard before insert or update on public.ledger
 for each row execute function public.guard_points();
revoke execute on function public.guard_points() from public,anon,authenticated;
