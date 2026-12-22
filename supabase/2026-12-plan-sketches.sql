-- My plans: a drawing made with a finger, one per plan, kept as strokes (see src/components/Sketch.jsx).
-- Each person sees and changes only their own. Safe to run more than once.
create table if not exists plan_sketches (
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null,
  strokes jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, plan_id)
);
alter table plan_sketches enable row level security;
drop policy if exists "owner_all" on plan_sketches;
create policy "owner_all" on plan_sketches for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
