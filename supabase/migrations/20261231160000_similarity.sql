alter table public.practice_runs rename column replay_user to player_id;
create table public.free_quiz_answers (
  user_id uuid not null,
  snapshot_id uuid not null references public.snapshots(id),
  choice text not null,
  submitted_at timestamptz not null default statement_timestamp(),
  primary key(user_id,snapshot_id)
);
alter table public.free_quiz_answers enable row level security;
revoke all on public.free_quiz_answers from public,anon,authenticated;
