-- BrightForge SMP account/profile schema
-- Run this entire file in Supabase Dashboard -> SQL Editor -> New query.
-- Public profile fields only. Never store passwords, emails, IP addresses or private application data here.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null default 'BrightForge Builder',
  minecraft_java text not null default '',
  minecraft_bedrock text not null default '',
  bio text not null default '',
  avatar_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9_]{3,20}$'),
  constraint bio_length check (char_length(bio) <= 240),
  constraint display_name_length check (char_length(display_name) between 1 and 32)
);

alter table public.profiles enable row level security;

-- Explicit API privileges: RLS policies above still control which rows users can access.
grant usage on schema public to anon, authenticated;
grant select on table public.profiles to anon, authenticated;
grant insert, update on table public.profiles to authenticated;

drop policy if exists "Profiles are publicly viewable" on public.profiles;
create policy "Profiles are publicly viewable"
on public.profiles for select
using (true);

drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile"
on public.profiles for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

create or replace function public.handle_new_brightforge_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
begin
  requested_username := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  if requested_username !~ '^[a-z0-9_]{3,20}$' then
    requested_username := 'builder_' || replace(substr(new.id::text, 1, 8), '-', '');
  end if;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    requested_username,
    coalesce(nullif(left(new.raw_user_meta_data ->> 'display_name', 32), ''), 'BrightForge Builder')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_brightforge_auth_user_created on auth.users;
create trigger on_brightforge_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_brightforge_user();

create or replace function public.set_brightforge_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_brightforge_profile_updated_at on public.profiles;
create trigger set_brightforge_profile_updated_at
before update on public.profiles
for each row execute procedure public.set_brightforge_profile_updated_at();

-- Optional: configure Supabase Auth -> URL Configuration
-- Site URL: https://azzurone.github.io/BrightForge-Website/
-- Add this exact URL to Redirect URLs:
-- https://azzurone.github.io/BrightForge-Website/account.html


-- BrightForge builder banners and portfolio images.
alter table public.profiles
  add column if not exists banner_url text not null default '',
  add column if not exists build_images text[] not null default '{}';

-- Publicly readable portfolio images; uploads are restricted to each user's own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brightforge-media', 'brightforge-media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "BrightForge media is publicly viewable" on storage.objects;
create policy "BrightForge media is publicly viewable"
on storage.objects for select
using (bucket_id = 'brightforge-media');

drop policy if exists "Builders upload their own BrightForge media" on storage.objects;
create policy "Builders upload their own BrightForge media"
on storage.objects for insert to authenticated
with check (bucket_id = 'brightforge-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Builders update their own BrightForge media" on storage.objects;
create policy "Builders update their own BrightForge media"
on storage.objects for update to authenticated
using (bucket_id = 'brightforge-media' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'brightforge-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Builders delete their own BrightForge media" on storage.objects;
create policy "Builders delete their own BrightForge media"
on storage.objects for delete to authenticated
using (bucket_id = 'brightforge-media' and (storage.foldername(name))[1] = auth.uid()::text);


-- BrightForge membership records. Only trusted server-side administration may grant or change memberships.
create table if not exists public.memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null check (plan in ('forge_plus','forge_eternal')),
  status text not null default 'active' check (status in ('active','cancelled','expired','pending')),
  started_at timestamptz not null default now(),
  expires_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint eternal_has_no_expiry check (plan <> 'forge_eternal' or expires_at is null)
);

alter table public.memberships enable row level security;
grant select on table public.memberships to authenticated;
drop policy if exists "Builders can view their own membership" on public.memberships;
create policy "Builders can view their own membership"
on public.memberships for select to authenticated
using (auth.uid() = user_id);
-- Deliberately no client INSERT/UPDATE/DELETE grants or policies.
-- A trusted adult-managed payment backend/admin process must verify payment before granting a membership.


-- Private owner-only ForgeX membership tier.
-- Run this migration in Supabase SQL Editor as the project owner.
alter table public.memberships drop constraint if exists memberships_plan_check;
alter table public.memberships
  add constraint memberships_plan_check
  check (plan in ('forge_plus','forge_eternal','forge_x'));

-- After the migration above, grant ForgeX only to the profile username Azzurone.
-- This is a privileged SQL Editor action; never expose it through the public website.
insert into public.memberships (user_id, plan, status, expires_at)
select id, 'forge_x', 'active', null
from public.profiles
where lower(username) = 'azzurone'
on conflict (user_id) do update
set plan = 'forge_x',
    status = 'active',
    expires_at = null,
    updated_at = now();


-- Public display for the private ForgeX owner badge.
-- This view exposes only the active ForgeX plan and account UUID; it does not
-- expose emails, passwords, other membership records, or any write capability.
create or replace view public.public_membership_badges
with (security_barrier = true)
as
select user_id, plan
from public.memberships
where status = 'active' and plan = 'forge_x';

grant select on public.public_membership_badges to anon, authenticated;


-- Private BrightForge builder applications.
-- Applicants can submit and view only their own records. Only the Azzurone
-- profile can review all applications and update their review status.
create table if not exists public.builder_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  discord_username text not null check (char_length(discord_username) between 2 and 60),
  minecraft_edition text not null check (minecraft_edition in ('Java Edition','Bedrock Edition','Both Java and Bedrock')),
  java_username text not null default '' check (char_length(java_username) <= 32),
  bedrock_gamertag text not null default '' check (char_length(bedrock_gamertag) <= 32),
  experience text not null check (char_length(experience) <= 100),
  build_style text not null check (char_length(build_style) <= 100),
  portfolio_url text not null default '' check (portfolio_url = '' or portfolio_url ~ '^https://'),
  build_story text not null check (char_length(build_story) between 30 and 1200),
  why_join text not null check (char_length(why_join) between 30 and 1200),
  teamwork text not null check (char_length(teamwork) between 25 and 1000),
  activity text not null check (char_length(activity) <= 100),
  status text not null default 'pending' check (status in ('pending','under_review','accepted','rejected')),
  created_at timestamptz not null default now()
);

alter table public.builder_applications enable row level security;
grant select, insert on public.builder_applications to authenticated;
grant update (status) on public.builder_applications to authenticated;

create unique index if not exists one_open_application_per_builder
on public.builder_applications(user_id)
where status in ('pending','under_review');

drop policy if exists "Builders can submit their own applications" on public.builder_applications;
create policy "Builders can submit their own applications"
on public.builder_applications for insert to authenticated
with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "Builders can view their own applications" on public.builder_applications;
create policy "Builders can view their own applications"
on public.builder_applications for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Azzurone can review all builder applications" on public.builder_applications;
create policy "Azzurone can review all builder applications"
on public.builder_applications for select to authenticated
using (exists (
  select 1 from public.profiles
  where profiles.id = auth.uid() and lower(profiles.username) = 'azzurone'
));

drop policy if exists "Azzurone can update application status" on public.builder_applications;
create policy "Azzurone can update application status"
on public.builder_applications for update to authenticated
using (exists (
  select 1 from public.profiles
  where profiles.id = auth.uid() and lower(profiles.username) = 'azzurone'
))
with check (exists (
  select 1 from public.profiles
  where profiles.id = auth.uid() and lower(profiles.username) = 'azzurone'
));


-- Application tracking + reviewer feedback (safe to run more than once).
alter table public.builder_applications
  add column if not exists reviewer_feedback text not null default '' check (char_length(reviewer_feedback) <= 1000),
  add column if not exists reviewed_at timestamptz;

revoke update on public.builder_applications from authenticated;
grant update (status, reviewer_feedback, reviewed_at) on public.builder_applications to authenticated;



-- BrightForge community build gallery.
create table if not exists public.community_builds (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 3 and 60),
 category text not null check (category in ('Medieval','Modern','Fantasy','Terraforming','Interior','Redstone','Other')),
 description text not null check (char_length(description) between 10 and 400),
 image_url text not null check (image_url ~ '^https://'),
 status text not null default 'pending' check (status in ('pending','approved','rejected')),
 created_at timestamptz not null default now()
);
alter table public.community_builds enable row level security;
grant select,insert,update on public.community_builds to authenticated;
grant select on public.community_builds to anon;
drop policy if exists "Public can view approved community builds" on public.community_builds;
create policy "Public can view approved community builds" on public.community_builds for select to anon,authenticated using (status='approved');
drop policy if exists "Builders can view own community build submissions" on public.community_builds;
create policy "Builders can view own community build submissions" on public.community_builds for select to authenticated using (auth.uid()=user_id);
drop policy if exists "Azzurone can view all community build submissions" on public.community_builds;
create policy "Azzurone can view all community build submissions" on public.community_builds for select to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and lower(p.username)='azzurone'));
drop policy if exists "Builders can submit own community builds" on public.community_builds;
create policy "Builders can submit own community builds" on public.community_builds for insert to authenticated with check (auth.uid()=user_id and status='pending');
drop policy if exists "Azzurone can moderate community builds" on public.community_builds;
create policy "Azzurone can moderate community builds" on public.community_builds for update to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and lower(p.username)='azzurone')) with check (exists(select 1 from public.profiles p where p.id=auth.uid() and lower(p.username)='azzurone'));
create table if not exists public.build_likes (
 build_id uuid not null references public.community_builds(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(build_id,user_id)
);
alter table public.build_likes enable row level security;
grant select,insert,delete on public.build_likes to authenticated;
grant select on public.build_likes to anon;
drop policy if exists "Anyone can view build appreciation counts" on public.build_likes;
create policy "Anyone can view build appreciation counts" on public.build_likes for select to anon,authenticated using (exists(select 1 from public.community_builds b where b.id=build_id and b.status='approved'));
drop policy if exists "Builders can appreciate approved builds once" on public.build_likes;
create policy "Builders can appreciate approved builds once" on public.build_likes for insert to authenticated with check (auth.uid()=user_id and exists(select 1 from public.community_builds b where b.id=build_id and b.status='approved'));
drop policy if exists "Builders can remove their own appreciation" on public.build_likes;
create policy "Builders can remove their own appreciation" on public.build_likes for delete to authenticated using (auth.uid()=user_id);


-- FORGE INFINTY: permanent crystal-coloured recognition for the three founding members.
-- Run this migration once in the Supabase SQL Editor as the project owner.
-- This is a private, non-purchasable tier; no client-side grant permissions are added.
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

-- Public profile view exposes only the plan and UUID for active ForgeX/Forge Infinty badges.
create or replace view public.public_membership_badges
with (security_barrier = true)
as
select user_id, plan
from public.memberships
where status = 'active' and plan in ('forge_x','forge_infinty');

grant select on public.public_membership_badges to anon, authenticated;
notify pgrst, 'reload schema';
