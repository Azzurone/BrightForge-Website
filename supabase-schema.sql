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
