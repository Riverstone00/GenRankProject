-- Practice rounds use immutable snapshots. No FK to scoring or auth tables.
create table public.practice_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  mode text not null check(mode in ('quiz','prediction')),
  tasks jsonb not null check(jsonb_array_length(tasks)>0),
  choices text[] not null default '{}',
  expires_at timestamptz not null default (now()+interval '24 hours')
);
alter table public.practice_runs enable row level security;
revoke all on public.practice_runs from public,anon,authenticated;
create index practice_expiry on public.practice_runs(expires_at);
