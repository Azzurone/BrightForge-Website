-- BrightForge Chat: global room and one-to-one private messages.
-- Run once in Supabase Dashboard -> SQL Editor. Safe to re-run.

create table if not exists public.bf_chat_messages (
  id uuid primary key default gen_random_uuid(),
  room_type text not null check (room_type in ('global','dm')),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  constraint bf_chat_room_recipient_check check (
    (room_type = 'global' and recipient_id is null) or
    (room_type = 'dm' and recipient_id is not null and recipient_id <> sender_id)
  )
);

create index if not exists bf_chat_global_created_idx
  on public.bf_chat_messages (created_at desc) where room_type = 'global';
create index if not exists bf_chat_dm_sender_created_idx
  on public.bf_chat_messages (sender_id, recipient_id, created_at desc) where room_type = 'dm';
create index if not exists bf_chat_dm_recipient_created_idx
  on public.bf_chat_messages (recipient_id, sender_id, created_at desc) where room_type = 'dm';

alter table public.bf_chat_messages enable row level security;
grant select, insert on public.bf_chat_messages to authenticated;
revoke update, delete on public.bf_chat_messages from anon, authenticated;

drop policy if exists "BrightForge builders read global chat and their DMs" on public.bf_chat_messages;
create policy "BrightForge builders read global chat and their DMs"
on public.bf_chat_messages for select to authenticated
using (
  (room_type = 'global' and recipient_id is null)
  or (room_type = 'dm' and (sender_id = auth.uid() or recipient_id = auth.uid()))
);

drop policy if exists "BrightForge builders send chat messages" on public.bf_chat_messages;
create policy "BrightForge builders send chat messages"
on public.bf_chat_messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and char_length(trim(body)) between 1 and 1000
  and (
    (room_type = 'global' and recipient_id is null)
    or (
      room_type = 'dm'
      and recipient_id is not null
      and recipient_id <> auth.uid()
      and exists (select 1 from public.profiles p where p.id = recipient_id)
    )
  )
);

-- Enable live message updates where Supabase Realtime is available.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'bf_chat_messages'
  ) then
    alter publication supabase_realtime add table public.bf_chat_messages;
  end if;
exception when undefined_object then
  raise notice 'supabase_realtime publication is unavailable; chat will still load on refresh.';
end $$;

notify pgrst, 'reload schema';
