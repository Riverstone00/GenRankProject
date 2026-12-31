-- Manual activation only after production smoke tests. Store the complete
-- HTTPS job URL and bearer secret in Supabase Vault first.
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$
begin
 if not exists(select 1 from vault.decrypted_secrets where name='weekly_url' and decrypted_secret ~ '^https://[^/]+/api/internal/weekly$')
 or not exists(select 1 from vault.decrypted_secrets where name='weekly_secret' and length(decrypted_secret)>=32)
 then raise exception 'Missing weekly_url or weekly_secret in Vault';end if;
 perform cron.schedule('genrank-weekly','*/30 * * * *',$job$
 with calendar as (
   select (today-extract(dow from today)::int)::date as week
   from (select (now() at time zone 'Asia/Seoul')::date today) d
 )
 select net.http_post(
 url:=(select decrypted_secret from vault.decrypted_secrets where name='weekly_url'),
 headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='weekly_secret')),
 body:='{}'::jsonb,timeout_milliseconds:=120000)
 from calendar c
 where not exists(select from public.weekly_jobs where week_start=c.week)
    or exists(select from public.weekly_jobs where week_start=c.week
              and state in ('waiting','collecting') and retry_at<=now())
    or exists(select from public.rounds where mode in ('quiz','prediction')
              and status in ('open','closed','pending') and closes_at<=now())
    or not exists(select from public.rounds where base_week=c.week and mode='quiz')
    or not exists(select from public.rounds where base_week=c.week and mode='prediction');
 $job$);
end $$;
