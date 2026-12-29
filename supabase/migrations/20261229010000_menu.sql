-- DineDesk menu management. Run after 20261229000000_profiles.sql.
-- Admin: add/edit/delete. Cashier: read only.

create table if not exists public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.menu_categories (id) on delete restrict,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 100),
  price numeric(10, 2) not null check (price >= 0),
  available boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists menu_categories_name_unique
  on public.menu_categories (lower(name));
create unique index if not exists menu_items_category_name_unique
  on public.menu_items (category_id, lower(name));
create index if not exists menu_items_category_id_idx
  on public.menu_items (category_id);

alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;

revoke all on table public.menu_categories from anon, authenticated;
revoke all on table public.menu_items from anon, authenticated;
grant select, insert, update, delete on table public.menu_categories to authenticated;
grant select, insert, update, delete on table public.menu_items to authenticated;

-- Categories: every logged-in user can read; only Admins can write.
drop policy if exists "menu_categories_read" on public.menu_categories;
create policy "menu_categories_read"
on public.menu_categories for select
to authenticated
using (true);

drop policy if exists "menu_categories_admin_insert" on public.menu_categories;
create policy "menu_categories_admin_insert"
on public.menu_categories for insert
to authenticated
with check ((select public.is_admin()));

drop policy if exists "menu_categories_admin_update" on public.menu_categories;
create policy "menu_categories_admin_update"
on public.menu_categories for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "menu_categories_admin_delete" on public.menu_categories;
create policy "menu_categories_admin_delete"
on public.menu_categories for delete
to authenticated
using ((select public.is_admin()));

-- Items: every logged-in user can read; only Admins can write.
drop policy if exists "menu_items_read" on public.menu_items;
create policy "menu_items_read"
on public.menu_items for select
to authenticated
using (true);

drop policy if exists "menu_items_admin_insert" on public.menu_items;
create policy "menu_items_admin_insert"
on public.menu_items for insert
to authenticated
with check ((select public.is_admin()));

drop policy if exists "menu_items_admin_update" on public.menu_items;
create policy "menu_items_admin_update"
on public.menu_items for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "menu_items_admin_delete" on public.menu_items;
create policy "menu_items_admin_delete"
on public.menu_items for delete
to authenticated
using ((select public.is_admin()));
