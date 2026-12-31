-- Read-only production check after weekly.sql. No answers, user IDs, or secrets.
with local_day as (
  select (now() at time zone 'Asia/Seoul')::date as today
), calendar as (
  select today - extract(dow from today)::int as week from local_day
), scheduler as (
  select j.active,j.schedule,last_run.status as last_status,
         last_run.start_time at time zone 'Asia/Seoul' as last_start_kst
  from cron.job j
  left join lateral (
    select status,start_time from cron.job_run_details
    where jobid=j.jobid order by runid desc limit 1
  ) last_run on true
  where j.jobname='genrank-weekly'
), collection as (
  select count(*) as jobs,
    count(*) filter(where state='ready') as ready,
    count(*) filter(where state='retired') as retired,
    count(*) filter(where issue='auth') as auth_errors,
    count(*) filter(where issue='quota') as quota_errors
  from public.weekly_jobs join calendar on week_start=week
), credits as (
  select user_id,item_id,sum(delta) as points,min(target_week) as first_week,
         max(target_week) as last_week,max(version) as version
  from public.ledger group by user_id,item_id
), rounds as (
  select r.mode,r.target_week,r.status,r.closes_at at time zone 'Asia/Seoul' as deadline_kst,
    count(distinct i.id) as items,count(p.item_id) as plays,
    count(p.item_id) filter(where p.verdict='pending') as pending,
    count(p.item_id) filter(where p.verdict='void') as voids,
    coalesce(sum(c.points),0) as total_points,
    count(*) filter(where c.first_week<>r.target_week or c.last_week<>r.target_week
      or c.points not between 0 and i.points
      or (coalesce(c.version,1)=1 and coalesce(c.points,0)<>
        case when p.eligible and p.verdict='hit' then i.points else 0 end)) as discrepancies
  from public.rounds r
  join calendar on r.target_week between week-7 and week+7
  left join public.items i on i.round_id=r.id
  left join public.plays p on p.item_id=i.id
  left join credits c on c.user_id=p.user_id and c.item_id=p.item_id
  where r.mode in ('quiz','prediction')
  group by r.id
)
select calendar.week, scheduler.*,collection.*,rounds.*
from calendar cross join collection
left join scheduler on true left join rounds on true
order by target_week,mode;
