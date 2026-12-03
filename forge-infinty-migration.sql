-- BrightForge: grant Forge Infinty to the three founding members only.
-- Run this entire file in the Supabase SQL Editor as the project owner.
-- This is a permanent recognition tier and cannot be purchased or assigned by website users.

alter table public.memberships drop constraint if exists memberships_plan_check;
alter table public.memberships
  add constraint memberships_plan_check
  check (plan in ('forge_plus','forge_eternal','forge_x','forge_infinty'));

insert into public.memberships (user_id, plan, status, expires_at)
select p.id, 'forge_infinty', 'active', null
from public.profiles p
where lower(p.username) in ('azzurone','perrywidahat','lloydxmoney')
on conflict (user_id) do update
set plan = 'forge_infinty',
    status = 'active',
    expires_at = null,
    updated_at = now();

create or replace view public.public_membership_badges
with (security_barrier = true)
as
select user_id, plan
from public.memberships
where status = 'active' and plan in ('forge_x','forge_infinty');

grant select on public.public_membership_badges to anon, authenticated;
notify pgrst, 'reload schema';
