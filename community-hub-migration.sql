-- BrightForge Community Hub: announcements and feedback.
-- Run this migration once in Supabase Dashboard -> SQL Editor.
-- Safe to re-run. No service_role key or payment integration is required.

create table if not exists public.site_updates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 100),
  category text not null check (category in ('Announcement','Update','Event','Maintenance')),
  summary text not null check (char_length(summary) between 10 and 240),
  body text not null check (char_length(body) between 10 and 4000),
  published boolean not null default true,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
alter table public.site_updates enable row level security;
grant select on public.site_updates to anon, authenticated;
grant insert, update, delete on public.site_updates to authenticated;

drop policy if exists "Public can read published BrightForge updates" on public.site_updates;
create policy "Public can read published BrightForge updates"
on public.site_updates for select to anon, authenticated
using (published = true);

drop policy if exists "BrightForge owner can manage updates" on public.site_updates;
create policy "BrightForge owner can manage updates"
on public.site_updates for all to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and lower(p.username) = 'azzurone'))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and lower(p.username) = 'azzurone' and created_by = auth.uid()));

create table if not exists public.community_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('Suggestion','Bug report','Question','Other')),
  title text not null check (char_length(title) between 3 and 100),
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  admin_reply text not null default '' check (char_length(admin_reply) <= 1000),
  created_at timestamptz not null default now()
);
alter table public.community_feedback enable row level security;
grant select, insert on public.community_feedback to authenticated;
grant update (status, admin_reply) on public.community_feedback to authenticated;

drop policy if exists "Builders can submit their own feedback" on public.community_feedback;
create policy "Builders can submit their own feedback"
on public.community_feedback for insert to authenticated
with check (auth.uid() = user_id and status = 'open' and admin_reply = '');

drop policy if exists "Builders can read their own feedback" on public.community_feedback;
create policy "Builders can read their own feedback"
on public.community_feedback for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "BrightForge owner can read all feedback" on public.community_feedback;
create policy "BrightForge owner can read all feedback"
on public.community_feedback for select to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and lower(p.username) = 'azzurone'));

drop policy if exists "BrightForge owner can respond to feedback" on public.community_feedback;
create policy "BrightForge owner can respond to feedback"
on public.community_feedback for update to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and lower(p.username) = 'azzurone'))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and lower(p.username) = 'azzurone'));

-- Ask PostgREST to refresh its schema cache after the migration.
notify pgrst, 'reload schema';
