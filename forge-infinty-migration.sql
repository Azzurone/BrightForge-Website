-- FORGE INFINTY: separate founder recognition so existing memberships remain intact.
-- This tier is permanent, non-purchasable, and exclusive to the three named founders.
create table if not exists public.founder_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.founder_memberships enable row level security;
grant select on public.founder_memberships to anon, authenticated;
drop policy if exists "Founder badges are publicly visible" on public.founder_memberships;
create policy "Founder badges are publicly visible"
on public.founder_memberships for select to anon, authenticated
using (true);
insert into public.founder_memberships (user_id)
select p.id from public.profiles p
where lower(p.username) in ('azzurone','perrywidahat','lloydxmoney')
on conflict (user_id) do nothing;
create or replace view public.public_membership_badges
with (security_barrier = true)
as select user_id, plan from public.memberships
where status = 'active' and plan = 'forge_x';
grant select on public.public_membership_badges to anon, authenticated;
notify pgrst, 'reload schema';
