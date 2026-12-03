-- BrightForge phone push notification subscriptions.
-- Run once in Supabase Dashboard -> SQL Editor. Safe to re-run.

create table if not exists public.bf_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  subscription jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bf_push_subscriptions_user_idx
  on public.bf_push_subscriptions(user_id);

alter table public.bf_push_subscriptions enable row level security;
grant select, insert, update, delete on public.bf_push_subscriptions to authenticated;

drop policy if exists "Builders manage their own push subscriptions" on public.bf_push_subscriptions;
create policy "Builders manage their own push subscriptions"
on public.bf_push_subscriptions for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

notify pgrst, 'reload schema';
