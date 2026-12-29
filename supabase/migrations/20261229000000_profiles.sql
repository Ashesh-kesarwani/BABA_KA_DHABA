-- DineDesk: profiles, roles (Admin / Cashier) and Row Level Security.
-- Run this file in Supabase Dashboard -> SQL Editor (or with `supabase db push`).

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role text not null default 'cashier' check (role in ('admin', 'cashier')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- No client inserts/deletes. Users may read profiles (RLS filters rows) and
-- update only full_name/role (RLS allows Admins to update other users only).
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name, role) on table public.profiles to authenticated;

-- Admin check in a SECURITY DEFINER function so the policy cannot recurse.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

drop policy if exists "profiles_select_admin" on public.profiles;
create policy "profiles_select_admin"
on public.profiles for select
to authenticated
using ((select public.is_admin()));

-- Only Admins can update profiles, and never their own row.
drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
on public.profiles for update
to authenticated
using ((select public.is_admin()) and id <> (select auth.uid()))
with check ((select public.is_admin()) and id <> (select auth.uid()));

-- Extra guard: nobody can change their own role, even via a future policy.
create or replace function public.prevent_self_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role
     and old.id = (select auth.uid()) then
    raise exception 'You cannot change your own role';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_self_role_change() from public;

drop trigger if exists prevent_self_role_change on public.profiles;
create trigger prevent_self_role_change
before update of role on public.profiles
for each row execute function public.prevent_self_role_change();

-- Every new Auth user gets a profile with the Cashier role.
-- User metadata can set full_name but can never set role.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(new.email, '@', 1), ''),
      'User'
    ),
    'cashier'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Backfill profiles for Auth users created before this migration.
insert into public.profiles (id, full_name, role)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(u.email, '@', 1), ''),
    'User'
  ),
  'cashier'
from auth.users u
on conflict (id) do nothing;

-- Promote the first Admin from SQL Editor (replace the email):
-- update public.profiles
-- set role = 'admin'
-- where id = (select id from auth.users where email = 'admin@example.com');
