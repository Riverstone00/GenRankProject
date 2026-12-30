alter table public.practice_runs add column replay_user uuid;

-- Retain only completed snapshot pairs after the temporary run expires.
create table public.replay_completed (
  user_id uuid not null,
  base_id uuid not null,
  target_id uuid not null,
  primary key (user_id, base_id, target_id)
);
alter table public.replay_completed enable row level security;
revoke all on public.replay_completed from public, anon, authenticated;
