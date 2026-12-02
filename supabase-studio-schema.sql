-- BrightForge Studio: creative project workspaces.
-- Run this file in Supabase Dashboard -> SQL Editor -> New query.
-- Drafts are visible only to their owner. Published projects are publicly readable.
create table if not exists public.creative_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 70),
  category text not null check (category in ('Architecture','Minecraft','Digital Art','Graphic Design','Game Development','Programming','Photography','Writing','Other')),
  description text not null check (char_length(description) between 20 and 1200),
  progress integer not null default 0 check (progress between 0 and 100),
  status text not null default 'draft' check (status in ('draft','in_progress','published')),
  cover_url text not null default '' check (cover_url = '' or cover_url ~ '^https://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists creative_projects_owner_updated_idx
  on public.creative_projects(owner_id, updated_at desc);
create index if not exists creative_projects_published_updated_idx
  on public.creative_projects(updated_at desc) where status = 'published';
alter table public.creative_projects enable row level security;
grant select on public.creative_projects to anon, authenticated;
grant insert, update, delete on public.creative_projects to authenticated;
drop policy if exists "Published projects and own projects are visible" on public.creative_projects;
create policy "Published projects and own projects are visible"
  on public.creative_projects for select to anon, authenticated
  using (status = 'published' or auth.uid() = owner_id);
drop policy if exists "Creators can create their own projects" on public.creative_projects;
create policy "Creators can create their own projects"
  on public.creative_projects for insert to authenticated
  with check (auth.uid() = owner_id);
drop policy if exists "Creators can update their own projects" on public.creative_projects;
create policy "Creators can update their own projects"
  on public.creative_projects for update to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
drop policy if exists "Creators can delete their own projects" on public.creative_projects;
create policy "Creators can delete their own projects"
  on public.creative_projects for delete to authenticated
  using (auth.uid() = owner_id);
create or replace function public.set_creative_project_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists set_creative_project_updated_at on public.creative_projects;
create trigger set_creative_project_updated_at
before update on public.creative_projects
for each row execute procedure public.set_creative_project_updated_at();
