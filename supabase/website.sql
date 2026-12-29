-- DineDesk public website: Book Demo requests table.
-- Run this file in Supabase Dashboard -> SQL Editor (standalone; no POS tables required).
--
-- Security model:
-- - Visitors (anon) and signed-in clients (authenticated) can ONLY insert new rows.
-- - Neither anon nor authenticated can SELECT, UPDATE, or DELETE rows via the API.
-- - Restaurant owners / developers view submitted requests in Supabase Dashboard -> Table Editor
--   (or SQL Editor: select * from public.demo_requests order by created_at desc;).

create table if not exists public.demo_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  phone text not null check (char_length(trim(phone)) between 6 and 30),
  restaurant text not null check (char_length(trim(restaurant)) between 1 and 160),
  message text not null default '' check (char_length(message) <= 2000),
  created_at timestamptz not null default now()
);

alter table public.demo_requests enable row level security;

revoke all on table public.demo_requests from public, anon, authenticated;
grant insert (name, phone, restaurant, message) on table public.demo_requests to anon, authenticated;

drop policy if exists "demo_requests_insert_public" on public.demo_requests;
create policy "demo_requests_insert_public"
on public.demo_requests for insert
to anon, authenticated
with check (
  char_length(trim(name)) between 1 and 120
  and char_length(trim(phone)) between 6 and 30
  and char_length(trim(restaurant)) between 1 and 160
  and char_length(message) <= 2000
);
