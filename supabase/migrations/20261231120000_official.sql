create unique index one_official_round on public.rounds(mode,target_week)
  where mode in ('quiz','prediction');
alter table public.plays add column request_id uuid,
  add column revision integer not null default 1 check(revision>0);

-- A write at exactly midnight KST is too late, even if cron hasn't run yet.
create function public.accepting_plays(state text, opens timestamptz, closes timestamptz, received timestamptz)
returns boolean language sql immutable as $$
  select state='open' and opens<=received and received<closes
$$;
create function public.enforce_round_limit() returns trigger
language plpgsql set search_path='' as $$
declare r public.rounds;
begin
 select * into strict r from public.rounds where id=new.round_id for update;
 if r.mode='practice' then return new; end if;
 if new.points<>(case when r.mode='quiz' then 10 else 20 end)
   or new.points+(select coalesce(sum(points),0) from public.items where round_id=r.id and id<>new.id)>r.score_cap
 then raise exception 'round score cap or points invalid'; end if;
 return new;
end $$;
create trigger enforce_round_limit before insert or update of points,round_id on public.items
for each row execute function public.enforce_round_limit();
revoke execute on function public.enforce_round_limit() from public,anon,authenticated;
