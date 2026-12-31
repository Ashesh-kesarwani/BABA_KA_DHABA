-- ============================================================================
-- BABA KA DHABA: Step 3 — Variant-Level Kitchen Station Routing &
-- Strict Multi-Outlet Filtering + RLS Security
-- Run AFTER 20261231010000_rbac_audit_logs.sql (or the combined Step 1+2 SQL).
-- Safe & idempotent (re-runnable with IF NOT EXISTS / constraint guards).
-- ============================================================================

-- ============================================================================
-- 1. Roles: add 'kitchen' role alongside admin, manager, cashier
-- ============================================================================
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('admin', 'manager', 'cashier', 'kitchen'));

-- ============================================================================
-- 2. Default outlet & outlet_id columns across operational/financial tables
-- ============================================================================
insert into public.outlets (name, city, active)
select 'Main Outlet', '', true
where not exists (select 1 from public.outlets);

create or replace function public.default_outlet_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select id
  from public.outlets
  order by case when active then 0 else 1 end, created_at asc
  limit 1;
$$;

revoke all on function public.default_outlet_id() from public, anon;
grant execute on function public.default_outlet_id() to authenticated;

-- Assign primary outlet to staff profiles
alter table public.profiles
  add column if not exists outlet_id uuid references public.outlets (id) on delete set null;

-- Optional multi-outlet assignments for managers
create table if not exists public.user_outlets (
  user_id uuid not null references public.profiles (id) on delete cascade,
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, outlet_id)
);

create index if not exists user_outlets_outlet_id_idx on public.user_outlets (outlet_id);

-- Per-outlet menu availability overrides (menu catalog remains shared across outlets)
create table if not exists public.outlet_menu_items (
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  menu_item_id uuid not null references public.menu_items (id) on delete cascade,
  available boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (outlet_id, menu_item_id)
);

create index if not exists outlet_menu_items_menu_item_id_idx on public.outlet_menu_items (menu_item_id);

-- Add outlet_id to every operational & financial table
alter table public.tables
  add column if not exists outlet_id uuid references public.outlets (id) on delete restrict;
alter table public.orders
  add column if not exists outlet_id uuid references public.outlets (id) on delete restrict;
alter table public.bills
  add column if not exists outlet_id uuid references public.outlets (id) on delete restrict;
alter table public.kots
  add column if not exists outlet_id uuid references public.outlets (id) on delete restrict;
alter table public.stock_items
  add column if not exists outlet_id uuid references public.outlets (id) on delete restrict;
alter table public.audit_logs
  add column if not exists outlet_id uuid references public.outlets (id) on delete set null;

do $$
begin
  if to_regclass('public.quick_orders') is not null then
    alter table public.quick_orders
      add column if not exists outlet_id uuid references public.outlets (id) on delete set null;
  end if;
  if to_regclass('public.quick_bills') is not null then
    alter table public.quick_bills
      add column if not exists outlet_id uuid references public.outlets (id) on delete set null;
  end if;
  if to_regclass('public.daily_tasks') is not null then
    alter table public.daily_tasks
      add column if not exists outlet_id uuid references public.outlets (id) on delete cascade;
  end if;
  if to_regclass('public.qr_order_requests') is not null then
    alter table public.qr_order_requests
      add column if not exists outlet_id uuid references public.outlets (id) on delete cascade;
  end if;
  if to_regclass('public.reservations') is not null then
    alter table public.reservations
      add column if not exists outlet_id uuid references public.outlets (id) on delete cascade;
  end if;
  if to_regclass('public.wastage_logs') is not null then
    alter table public.wastage_logs
      add column if not exists outlet_id uuid references public.outlets (id) on delete set null;
  end if;
  if to_regclass('public.purchase_orders') is not null then
    alter table public.purchase_orders
      add column if not exists outlet_id uuid references public.outlets (id) on delete set null;
  end if;
end
$$;

-- Backfill existing NULL outlet_id rows to the default outlet so no existing data disappears
do $$
declare
  v_default uuid := public.default_outlet_id();
begin
  if v_default is not null then
    update public.profiles set outlet_id = v_default where outlet_id is null and role <> 'admin';
    update public.tables set outlet_id = v_default where outlet_id is null;
    update public.orders o
    set outlet_id = coalesce(
      (select t.outlet_id from public.tables t where t.id = o.table_id),
      v_default
    )
    where o.outlet_id is null;
    update public.bills b
    set outlet_id = coalesce(
      (select o.outlet_id from public.orders o where o.id = b.order_id),
      v_default
    )
    where b.outlet_id is null;
    update public.kots k
    set outlet_id = coalesce(
      (select o.outlet_id from public.orders o where o.id = k.order_id),
      (select t.outlet_id from public.tables t where t.id = k.table_id),
      v_default
    )
    where k.outlet_id is null;
    update public.stock_items set outlet_id = v_default where outlet_id is null;
    update public.audit_logs a
    set outlet_id = coalesce(
      (select o.outlet_id from public.orders o where o.id = a.order_id),
      (select b.outlet_id from public.bills b where b.id = a.bill_id),
      (select k.outlet_id from public.kots k where k.id = a.kot_id),
      v_default
    )
    where a.outlet_id is null;

    if to_regclass('public.quick_orders') is not null then
      update public.quick_orders set outlet_id = v_default where outlet_id is null;
    end if;
    if to_regclass('public.quick_bills') is not null then
      update public.quick_bills set outlet_id = v_default where outlet_id is null;
    end if;
    if to_regclass('public.daily_tasks') is not null then
      update public.daily_tasks set outlet_id = v_default where outlet_id is null;
    end if;
    if to_regclass('public.qr_order_requests') is not null then
      update public.qr_order_requests q
      set outlet_id = coalesce(
        (select t.outlet_id from public.tables t where t.id = q.table_id),
        v_default
      )
      where q.outlet_id is null;
    end if;
    if to_regclass('public.reservations') is not null then
      update public.reservations set outlet_id = v_default where outlet_id is null;
    end if;
    if to_regclass('public.wastage_logs') is not null then
      update public.wastage_logs set outlet_id = v_default where outlet_id is null;
    end if;
    if to_regclass('public.purchase_orders') is not null then
      update public.purchase_orders set outlet_id = v_default where outlet_id is null;
    end if;
  end if;
end
$$;

-- Scope table names uniquely per outlet (instead of globally)
drop index if exists public.tables_name_unique;
create unique index if not exists tables_outlet_name_unique
  on public.tables (outlet_id, lower(name));

create index if not exists profiles_outlet_id_idx on public.profiles (outlet_id);
create index if not exists tables_outlet_id_idx on public.tables (outlet_id);
create index if not exists orders_outlet_id_idx on public.orders (outlet_id);
create index if not exists bills_outlet_id_idx on public.bills (outlet_id);
create index if not exists kots_outlet_id_idx on public.kots (outlet_id);
create index if not exists stock_items_outlet_id_idx on public.stock_items (outlet_id);
create index if not exists audit_logs_outlet_id_idx on public.audit_logs (outlet_id);

-- Outlet access helper (used by RLS & all SECURITY DEFINER RPCs)
create or replace function public.can_access_outlet(p_outlet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when (select auth.uid()) is null then false
    when public.is_admin() then true
    when p_outlet_id is null then false
    when exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and outlet_id = p_outlet_id
    ) then true
    when exists (
      select 1 from public.user_outlets
      where user_id = (select auth.uid()) and outlet_id = p_outlet_id
    ) then true
    else false
  end;
$$;

revoke all on function public.can_access_outlet(uuid) from public, anon;
grant execute on function public.can_access_outlet(uuid) to authenticated;

-- Per-outlet menu availability helper
create or replace function public.is_menu_item_available_for_outlet(
  p_menu_item_id uuid,
  p_outlet_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select omi.available from public.outlet_menu_items omi
      where omi.outlet_id = p_outlet_id and omi.menu_item_id = p_menu_item_id),
    (select mi.available from public.menu_items mi where mi.id = p_menu_item_id),
    false
  );
$$;

revoke all on function public.is_menu_item_available_for_outlet(uuid, uuid) from public, anon;
grant execute on function public.is_menu_item_available_for_outlet(uuid, uuid) to authenticated;

-- ============================================================================
-- 3. Variant-Level Kitchen Station Routing & Notes/Add-ons Schema
-- ============================================================================
-- Expand allowed stations across all station columns (keep legacy values too)
alter table public.menu_item_gst_stations
  drop constraint if exists menu_item_gst_stations_station_check;
alter table public.menu_item_gst_stations
  add constraint menu_item_gst_stations_station_check
  check (station in ('tandoor', 'curry', 'chinese', 'beverage', 'dessert', 'kitchen', 'bar', 'bakery'));

-- Nullable variant-level station override (when NULL, falls back to parent item station)
alter table public.menu_variants
  add column if not exists kitchen_station text;

alter table public.menu_variants
  drop constraint if exists menu_variants_kitchen_station_check;
alter table public.menu_variants
  add constraint menu_variants_kitchen_station_check
  check (
    kitchen_station is null
    or kitchen_station in ('tandoor', 'curry', 'chinese', 'beverage', 'dessert', 'kitchen', 'bar', 'bakery')
  );

create index if not exists menu_variants_kitchen_station_idx on public.menu_variants (kitchen_station);

-- Per-line add-ons / special instructions on orders & KOTs
alter table public.order_items
  add column if not exists notes text not null default '';

alter table public.kots
  add column if not exists station text not null default 'kitchen';

alter table public.kots
  drop constraint if exists kots_station_check;
alter table public.kots
  add constraint kots_station_check
  check (station in ('tandoor', 'curry', 'chinese', 'beverage', 'dessert', 'kitchen', 'bar', 'bakery'));

create index if not exists kots_station_idx on public.kots (station);

alter table public.kot_items
  add column if not exists variant_id uuid references public.menu_variants (id) on delete set null,
  add column if not exists variant_name text not null default '',
  add column if not exists notes text not null default '';

alter table public.kot_items
  drop constraint if exists kot_items_station_check;
alter table public.kot_items
  add constraint kot_items_station_check
  check (station in ('tandoor', 'curry', 'chinese', 'beverage', 'dessert', 'kitchen', 'bar', 'bakery'));

-- Backfill KOT header station from its first kot_item if available
update public.kots k
set station = coalesce(
  (select ki.station from public.kot_items ki where ki.kot_id = k.id order by ki.created_at asc limit 1),
  'kitchen'
)
where k.station = 'kitchen';

do $$
begin
  if to_regclass('public.quick_order_items') is not null then
    alter table public.quick_order_items
      drop constraint if exists quick_order_items_station_check;
    alter table public.quick_order_items
      add constraint quick_order_items_station_check
      check (station in ('tandoor', 'curry', 'chinese', 'beverage', 'dessert', 'kitchen', 'bar', 'bakery'));
  end if;
end
$$;

-- ============================================================================
-- 4. Strict Multi-Outlet RLS Policies
-- ============================================================================
alter table public.user_outlets enable row level security;
revoke all on table public.user_outlets from anon, authenticated;
grant select, insert, delete on table public.user_outlets to authenticated;

drop policy if exists "user_outlets_read" on public.user_outlets;
create policy "user_outlets_read"
on public.user_outlets for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "user_outlets_admin_write" on public.user_outlets;
create policy "user_outlets_admin_write"
on public.user_outlets for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

alter table public.outlet_menu_items enable row level security;
revoke all on table public.outlet_menu_items from anon, authenticated;
grant select, insert, update, delete on table public.outlet_menu_items to authenticated;

drop policy if exists "outlet_menu_items_read" on public.outlet_menu_items;
create policy "outlet_menu_items_read"
on public.outlet_menu_items for select to authenticated
using ((select public.can_access_outlet(outlet_id)));

drop policy if exists "outlet_menu_items_admin_write" on public.outlet_menu_items;
create policy "outlet_menu_items_admin_write"
on public.outlet_menu_items for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

-- Outlets: non-admins only see assigned outlets
drop policy if exists "outlets_read" on public.outlets;
create policy "outlets_read"
on public.outlets for select to authenticated
using ((select public.can_access_outlet(id)));

drop policy if exists "outlets_admin" on public.outlets;
create policy "outlets_admin"
on public.outlets for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

-- Tables
drop policy if exists "tables_read" on public.tables;
create policy "tables_read"
on public.tables for select to authenticated
using ((select public.can_access_outlet(outlet_id)));

drop policy if exists "tables_admin_insert" on public.tables;
create policy "tables_admin_insert"
on public.tables for insert to authenticated
with check ((select public.is_admin()) and outlet_id is not null);

drop policy if exists "tables_admin_update" on public.tables;
create policy "tables_admin_update"
on public.tables for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()) and outlet_id is not null);

drop policy if exists "tables_admin_delete" on public.tables;
create policy "tables_admin_delete"
on public.tables for delete to authenticated
using ((select public.is_admin()));

-- Orders & Order Items (read scoped by outlet; writes remain RPC-only)
drop policy if exists "orders_read" on public.orders;
create policy "orders_read"
on public.orders for select to authenticated
using ((select public.can_access_outlet(outlet_id)));

drop policy if exists "order_items_read" on public.order_items;
create policy "order_items_read"
on public.order_items for select to authenticated
using (exists (
  select 1 from public.orders o
  where o.id = order_id and (select public.can_access_outlet(o.outlet_id))
));

-- Bills & Bill Items (read scoped by outlet; writes remain RPC-only)
drop policy if exists "bills_read" on public.bills;
create policy "bills_read"
on public.bills for select to authenticated
using ((select public.can_access_outlet(outlet_id)));

drop policy if exists "bill_items_read" on public.bill_items;
create policy "bill_items_read"
on public.bill_items for select to authenticated
using (exists (
  select 1 from public.bills b
  where b.id = bill_id and (select public.can_access_outlet(b.outlet_id))
));

-- KOTs & KOT Items (read scoped by outlet; writes remain RPC-only)
drop policy if exists "kots_read" on public.kots;
create policy "kots_read"
on public.kots for select to authenticated
using ((select public.can_access_outlet(outlet_id)));

drop policy if exists "kot_items_read" on public.kot_items;
create policy "kot_items_read"
on public.kot_items for select to authenticated
using (exists (
  select 1 from public.kots k
  where k.id = kot_id and (select public.can_access_outlet(k.outlet_id))
));

-- Stock items (read scoped by outlet; admin write scoped by outlet)
drop policy if exists "stock_read" on public.stock_items;
drop policy if exists "stock_items_read" on public.stock_items;
create policy "stock_items_read"
on public.stock_items for select to authenticated
using ((select public.can_access_outlet(outlet_id)));

drop policy if exists "stock_admin" on public.stock_items;
drop policy if exists "stock_items_admin_write" on public.stock_items;
create policy "stock_items_admin_write"
on public.stock_items for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()) and outlet_id is not null);

-- Audit logs (Admin sees all; Manager only sees logs for assigned outlets)
drop policy if exists "audit_logs_admin_manager_read" on public.audit_logs;
create policy "audit_logs_admin_manager_read"
on public.audit_logs for select to authenticated
using (
  (select public.is_admin())
  or (
    (select public.is_admin_or_manager())
    and (select public.can_access_outlet(outlet_id))
  )
);

-- Legacy / expansion operational tables scoped by outlet
do $$
begin
  if to_regclass('public.quick_orders') is not null then
    drop policy if exists "quick_orders_staff_read" on public.quick_orders;
    create policy "quick_orders_staff_read"
      on public.quick_orders for select to authenticated
      using ((select public.can_access_outlet(outlet_id)));
  end if;

  if to_regclass('public.quick_bills') is not null then
    drop policy if exists "quick_bills_read" on public.quick_bills;
    drop policy if exists "quick_bills_staff_read" on public.quick_bills;
    create policy "quick_bills_staff_read"
      on public.quick_bills for select to authenticated
      using ((select public.can_access_outlet(outlet_id)));
  end if;

  if to_regclass('public.daily_tasks') is not null then
    drop policy if exists "daily_tasks_staff_all" on public.daily_tasks;
    create policy "daily_tasks_staff_all"
      on public.daily_tasks for all to authenticated
      using ((select public.can_access_outlet(outlet_id)))
      with check ((select public.can_access_outlet(outlet_id)));
  end if;

  if to_regclass('public.qr_order_requests') is not null then
    drop policy if exists "qr_requests_staff_all" on public.qr_order_requests;
    create policy "qr_requests_staff_all"
      on public.qr_order_requests for all to authenticated
      using ((select public.can_access_outlet(outlet_id)))
      with check ((select public.can_access_outlet(outlet_id)));
  end if;

  if to_regclass('public.reservations') is not null then
    drop policy if exists "reservations_staff_all" on public.reservations;
    create policy "reservations_staff_all"
      on public.reservations for all to authenticated
      using ((select public.can_access_outlet(outlet_id)))
      with check ((select public.can_access_outlet(outlet_id)));
  end if;
end
$$;

-- ============================================================================
-- 5. Staff Role & Outlet Assignment RPCs (Admin-only, audited)
-- ============================================================================
create or replace function public.update_staff_role(
  p_profile_id uuid,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old_role text;
  v_outlet_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_profile_id = (select auth.uid()) then
    raise exception 'cannot_change_self' using errcode = '42501';
  end if;
  if p_role not in ('manager', 'cashier', 'kitchen') then
    raise exception 'invalid_role' using errcode = '22023';
  end if;

  select role, outlet_id into v_old_role, v_outlet_id
  from public.profiles where id = p_profile_id for update;
  if not found or v_old_role = 'admin' then
    raise exception 'invalid_target' using errcode = '22023';
  end if;

  update public.profiles set role = p_role where id = p_profile_id;

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    'role_changed', 'staff', v_outlet_id, (select auth.uid()), (select auth.uid()),
    'Role updated by Admin',
    jsonb_build_object('target_user_id', p_profile_id, 'old_role', v_old_role, 'new_role', p_role)
  );
end;
$$;

revoke all on function public.update_staff_role(uuid, text) from public, anon;
grant execute on function public.update_staff_role(uuid, text) to authenticated;

create or replace function public.assign_staff_outlet(
  p_profile_id uuid,
  p_outlet_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old_outlet uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_outlet_id is null or not exists (select 1 from public.outlets where id = p_outlet_id) then
    raise exception 'invalid_outlet' using errcode = '22023';
  end if;

  select outlet_id into v_old_outlet from public.profiles where id = p_profile_id for update;
  if not found then
    raise exception 'invalid_target' using errcode = 'P0002';
  end if;

  update public.profiles set outlet_id = p_outlet_id where id = p_profile_id;

  insert into public.user_outlets (user_id, outlet_id)
  values (p_profile_id, p_outlet_id)
  on conflict (user_id, outlet_id) do nothing;

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    'role_changed', 'staff', p_outlet_id, (select auth.uid()), (select auth.uid()),
    'Staff assigned outlet updated',
    jsonb_build_object('target_user_id', p_profile_id, 'old_outlet_id', v_old_outlet, 'new_outlet_id', p_outlet_id)
  );
end;
$$;

revoke all on function public.assign_staff_outlet(uuid, uuid) from public, anon;
grant execute on function public.assign_staff_outlet(uuid, uuid) to authenticated;

-- ============================================================================
-- 6. Grouped Station KOT Routing + Variant / Notes Support
-- ============================================================================
create or replace function public.save_table_order(p_table_id uuid, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_table_outlet uuid;
  v_order_id uuid;
  v_item jsonb;
  v_menu_item_id uuid;
  v_variant_id uuid;
  v_variant_name text;
  v_notes text;
  v_quantity integer;
  v_keys text[] := '{}';
  v_key text;
  v_menu record;
  v_variant record;
  v_item_label text;
  v_price numeric(10, 2);
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'invalid_items' using errcode = '22023';
  end if;

  select outlet_id into v_table_outlet from public.tables where id = p_table_id for update;
  if not found then
    raise exception 'table_not_found' using errcode = 'P0002';
  end if;
  if not public.can_access_outlet(v_table_outlet) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select id into v_order_id
  from public.orders
  where table_id = p_table_id and order_type = 'dine_in' and status = 'open';

  if jsonb_array_length(p_items) = 0 then
    if v_order_id is not null then
      delete from public.orders where id = v_order_id;
    end if;
    return null;
  end if;

  if v_order_id is null then
    insert into public.orders (table_id, outlet_id, order_type, created_by)
    values (p_table_id, v_table_outlet, 'dine_in', (select auth.uid()))
    returning id into v_order_id;
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    begin
      v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
      v_quantity := (v_item ->> 'quantity')::integer;
      v_variant_id := nullif(btrim(coalesce(v_item ->> 'variant_id', '')), '')::uuid;
      v_variant_name := btrim(coalesce(left(v_item ->> 'variant_name', 40), ''));
      v_notes := btrim(coalesce(left(v_item ->> 'notes', 200), ''));
    exception when others then
      raise exception 'invalid_items' using errcode = '22023';
    end;

    if v_menu_item_id is null or v_quantity is null or v_quantity < 1 or v_quantity > 999 then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    select id, name, price into v_menu from public.menu_items where id = v_menu_item_id;
    if not found or not public.is_menu_item_available_for_outlet(v_menu_item_id, v_table_outlet) then
      raise exception 'item_unavailable' using errcode = '22023';
    end if;

    if v_variant_id is not null then
      select id, name, price into v_variant
      from public.menu_variants where id = v_variant_id and menu_item_id = v_menu_item_id;
      if not found then
        raise exception 'invalid_variant' using errcode = '22023';
      end if;
      v_variant_name := v_variant.name;
      v_price := v_variant.price;
      v_item_label := left(v_menu.name || ' (' || v_variant.name || ')', 100);
    elsif v_variant_name <> '' then
      select id, name, price into v_variant
      from public.menu_variants where menu_item_id = v_menu_item_id and lower(name) = lower(v_variant_name);
      if not found then
        raise exception 'invalid_variant' using errcode = '22023';
      end if;
      v_variant_id := v_variant.id;
      v_variant_name := v_variant.name;
      v_price := v_variant.price;
      v_item_label := left(v_menu.name || ' (' || v_variant.name || ')', 100);
    else
      v_variant_id := null;
      v_variant_name := '';
      v_price := v_menu.price;
      v_item_label := v_menu.name;
    end if;

    v_key := v_menu_item_id::text || '::' || v_variant_name;
    if v_key = any(v_keys) then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    insert into public.order_items (
      order_id, menu_item_id, variant_id, variant_name, item_name, notes, unit_price, quantity
    ) values (
      v_order_id, v_menu.id, v_variant_id, v_variant_name, v_item_label, v_notes, v_price, v_quantity
    )
    on conflict (order_id, menu_item_id, variant_name) do update
      set quantity = excluded.quantity,
          variant_id = excluded.variant_id,
          notes = excluded.notes;

    v_keys := array_append(v_keys, v_key);
  end loop;

  delete from public.order_items
  where order_id = v_order_id
    and (menu_item_id is null or not ((menu_item_id::text || '::' || variant_name) = any(v_keys)));

  update public.orders set updated_at = now() where id = v_order_id;
  return v_order_id;
end;
$$;

revoke all on function public.save_table_order(uuid, jsonb) from public, anon;
grant execute on function public.save_table_order(uuid, jsonb) to authenticated;

-- Fixed create_kot(): splits unsent order lines into separate KOTs per resolved kitchen_station
-- Variant station (menu_variants.kitchen_station) overrides parent item station (menu_item_gst_stations.station)
create or replace function public.create_kot(p_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders;
  v_label text;
  v_station text;
  v_kot_id uuid;
  v_first_kot_id uuid := null;
  v_kot_number text;
  v_pending integer;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_order_id is null then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if not public.can_access_outlet(v_order.outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_order.order_type = 'dine_in' and v_order.status <> 'open' then
    raise exception 'order_not_open' using errcode = '22023';
  end if;
  if v_order.fulfillment_status = 'cancelled' or v_order.status in ('closed', 'voided') then
    raise exception 'order_not_open' using errcode = '22023';
  end if;

  select count(*) into v_pending
  from public.order_items where order_id = p_order_id and quantity > sent_quantity;
  if v_pending = 0 then
    raise exception 'nothing_to_send' using errcode = '22023';
  end if;

  if v_order.order_type = 'dine_in' then
    select name into v_label from public.tables where id = v_order.table_id;
    if not found then
      raise exception 'table_not_found' using errcode = 'P0002';
    end if;
  else
    v_label := left(
      initcap(v_order.order_type) || ' · ' || coalesce(nullif(v_order.order_number, ''), nullif(v_order.customer_name, ''), 'Order'),
      60
    );
  end if;

  for v_station in
    select distinct
      coalesce(mv_id.kitchen_station, mv_name.kitchen_station, gs.station, 'kitchen') as resolved_station
    from public.order_items oi
    left join public.menu_variants mv_id on mv_id.id = oi.variant_id
    left join public.menu_variants mv_name
      on oi.variant_id is null
      and oi.variant_name <> ''
      and mv_name.menu_item_id = oi.menu_item_id
      and lower(mv_name.name) = lower(oi.variant_name)
    left join public.menu_item_gst_stations gs on gs.menu_item_id = oi.menu_item_id
    where oi.order_id = p_order_id and oi.quantity > oi.sent_quantity
    order by resolved_station
  loop
    v_kot_number := 'KOT-' || lpad(nextval('public.kot_number_seq')::text, 6, '0');

    insert into public.kots (
      kot_number, order_id, table_id, outlet_id, table_name, order_type, station, created_by
    ) values (
      v_kot_number, p_order_id, v_order.table_id, v_order.outlet_id,
      v_label, v_order.order_type, v_station, (select auth.uid())
    ) returning id into v_kot_id;

    if v_first_kot_id is null then
      v_first_kot_id := v_kot_id;
    end if;

    insert into public.kot_items (
      kot_id, menu_item_id, variant_id, variant_name, item_name, notes, quantity, station
    )
    select
      v_kot_id,
      oi.menu_item_id,
      coalesce(oi.variant_id, mv_name.id),
      coalesce(nullif(oi.variant_name, ''), mv_name.name, ''),
      oi.item_name,
      coalesce(oi.notes, ''),
      oi.quantity - oi.sent_quantity,
      v_station
    from public.order_items oi
    left join public.menu_variants mv_id on mv_id.id = oi.variant_id
    left join public.menu_variants mv_name
      on oi.variant_id is null
      and oi.variant_name <> ''
      and mv_name.menu_item_id = oi.menu_item_id
      and lower(mv_name.name) = lower(oi.variant_name)
    left join public.menu_item_gst_stations gs on gs.menu_item_id = oi.menu_item_id
    where oi.order_id = p_order_id
      and oi.quantity > oi.sent_quantity
      and coalesce(mv_id.kitchen_station, mv_name.kitchen_station, gs.station, 'kitchen') = v_station
    order by oi.created_at, oi.id;
  end loop;

  update public.order_items
  set sent_quantity = quantity
  where order_id = p_order_id and quantity > sent_quantity;

  update public.orders set updated_at = now() where id = p_order_id;
  return v_first_kot_id;
end;
$$;

revoke all on function public.create_kot(uuid) from public, anon;
grant execute on function public.create_kot(uuid) to authenticated;

create or replace function public.mark_kot_ready(p_kot_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_outlet_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_kot_id is null then
    raise exception 'kot_not_found' using errcode = 'P0002';
  end if;

  select outlet_id into v_outlet_id from public.kots where id = p_kot_id for update;
  if not found then
    raise exception 'kot_not_found' using errcode = 'P0002';
  end if;
  if not public.can_access_outlet(v_outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.kots set status = 'ready' where id = p_kot_id and status = 'pending';
  return p_kot_id;
end;
$$;

revoke all on function public.mark_kot_ready(uuid) from public, anon;
grant execute on function public.mark_kot_ready(uuid) to authenticated;

-- ============================================================================
-- 7. Outlet-Scoped Unified Quick Orders, Billing, Split, Shift, Merge & QR RPCs
-- ============================================================================
drop function if exists public.create_quick_order_unified(text, text, text, text, text, numeric, text, jsonb, boolean, text, text);

create or replace function public.create_quick_order_unified(
  p_order_type text,
  p_customer_name text,
  p_phone text,
  p_address text,
  p_discount_type text,
  p_discount_value numeric,
  p_payment_mode text,
  p_items jsonb,
  p_send_kot boolean default true,
  p_override_pin text default null,
  p_discount_reason text default '',
  p_outlet_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_outlet_id uuid;
  v_name text := btrim(coalesce(left(p_customer_name, 80), ''));
  v_phone text := btrim(coalesce(left(p_phone, 20), ''));
  v_address text := btrim(coalesce(left(p_address, 240), ''));
  v_order_number text;
  v_order_id uuid;
  v_entry jsonb;
  v_menu_item_id uuid;
  v_variant_id uuid;
  v_variant_name text;
  v_notes text;
  v_qty integer;
  v_keys text[] := '{}';
  v_key text;
  v_menu record;
  v_variant record;
  v_unit_price numeric(10, 2);
  v_item_label text;
  v_subtotal numeric(14, 2) := 0;
  v_discount numeric(14, 2) := 0;
  v_discount_pct numeric(7, 2) := 0;
  v_max_cashier_pct numeric(5, 2) := 0;
  v_is_priv boolean := public.is_admin_or_manager();
  v_approved_by uuid := null;
  v_override_used boolean := false;
  v_reason text := btrim(coalesce(left(p_discount_reason, 240), ''));
begin
  if v_uid is null then
    raise exception 'login_required' using errcode = '42501';
  end if;

  if public.is_admin() then
    v_outlet_id := coalesce(p_outlet_id, public.default_outlet_id());
  else
    select coalesce(
      case when p_outlet_id is not null and public.can_access_outlet(p_outlet_id) then p_outlet_id else null end,
      (select outlet_id from public.profiles where id = v_uid),
      public.default_outlet_id()
    ) into v_outlet_id;
  end if;

  if v_outlet_id is null or not public.can_access_outlet(v_outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_order_type is null or p_order_type not in ('takeaway', 'delivery') then
    raise exception 'invalid_order_type' using errcode = '22023';
  end if;
  if v_name = '' then
    raise exception 'customer_name_required' using errcode = '22023';
  end if;
  if p_discount_type is null or p_discount_type not in ('amount', 'percent') then
    raise exception 'invalid_discount' using errcode = '22023';
  end if;
  if p_discount_value is null or p_discount_value < 0 then
    raise exception 'invalid_discount' using errcode = '22023';
  end if;
  if p_payment_mode is null or p_payment_mode not in ('cash', 'upi', 'card') then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty_order' using errcode = '22023';
  end if;

  v_order_number := case when p_order_type = 'delivery' then 'DL-' else 'TW-' end
    || lpad(nextval('public.quick_order_seq')::text, 6, '0');

  insert into public.orders (
    table_id, outlet_id, order_type, order_number, status, fulfillment_status,
    customer_name, phone, address,
    discount_type, discount_value, payment_mode, created_by
  ) values (
    null, v_outlet_id, p_order_type, v_order_number, 'open', 'preparing',
    v_name, v_phone, v_address,
    p_discount_type, round(p_discount_value, 2), p_payment_mode, v_uid
  ) returning id into v_order_id;

  for v_entry in select * from jsonb_array_elements(p_items) loop
    begin
      v_menu_item_id := (v_entry ->> 'menu_item_id')::uuid;
      v_qty := (v_entry ->> 'quantity')::integer;
      v_variant_id := nullif(btrim(coalesce(v_entry ->> 'variant_id', '')), '')::uuid;
      v_variant_name := btrim(coalesce(left(v_entry ->> 'variant_name', 40), ''));
      v_notes := btrim(coalesce(left(v_entry ->> 'notes', 200), ''));
    exception when others then
      raise exception 'invalid_items' using errcode = '22023';
    end;

    if v_menu_item_id is null or v_qty is null or v_qty < 1 or v_qty > 999 then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    select id, name, price into v_menu from public.menu_items where id = v_menu_item_id;
    if not found or not public.is_menu_item_available_for_outlet(v_menu_item_id, v_outlet_id) then
      raise exception 'item_unavailable' using errcode = '22023';
    end if;

    if v_variant_id is not null then
      select id, name, price into v_variant
      from public.menu_variants where id = v_variant_id and menu_item_id = v_menu_item_id;
      if not found then
        raise exception 'invalid_variant' using errcode = '22023';
      end if;
      v_variant_name := v_variant.name;
      v_unit_price := v_variant.price;
      v_item_label := left(v_menu.name || ' (' || v_variant.name || ')', 100);
    elsif v_variant_name <> '' then
      select id, name, price into v_variant
      from public.menu_variants where menu_item_id = v_menu_item_id and lower(name) = lower(v_variant_name);
      if not found then
        raise exception 'invalid_variant' using errcode = '22023';
      end if;
      v_variant_id := v_variant.id;
      v_variant_name := v_variant.name;
      v_unit_price := v_variant.price;
      v_item_label := left(v_menu.name || ' (' || v_variant.name || ')', 100);
    else
      v_variant_id := null;
      v_variant_name := '';
      v_unit_price := v_menu.price;
      v_item_label := v_menu.name;
    end if;

    v_key := v_menu_item_id::text || '::' || lower(v_variant_name);
    if v_key = any(v_keys) then
      raise exception 'invalid_items' using errcode = '22023';
    end if;
    v_keys := array_append(v_keys, v_key);

    v_subtotal := v_subtotal + round(v_unit_price * v_qty, 2);

    insert into public.order_items (
      order_id, menu_item_id, variant_id, variant_name,
      item_name, notes, unit_price, quantity, sent_quantity
    ) values (
      v_order_id, v_menu.id, v_variant_id, v_variant_name,
      v_item_label, v_notes, v_unit_price, v_qty, 0
    );
  end loop;

  if p_discount_type = 'percent' then
    if p_discount_value > 100 then
      raise exception 'invalid_discount' using errcode = '22023';
    end if;
    v_discount := round(v_subtotal * p_discount_value / 100, 2);
  else
    if p_discount_value > v_subtotal then
      raise exception 'invalid_discount' using errcode = '22023';
    end if;
    v_discount := round(p_discount_value, 2);
  end if;

  select coalesce(cashier_max_discount_pct, 0) into v_max_cashier_pct from public.settings where id = 1;
  v_discount_pct := case when v_subtotal > 0 then round(v_discount * 100 / v_subtotal, 2) else 0 end;

  if v_discount > 0 then
    if v_is_priv or v_discount_pct <= v_max_cashier_pct then
      v_approved_by := v_uid;
    else
      if p_override_pin is null or btrim(p_override_pin) = '' then
        raise exception 'discount_override_required' using errcode = '42501';
      end if;
      if v_reason = '' then
        raise exception 'reason_required' using errcode = '22023';
      end if;
      v_approved_by := public._verify_manager_pin(p_override_pin);
      if v_approved_by is null then
        raise exception 'invalid_manager_pin' using errcode = '42501';
      end if;
      v_override_used := true;
    end if;

    insert into public.audit_logs (
      action, entity_type, order_id, outlet_id, performed_by, approved_by, reason, metadata
    ) values (
      case when v_override_used then 'discount_overridden' else 'discount_applied' end,
      'order', v_order_id, v_outlet_id, v_uid, v_approved_by,
      coalesce(nullif(v_reason, ''), case when v_is_priv then 'Applied by Admin/Manager' else 'Within cashier limit' end),
      jsonb_build_object(
        'order_number', v_order_number, 'order_type', p_order_type,
        'original_amount', v_subtotal, 'discount_type', p_discount_type,
        'discount_value', round(p_discount_value, 2), 'discount_amount', v_discount,
        'effective_pct', v_discount_pct, 'threshold_pct', v_max_cashier_pct,
        'approval_method', case when v_override_used then 'pin_override' when v_is_priv then 'direct' else 'within_limit' end
      )
    );
  end if;

  if coalesce(p_send_kot, true) then
    perform public.create_kot(v_order_id);
  end if;

  return v_order_id;
end;
$$;

revoke all on function public.create_quick_order_unified(text, text, text, text, text, numeric, text, jsonb, boolean, text, text, uuid) from public, anon;
grant execute on function public.create_quick_order_unified(text, text, text, text, text, numeric, text, jsonb, boolean, text, text, uuid) to authenticated;

-- create_bill: scoped by outlet_id for authorization, stock deduction, bills & audit_logs
create or replace function public.create_bill(
  p_order_id uuid,
  p_discount_type text,
  p_discount_value numeric,
  p_payment_mode text,
  p_override_pin text default null,
  p_discount_reason text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_order public.orders;
  v_table_name text;
  v_subtotal numeric(14, 2);
  v_discount numeric(14, 2);
  v_discount_pct numeric(7, 2) := 0;
  v_max_cashier_pct numeric(5, 2) := 0;
  v_global_gst numeric(5, 2);
  v_taxable numeric(14, 2);
  v_ratio numeric := 1;
  v_cgst numeric(14, 2) := 0;
  v_sgst numeric(14, 2) := 0;
  v_gst numeric(14, 2) := 0;
  v_effective_rate numeric(5, 2);
  v_total numeric(14, 2);
  v_bill_id uuid;
  v_bill_number text;
  v_item_count integer;
  v_oi record;
  v_recipe record;
  v_line_rate numeric(5, 2);
  v_line_taxable numeric(14, 2);
  v_line_cgst numeric(14, 2);
  v_is_priv boolean := public.is_admin_or_manager();
  v_approved_by uuid := null;
  v_override_used boolean := false;
  v_reason text := btrim(coalesce(left(p_discount_reason, 240), ''));
begin
  if v_uid is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_order_id is null then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if p_discount_type is null or p_discount_type not in ('amount', 'percent') then
    raise exception 'invalid_discount' using errcode = '22023';
  end if;
  if p_payment_mode is null or p_payment_mode not in ('cash', 'upi', 'card') then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;
  if p_discount_value is null or p_discount_value < 0 then
    raise exception 'invalid_discount' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if not public.can_access_outlet(v_order.outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_order.status <> 'open' then
    raise exception 'already_billed' using errcode = '23505';
  end if;
  if exists (select 1 from public.bills where order_id = p_order_id) then
    raise exception 'already_billed' using errcode = '23505';
  end if;

  select count(*) into v_item_count from public.order_items where order_id = p_order_id;
  if v_item_count = 0 then
    raise exception 'empty_order' using errcode = '22023';
  end if;

  select round(coalesce(sum(round(unit_price * quantity, 2)), 0), 2)
  into v_subtotal from public.order_items where order_id = p_order_id;

  if p_discount_type = 'percent' then
    if p_discount_value > 100 then
      raise exception 'invalid_discount' using errcode = '22023';
    end if;
    v_discount := round(v_subtotal * p_discount_value / 100, 2);
  else
    if p_discount_value > v_subtotal then
      raise exception 'invalid_discount' using errcode = '22023';
    end if;
    v_discount := round(p_discount_value, 2);
  end if;

  select coalesce(gst_rate, 5), coalesce(cashier_max_discount_pct, 0)
  into v_global_gst, v_max_cashier_pct from public.settings where id = 1;
  if not found then
    v_global_gst := 5;
    v_max_cashier_pct := 0;
  end if;

  v_discount_pct := case when v_subtotal > 0 then round(v_discount * 100 / v_subtotal, 2) else 0 end;

  if v_discount > 0 then
    if v_is_priv or v_discount_pct <= v_max_cashier_pct then
      v_approved_by := v_uid;
    else
      if p_override_pin is null or btrim(p_override_pin) = '' then
        raise exception 'discount_override_required' using errcode = '42501';
      end if;
      if v_reason = '' then
        raise exception 'reason_required' using errcode = '22023';
      end if;
      v_approved_by := public._verify_manager_pin(p_override_pin);
      if v_approved_by is null then
        raise exception 'invalid_manager_pin' using errcode = '42501';
      end if;
      v_override_used := true;
    end if;
  end if;

  -- Strictly deduct stock scoped to this order's outlet_id
  for v_oi in select * from public.order_items where order_id = p_order_id loop
    if v_oi.menu_item_id is not null then
      for v_recipe in
        select r.* from public.recipes r
        join public.stock_items si on si.id = r.stock_item_id
        where r.menu_item_id = v_oi.menu_item_id
          and si.outlet_id = v_order.outlet_id
      loop
        update public.stock_items
        set quantity = quantity - (v_recipe.quantity * v_oi.quantity),
            updated_at = now()
        where id = v_recipe.stock_item_id
          and outlet_id = v_order.outlet_id
          and quantity >= (v_recipe.quantity * v_oi.quantity);
        if not found then
          raise exception 'insufficient_stock' using errcode = '22023';
        end if;
      end loop;
    end if;
  end loop;

  v_taxable := round(v_subtotal - v_discount, 2);
  v_ratio := case when v_subtotal > 0 then v_taxable / v_subtotal else 0 end;

  for v_oi in select * from public.order_items where order_id = p_order_id loop
    select coalesce(gs.gst_rate, v_global_gst) into v_line_rate
    from public.menu_item_gst_stations gs where gs.menu_item_id = v_oi.menu_item_id;
    if not found then
      v_line_rate := v_global_gst;
    end if;
    v_line_taxable := round(v_oi.unit_price * v_oi.quantity * v_ratio, 2);
    v_line_cgst := round(v_line_taxable * v_line_rate / 200, 2);
    v_cgst := v_cgst + v_line_cgst;
    v_sgst := v_sgst + v_line_cgst;
  end loop;

  v_gst := v_cgst + v_sgst;
  v_total := round(v_taxable + v_gst, 2);
  v_effective_rate := case when v_taxable > 0 then round(v_gst * 100 / v_taxable, 2) else v_global_gst end;

  if v_order.order_type = 'dine_in' then
    select name into v_table_name from public.tables where id = v_order.table_id;
    v_table_name := coalesce(v_table_name, 'Table');
  else
    v_table_name := initcap(v_order.order_type) || ' · '
      || coalesce(nullif(v_order.customer_name, ''), nullif(v_order.order_number, ''), 'Guest');
  end if;

  v_bill_number := case
    when v_order.order_type = 'takeaway' then 'DD-TW-'
    when v_order.order_type = 'delivery' then 'DD-DL-'
    else 'DD-'
  end || lpad(nextval('public.bill_number_seq')::text, 6, '0');

  insert into public.bills (
    bill_number, order_id, table_id, outlet_id, table_name, order_type,
    customer_name, phone, address, status, is_deleted,
    subtotal, discount_type, discount_value, discount_amount,
    discount_reason, discount_approved_by,
    gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total,
    payment_mode, created_by
  ) values (
    v_bill_number, p_order_id, v_order.table_id, v_order.outlet_id, left(v_table_name, 120), v_order.order_type,
    v_order.customer_name, v_order.phone, v_order.address, 'paid', false,
    v_subtotal, p_discount_type, round(p_discount_value, 2), v_discount,
    v_reason, v_approved_by,
    v_effective_rate, v_taxable, v_cgst, v_sgst, v_gst, v_total,
    p_payment_mode, v_uid
  ) returning id into v_bill_id;

  insert into public.bill_items (
    bill_id, menu_item_id, variant_id, variant_name, item_name, unit_price, quantity, line_total
  )
  select
    v_bill_id, menu_item_id, variant_id, variant_name, item_name, unit_price, quantity, round(unit_price * quantity, 2)
  from public.order_items where order_id = p_order_id order by created_at, id;

  update public.orders
  set status = 'paid', discount_type = p_discount_type, discount_value = round(p_discount_value, 2),
      payment_mode = p_payment_mode,
      fulfillment_status = case when order_type in ('takeaway', 'delivery') then 'completed' else fulfillment_status end,
      updated_at = now()
  where id = p_order_id;

  if v_discount > 0 then
    insert into public.audit_logs (
      action, entity_type, order_id, bill_id, outlet_id, performed_by, approved_by, reason, metadata
    ) values (
      case when v_override_used then 'discount_overridden' else 'discount_applied' end,
      'bill', p_order_id, v_bill_id, v_order.outlet_id, v_uid, v_approved_by,
      coalesce(nullif(v_reason, ''), case when v_is_priv then 'Applied by Admin/Manager' else 'Within cashier limit' end),
      jsonb_build_object(
        'bill_number', v_bill_number, 'order_type', v_order.order_type,
        'original_amount', v_subtotal, 'discount_type', p_discount_type,
        'discount_value', round(p_discount_value, 2), 'discount_amount', v_discount,
        'effective_pct', v_discount_pct, 'threshold_pct', v_max_cashier_pct,
        'final_total', v_total,
        'approval_method', case when v_override_used then 'pin_override' when v_is_priv then 'direct' else 'within_limit' end
      )
    );
  end if;

  return v_bill_id;
end;
$$;

revoke all on function public.create_bill(uuid, text, numeric, text, text, text) from public, anon;
grant execute on function public.create_bill(uuid, text, numeric, text, text, text) to authenticated;

create or replace function public.create_split_bill(
  p_order_id uuid,
  p_items jsonb,
  p_payment_mode text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders;
  v_table_name text;
  v_entry jsonb;
  v_order_item_id uuid;
  v_split_qty integer;
  v_oi public.order_items;
  v_recipe record;
  v_global_gst numeric(5, 2);
  v_line_rate numeric(5, 2);
  v_line_total numeric(14, 2);
  v_subtotal numeric(14, 2) := 0;
  v_cgst numeric(14, 2) := 0;
  v_sgst numeric(14, 2) := 0;
  v_gst numeric(14, 2) := 0;
  v_total numeric(14, 2);
  v_effective_rate numeric(5, 2);
  v_split_order_id uuid;
  v_bill_id uuid;
  v_bill_number text;
  v_remaining integer;
  v_selected_items jsonb := '[]'::jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_payment_mode is null or p_payment_mode not in ('cash', 'upi', 'card') then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty_split' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.status <> 'open' then
    raise exception 'order_not_open' using errcode = '22023';
  end if;
  if not public.can_access_outlet(v_order.outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select gst_rate into v_global_gst from public.settings where id = 1;
  if not found then
    v_global_gst := 5;
  end if;

  insert into public.orders (table_id, outlet_id, order_type, status, created_by)
  values (v_order.table_id, v_order.outlet_id, 'dine_in', 'paid', (select auth.uid()))
  returning id into v_split_order_id;

  for v_entry in select * from jsonb_array_elements(p_items) loop
    v_order_item_id := (v_entry ->> 'order_item_id')::uuid;
    v_split_qty := (v_entry ->> 'quantity')::integer;

    if v_order_item_id is null or v_split_qty is null or v_split_qty < 1 then
      raise exception 'invalid_split' using errcode = '22023';
    end if;

    select * into v_oi from public.order_items
    where id = v_order_item_id and order_id = p_order_id for update;
    if not found or v_split_qty > v_oi.quantity then
      raise exception 'invalid_split' using errcode = '22023';
    end if;

    for v_recipe in
      select r.* from public.recipes r
      join public.stock_items si on si.id = r.stock_item_id
      where r.menu_item_id = v_oi.menu_item_id and si.outlet_id = v_order.outlet_id
    loop
      update public.stock_items
      set quantity = quantity - (v_recipe.quantity * v_split_qty), updated_at = now()
      where id = v_recipe.stock_item_id and outlet_id = v_order.outlet_id
        and quantity >= (v_recipe.quantity * v_split_qty);
      if not found then
        raise exception 'insufficient_stock' using errcode = '22023';
      end if;
    end loop;

    select coalesce(gs.gst_rate, v_global_gst) into v_line_rate
    from public.menu_item_gst_stations gs where gs.menu_item_id = v_oi.menu_item_id;
    if not found then
      v_line_rate := v_global_gst;
    end if;

    v_line_total := round(v_oi.unit_price * v_split_qty, 2);
    v_subtotal := v_subtotal + v_line_total;
    v_cgst := v_cgst + round(v_line_total * v_line_rate / 200, 2);
    v_sgst := v_sgst + round(v_line_total * v_line_rate / 200, 2);

    v_selected_items := v_selected_items || jsonb_build_object(
      'menu_item_id', v_oi.menu_item_id, 'variant_id', v_oi.variant_id,
      'variant_name', v_oi.variant_name, 'item_name', v_oi.item_name,
      'unit_price', v_oi.unit_price, 'quantity', v_split_qty, 'line_total', v_line_total
    );

    if v_split_qty = v_oi.quantity then
      delete from public.order_items where id = v_oi.id;
    else
      update public.order_items
      set quantity = quantity - v_split_qty,
          sent_quantity = greatest(0, sent_quantity - v_split_qty)
      where id = v_oi.id;
    end if;
  end loop;

  v_gst := v_cgst + v_sgst;
  v_total := round(v_subtotal + v_gst, 2);
  v_effective_rate := case when v_subtotal > 0 then round(v_gst * 100 / v_subtotal, 2) else v_global_gst end;

  select name into v_table_name from public.tables where id = v_order.table_id;
  v_bill_number := 'DD-' || lpad(nextval('public.bill_number_seq')::text, 6, '0');

  insert into public.bills (
    bill_number, order_id, table_id, outlet_id, table_name, order_type,
    subtotal, discount_type, discount_value, discount_amount,
    gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total,
    payment_mode, created_by
  ) values (
    v_bill_number, v_split_order_id, v_order.table_id, v_order.outlet_id, coalesce(v_table_name, 'Table') || ' (Split)', 'dine_in',
    v_subtotal, 'amount', 0, 0,
    v_effective_rate, v_subtotal, v_cgst, v_sgst, v_gst, v_total,
    p_payment_mode, (select auth.uid())
  ) returning id into v_bill_id;

  insert into public.bill_items (
    bill_id, menu_item_id, variant_id, variant_name, item_name, unit_price, quantity, line_total
  )
  select
    v_bill_id,
    nullif(x ->> 'menu_item_id', '')::uuid,
    nullif(x ->> 'variant_id', '')::uuid,
    coalesce(x ->> 'variant_name', ''),
    x ->> 'item_name',
    (x ->> 'unit_price')::numeric,
    (x ->> 'quantity')::integer,
    (x ->> 'line_total')::numeric
  from jsonb_array_elements(v_selected_items) as x;

  select count(*) into v_remaining from public.order_items where order_id = p_order_id;
  if v_remaining = 0 then
    delete from public.orders where id = p_order_id;
  else
    update public.orders set updated_at = now() where id = p_order_id;
  end if;

  return v_bill_id;
end;
$$;

revoke all on function public.create_split_bill(uuid, jsonb, text) from public, anon;
grant execute on function public.create_split_bill(uuid, jsonb, text) to authenticated;

create or replace function public.shift_table_order(p_from_table_id uuid, p_to_table_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_from_outlet uuid;
  v_to_outlet uuid;
  v_order_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_from_table_id is null or p_to_table_id is null or p_from_table_id = p_to_table_id then
    raise exception 'invalid_tables' using errcode = '22023';
  end if;

  select outlet_id into v_from_outlet from public.tables where id = p_from_table_id for update;
  select outlet_id into v_to_outlet from public.tables where id = p_to_table_id for update;
  if v_from_outlet is null or v_to_outlet is null or v_from_outlet <> v_to_outlet then
    raise exception 'cross_outlet_forbidden' using errcode = '42501';
  end if;
  if not public.can_access_outlet(v_from_outlet) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select id into v_order_id from public.orders where table_id = p_from_table_id and order_type = 'dine_in' and status = 'open' for update;
  if v_order_id is null then
    raise exception 'source_empty' using errcode = '22023';
  end if;
  if exists (select 1 from public.orders where table_id = p_to_table_id and order_type = 'dine_in' and status = 'open') then
    raise exception 'target_occupied' using errcode = '22023';
  end if;

  update public.orders set table_id = p_to_table_id, updated_at = now() where id = v_order_id;
  update public.kots set table_id = p_to_table_id where order_id = v_order_id;
  return v_order_id;
end;
$$;

revoke all on function public.shift_table_order(uuid, uuid) from public, anon;
grant execute on function public.shift_table_order(uuid, uuid) to authenticated;

create or replace function public.merge_table_orders(p_from_table_id uuid, p_to_table_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_from_outlet uuid;
  v_to_outlet uuid;
  v_from_order uuid;
  v_to_order uuid;
  v_line record;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_from_table_id is null or p_to_table_id is null or p_from_table_id = p_to_table_id then
    raise exception 'invalid_tables' using errcode = '22023';
  end if;

  select outlet_id into v_from_outlet from public.tables where id = p_from_table_id for update;
  select outlet_id into v_to_outlet from public.tables where id = p_to_table_id for update;
  if v_from_outlet is null or v_to_outlet is null or v_from_outlet <> v_to_outlet then
    raise exception 'cross_outlet_forbidden' using errcode = '42501';
  end if;
  if not public.can_access_outlet(v_from_outlet) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select id into v_from_order from public.orders where table_id = p_from_table_id and order_type = 'dine_in' and status = 'open' for update;
  select id into v_to_order from public.orders where table_id = p_to_table_id and order_type = 'dine_in' and status = 'open' for update;
  if v_from_order is null or v_to_order is null then
    raise exception 'both_tables_must_be_open' using errcode = '22023';
  end if;

  for v_line in select * from public.order_items where order_id = v_from_order loop
    insert into public.order_items (
      order_id, menu_item_id, variant_id, variant_name, item_name, notes, unit_price, quantity, sent_quantity
    ) values (
      v_to_order, v_line.menu_item_id, v_line.variant_id, v_line.variant_name,
      v_line.item_name, v_line.notes, v_line.unit_price, v_line.quantity, v_line.sent_quantity
    )
    on conflict (order_id, menu_item_id, variant_name) do update
      set quantity = least(999, public.order_items.quantity + excluded.quantity),
          sent_quantity = least(999, public.order_items.sent_quantity + excluded.sent_quantity);
  end loop;

  update public.kots set order_id = v_to_order, table_id = p_to_table_id where order_id = v_from_order;
  delete from public.orders where id = v_from_order;
  update public.orders set updated_at = now() where id = v_to_order;

  return v_to_order;
end;
$$;

revoke all on function public.merge_table_orders(uuid, uuid) from public, anon;
grant execute on function public.merge_table_orders(uuid, uuid) to authenticated;

create or replace function public.accept_qr_order_to_table(p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_req public.qr_order_requests;
  v_table_outlet uuid;
  v_order_id uuid;
  v_item jsonb;
  v_menu_item_id uuid;
  v_qty integer;
  v_mi record;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;

  select * into v_req from public.qr_order_requests where id = p_request_id for update;
  if not found then
    raise exception 'request_not_found' using errcode = 'P0002';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'already_processed' using errcode = '22023';
  end if;

  select outlet_id into v_table_outlet from public.tables where id = v_req.table_id for update;
  if not found then
    raise exception 'table_not_found' using errcode = 'P0002';
  end if;
  if not public.can_access_outlet(v_table_outlet) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select id into v_order_id from public.orders
  where table_id = v_req.table_id and order_type = 'dine_in' and status = 'open' for update;

  if v_order_id is null then
    insert into public.orders (table_id, outlet_id, order_type, created_by)
    values (v_req.table_id, v_table_outlet, 'dine_in', (select auth.uid()))
    returning id into v_order_id;
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(v_req.items, '[]'::jsonb)) loop
    v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
    v_qty := greatest(1, least(999, (v_item ->> 'quantity')::integer));

    select id, name, price into v_mi from public.menu_items where id = v_menu_item_id;
    if not found or not public.is_menu_item_available_for_outlet(v_menu_item_id, v_table_outlet) then
      continue;
    end if;

    insert into public.order_items (
      order_id, menu_item_id, variant_id, variant_name, item_name, unit_price, quantity
    ) values (
      v_order_id, v_mi.id, null, '', v_mi.name, v_mi.price, v_qty
    )
    on conflict (order_id, menu_item_id, variant_name) do update
      set quantity = least(999, public.order_items.quantity + excluded.quantity);
  end loop;

  update public.qr_order_requests set status = 'accepted' where id = p_request_id;
  update public.orders set updated_at = now() where id = v_order_id;

  if exists (select 1 from public.order_items where order_id = v_order_id and quantity > sent_quantity) then
    perform public.create_kot(v_order_id);
  end if;

  return v_order_id;
end;
$$;

revoke all on function public.accept_qr_order_to_table(uuid) from public, anon;
grant execute on function public.accept_qr_order_to_table(uuid) to authenticated;

-- Outlet-check void/cancel RPCs & preserve outlet_id in audit_logs
create or replace function public.void_bill(
  p_bill_id uuid,
  p_reason text,
  p_override_pin text default null
)
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_bill public.bills;
  v_reason text := btrim(coalesce(left(p_reason, 240), ''));
  v_is_priv boolean := public.is_admin_or_manager();
  v_approved_by uuid := null;
  v_override_used boolean := false;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if v_reason = '' then raise exception 'reason_required' using errcode = '22023'; end if;

  select * into v_bill from public.bills where id = p_bill_id for update;
  if not found then raise exception 'bill_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_bill.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_bill.status = 'voided' then raise exception 'already_voided' using errcode = '22023'; end if;

  if v_is_priv then
    v_approved_by := v_uid;
  elsif p_override_pin is not null and btrim(p_override_pin) <> '' then
    v_approved_by := public._verify_manager_pin(p_override_pin);
    if v_approved_by is null then raise exception 'invalid_manager_pin' using errcode = '42501'; end if;
    v_override_used := true;
  end if;

  if v_approved_by is not null then
    update public.bills set status = 'voided', is_deleted = true, void_reason = v_reason,
      voided_by = v_uid, voided_at = now(), approved_by = v_approved_by where id = p_bill_id;
    update public.orders set status = 'voided', is_deleted = true,
      fulfillment_status = case when order_type in ('takeaway', 'delivery') then 'cancelled' else fulfillment_status end,
      void_reason = v_reason, voided_by = v_uid, voided_at = now(), approved_by = v_approved_by, updated_at = now()
      where id = v_bill.order_id;
    update public.kots set status = 'voided', is_deleted = true, void_reason = v_reason,
      voided_by = v_uid, voided_at = now() where order_id = v_bill.order_id and status <> 'voided';
    insert into public.audit_logs (
      action, entity_type, order_id, bill_id, outlet_id, performed_by, approved_by, reason, metadata
    ) values (
      'bill_voided', 'bill', v_bill.order_id, p_bill_id, v_bill.outlet_id, v_uid, v_approved_by, v_reason,
      jsonb_build_object('bill_number', v_bill.bill_number, 'order_type', v_bill.order_type, 'total', v_bill.total,
        'approval_method', case when v_override_used then 'pin_override' else 'direct' end)
    );
    return 'voided';
  else
    update public.bills set status = 'void_requested', void_reason = v_reason,
      void_requested_by = v_uid, void_requested_at = now() where id = p_bill_id;
    update public.orders set void_reason = v_reason, void_requested_by = v_uid,
      void_requested_at = now(), updated_at = now() where id = v_bill.order_id;
    insert into public.audit_logs (
      action, entity_type, order_id, bill_id, outlet_id, performed_by, reason, metadata
    ) values (
      'bill_void_requested', 'bill', v_bill.order_id, p_bill_id, v_bill.outlet_id, v_uid, v_reason,
      jsonb_build_object('bill_number', v_bill.bill_number, 'order_type', v_bill.order_type, 'total', v_bill.total)
    );
    return 'void_requested';
  end if;
end;
$$;

revoke all on function public.void_bill(uuid, text, text) from public, anon;
grant execute on function public.void_bill(uuid, text, text) to authenticated;

create or replace function public.void_order(
  p_order_id uuid,
  p_reason text,
  p_override_pin text default null
)
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_order public.orders;
  v_reason text := btrim(coalesce(left(p_reason, 240), ''));
  v_is_priv boolean := public.is_admin_or_manager();
  v_approved_by uuid := null;
  v_override_used boolean := false;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if v_reason = '' then raise exception 'reason_required' using errcode = '22023'; end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_order.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_order.status = 'paid' then raise exception 'use_void_bill' using errcode = '22023'; end if;
  if v_order.status = 'voided' then raise exception 'already_voided' using errcode = '22023'; end if;

  if v_is_priv then
    v_approved_by := v_uid;
  elsif p_override_pin is not null and btrim(p_override_pin) <> '' then
    v_approved_by := public._verify_manager_pin(p_override_pin);
    if v_approved_by is null then raise exception 'invalid_manager_pin' using errcode = '42501'; end if;
    v_override_used := true;
  end if;

  if v_approved_by is not null then
    update public.orders set status = 'voided', is_deleted = true,
      fulfillment_status = case when order_type in ('takeaway', 'delivery') then 'cancelled' else fulfillment_status end,
      void_reason = v_reason, voided_by = v_uid, voided_at = now(), approved_by = v_approved_by, updated_at = now()
      where id = p_order_id;
    update public.kots set status = 'voided', is_deleted = true, void_reason = v_reason,
      voided_by = v_uid, voided_at = now() where order_id = p_order_id and status <> 'voided';
    insert into public.audit_logs (
      action, entity_type, order_id, outlet_id, performed_by, approved_by, reason, metadata
    ) values (
      'order_voided', 'order', p_order_id, v_order.outlet_id, v_uid, v_approved_by, v_reason,
      jsonb_build_object('order_number', v_order.order_number, 'order_type', v_order.order_type,
        'approval_method', case when v_override_used then 'pin_override' else 'direct' end)
    );
    return 'voided';
  else
    update public.orders set status = 'void_requested', void_reason = v_reason,
      void_requested_by = v_uid, void_requested_at = now(), updated_at = now() where id = p_order_id;
    insert into public.audit_logs (
      action, entity_type, order_id, outlet_id, performed_by, reason, metadata
    ) values (
      'order_void_requested', 'order', p_order_id, v_order.outlet_id, v_uid, v_reason,
      jsonb_build_object('order_number', v_order.order_number, 'order_type', v_order.order_type)
    );
    return 'void_requested';
  end if;
end;
$$;

revoke all on function public.void_order(uuid, text, text) from public, anon;
grant execute on function public.void_order(uuid, text, text) to authenticated;

create or replace function public.reject_void_request(
  p_entity_type text,
  p_entity_id uuid,
  p_reason text default 'Request rejected'
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_reason text := btrim(coalesce(nullif(left(p_reason, 240), ''), 'Request rejected'));
  v_order_id uuid;
  v_outlet_id uuid;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;

  if p_entity_type = 'bill' then
    select order_id, outlet_id into v_order_id, v_outlet_id from public.bills
      where id = p_entity_id and status = 'void_requested' for update;
    if not found then raise exception 'request_not_found' using errcode = 'P0002'; end if;
    if not public.can_access_outlet(v_outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;
    update public.bills set status = 'paid' where id = p_entity_id;
    insert into public.audit_logs (
      action, entity_type, order_id, bill_id, outlet_id, performed_by, approved_by, reason
    ) values ('bill_void_rejected', 'bill', v_order_id, p_entity_id, v_outlet_id, v_uid, v_uid, v_reason);
  elsif p_entity_type = 'order' then
    select outlet_id into v_outlet_id from public.orders
      where id = p_entity_id and status = 'void_requested' for update;
    if not found then raise exception 'request_not_found' using errcode = 'P0002'; end if;
    if not public.can_access_outlet(v_outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;
    update public.orders set status = 'open', updated_at = now() where id = p_entity_id;
    insert into public.audit_logs (
      action, entity_type, order_id, outlet_id, performed_by, approved_by, reason
    ) values ('order_void_rejected', 'order', p_entity_id, v_outlet_id, v_uid, v_uid, v_reason);
  else
    raise exception 'invalid_entity' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.reject_void_request(text, uuid, text) from public, anon;
grant execute on function public.reject_void_request(text, uuid, text) to authenticated;

create or replace function public.void_kot(
  p_kot_id uuid,
  p_reason text,
  p_override_pin text default null
)
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_kot public.kots;
  v_reason text := btrim(coalesce(left(p_reason, 240), ''));
  v_approved_by uuid := null;
  v_override_used boolean := false;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if v_reason = '' then raise exception 'reason_required' using errcode = '22023'; end if;

  select * into v_kot from public.kots where id = p_kot_id for update;
  if not found then raise exception 'kot_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_kot.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;

  if public.is_admin_or_manager() then
    v_approved_by := v_uid;
  elsif p_override_pin is not null and btrim(p_override_pin) <> '' then
    v_approved_by := public._verify_manager_pin(p_override_pin);
    if v_approved_by is null then raise exception 'invalid_manager_pin' using errcode = '42501'; end if;
    v_override_used := true;
  else
    raise exception 'approval_required' using errcode = '42501';
  end if;

  update public.kots set status = 'voided', is_deleted = true, void_reason = v_reason,
    voided_by = v_uid, voided_at = now() where id = p_kot_id;
  insert into public.audit_logs (
    action, entity_type, order_id, kot_id, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    'kot_voided', 'kot', v_kot.order_id, p_kot_id, v_kot.outlet_id, v_uid, v_approved_by, v_reason,
    jsonb_build_object('kot_number', v_kot.kot_number, 'order_type', v_kot.order_type,
      'station', v_kot.station,
      'approval_method', case when v_override_used then 'pin_override' else 'direct' end)
  );
end;
$$;

revoke all on function public.void_kot(uuid, text, text) from public, anon;
grant execute on function public.void_kot(uuid, text, text) to authenticated;

create or replace function public.update_unified_quick_order_status(
  p_order_id uuid,
  p_status text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_order public.orders;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('preparing', 'ready', 'completed', 'cancelled') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;

  select * into v_order from public.orders
  where id = p_order_id and order_type in ('takeaway', 'delivery') for update;
  if not found then raise exception 'order_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_order.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status = 'cancelled' and not public.is_admin_or_manager() then
    raise exception 'void_approval_required' using errcode = '42501';
  end if;

  update public.orders
  set fulfillment_status = p_status,
      status = case when p_status = 'cancelled' and status = 'open' then 'voided' else status end,
      is_deleted = case when p_status = 'cancelled' and status = 'open' then true else is_deleted end,
      void_reason = case when p_status = 'cancelled' and void_reason = '' then 'Cancelled by Admin/Manager' else void_reason end,
      voided_by = case when p_status = 'cancelled' then v_uid else voided_by end,
      voided_at = case when p_status = 'cancelled' then now() else voided_at end,
      approved_by = case when p_status = 'cancelled' then v_uid else approved_by end,
      updated_at = now()
  where id = p_order_id;

  if p_status = 'cancelled' then
    update public.kots set status = 'voided', is_deleted = true,
      void_reason = 'Parent order cancelled', voided_by = v_uid, voided_at = now()
    where order_id = p_order_id and status <> 'voided';
    insert into public.audit_logs (
      action, entity_type, order_id, outlet_id, performed_by, approved_by, reason, metadata
    ) values (
      'order_cancelled', 'order', p_order_id, v_order.outlet_id, v_uid, v_uid,
      'Cancelled via Operations Desk',
      jsonb_build_object('order_number', v_order.order_number, 'order_type', v_order.order_type)
    );
  end if;

  return p_order_id;
end;
$$;

revoke all on function public.update_unified_quick_order_status(uuid, text) from public, anon;
grant execute on function public.update_unified_quick_order_status(uuid, text) to authenticated;

-- ============================================================================
-- 8. Outlet-Scoped Reports & Dashboard Summary RPCs
-- ============================================================================
drop function if exists public.get_sales_report(date, date);

create or replace function public.get_sales_report(
  p_from date,
  p_to date,
  p_outlet_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_outlet_id uuid;
  v_from timestamptz;
  v_to timestamptz;
  v_report jsonb;
begin
  if (select auth.uid()) is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_from > p_to then
    raise exception 'invalid_date_range' using errcode = '22023';
  end if;

  v_outlet_id := p_outlet_id;
  if v_outlet_id is not null and not public.can_access_outlet(v_outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  v_from := (p_from::timestamp at time zone 'Asia/Kolkata');
  v_to := ((p_to + 1)::timestamp at time zone 'Asia/Kolkata');

  with all_bills as (
    select
      b.id, coalesce(b.order_type, o.order_type, 'dine_in') as order_type,
      b.total, b.payment_mode, b.created_at
    from public.bills b
    join public.orders o on o.id = b.order_id
    where o.status = 'paid' and o.is_deleted = false
      and b.is_deleted = false and b.status <> 'voided'
      and b.created_at >= v_from and b.created_at < v_to
      and (v_outlet_id is null or b.outlet_id = v_outlet_id)
    union all
    select qb.id, qb.order_type, qb.total, qb.payment_mode, qb.created_at
    from public.quick_bills qb
    where qb.created_at >= v_from and qb.created_at < v_to
      and (v_outlet_id is null or qb.outlet_id = v_outlet_id)
  ),
  all_items as (
    select bi.item_name, bi.quantity, bi.line_total
    from public.bill_items bi
    join public.bills b on b.id = bi.bill_id
    join public.orders o on o.id = b.order_id
    where o.status = 'paid' and o.is_deleted = false
      and b.is_deleted = false and b.status <> 'voided'
      and b.created_at >= v_from and b.created_at < v_to
      and (v_outlet_id is null or b.outlet_id = v_outlet_id)
    union all
    select qbi.item_name, qbi.quantity, qbi.line_total
    from public.quick_bill_items qbi
    join public.quick_bills qb on qb.id = qbi.quick_bill_id
    where qb.created_at >= v_from and qb.created_at < v_to
      and (v_outlet_id is null or qb.outlet_id = v_outlet_id)
  ),
  daily as (
    select
      to_char((created_at at time zone 'Asia/Kolkata')::date, 'YYYY-MM-DD') as sale_date,
      count(*)::integer as bill_count, round(coalesce(sum(total), 0), 2) as total
    from all_bills group by 1
  ),
  modes as (
    select m.payment_mode, count(b.id)::integer as bill_count,
           round(coalesce(sum(b.total), 0), 2) as total, m.sort_order
    from (values ('cash', 1), ('upi', 2), ('card', 3)) as m(payment_mode, sort_order)
    left join all_bills b on b.payment_mode = m.payment_mode
    group by m.payment_mode, m.sort_order
  ),
  types as (
    select t.order_type, count(b.id)::integer as bill_count,
           round(coalesce(sum(b.total), 0), 2) as total, t.sort_order
    from (values ('dine_in', 1), ('takeaway', 2), ('delivery', 3)) as t(order_type, sort_order)
    left join all_bills b on b.order_type = t.order_type
    group by t.order_type, t.sort_order
  ),
  top_items as (
    select item_name, sum(quantity)::integer as quantity, round(sum(line_total), 2) as revenue
    from all_items group by item_name order by quantity desc, revenue desc, item_name limit 10
  )
  select jsonb_build_object(
    'from', p_from, 'to', p_to, 'outlet_id', v_outlet_id,
    'total_bills', (select count(*)::integer from all_bills),
    'total_sales', (select round(coalesce(sum(total), 0), 2) from all_bills),
    'daily_sales', coalesce((
      select jsonb_agg(jsonb_build_object('date', sale_date, 'bill_count', bill_count, 'total', total) order by sale_date)
      from daily
    ), '[]'::jsonb),
    'payment_modes', coalesce((
      select jsonb_agg(jsonb_build_object('payment_mode', payment_mode, 'bill_count', bill_count, 'total', total) order by sort_order)
      from modes
    ), '[]'::jsonb),
    'order_types', coalesce((
      select jsonb_agg(jsonb_build_object('order_type', order_type, 'bill_count', bill_count, 'total', total) order by sort_order)
      from types
    ), '[]'::jsonb),
    'top_items', coalesce((
      select jsonb_agg(jsonb_build_object('item_name', item_name, 'quantity', quantity, 'revenue', revenue) order by quantity desc, revenue desc, item_name)
      from top_items
    ), '[]'::jsonb)
  ) into v_report;

  return v_report;
end;
$$;

revoke all on function public.get_sales_report(date, date, uuid) from public, anon;
grant execute on function public.get_sales_report(date, date, uuid) to authenticated;

drop function if exists public.get_advanced_reports(date, date);

create or replace function public.get_advanced_reports(
  p_from date,
  p_to date,
  p_outlet_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_outlet_id uuid;
  v_from timestamptz;
  v_to timestamptz;
  v_result jsonb;
begin
  if (select auth.uid()) is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_from > p_to then
    raise exception 'invalid_date_range' using errcode = '22023';
  end if;

  v_outlet_id := p_outlet_id;
  if v_outlet_id is not null and not public.can_access_outlet(v_outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  v_from := (p_from::timestamp at time zone 'Asia/Kolkata');
  v_to := ((p_to + 1)::timestamp at time zone 'Asia/Kolkata');

  with paid as (
    select
      b.id, b.bill_number, coalesce(b.order_type, o.order_type, 'dine_in') as order_type,
      b.table_name, b.subtotal, b.discount_amount, b.taxable_amount,
      b.cgst_amount, b.sgst_amount, b.gst_amount, b.total, b.payment_mode, b.created_by, b.created_at
    from public.bills b
    join public.orders o on o.id = b.order_id
    where o.status = 'paid' and o.is_deleted = false
      and b.is_deleted = false and b.status <> 'voided'
      and b.created_at >= v_from and b.created_at < v_to
      and (v_outlet_id is null or b.outlet_id = v_outlet_id)
    union all
    select
      qb.id, qb.bill_number, qb.order_type,
      initcap(qb.order_type) || ' · ' || qb.customer_name as table_name,
      qb.subtotal, qb.discount_amount, qb.taxable_amount,
      qb.cgst_amount, qb.sgst_amount, round(qb.cgst_amount + qb.sgst_amount, 2) as gst_amount,
      qb.total, qb.payment_mode, qb.created_by, qb.created_at
    from public.quick_bills qb
    where qb.created_at >= v_from and qb.created_at < v_to
      and (v_outlet_id is null or qb.outlet_id = v_outlet_id)
  )
  select jsonb_build_object(
    'outlet_id', v_outlet_id,
    'gst_summary', (
      select jsonb_build_object(
        'bill_count', count(*)::integer,
        'subtotal', round(coalesce(sum(subtotal), 0), 2),
        'discount', round(coalesce(sum(discount_amount), 0), 2),
        'taxable', round(coalesce(sum(taxable_amount), 0), 2),
        'cgst', round(coalesce(sum(cgst_amount), 0), 2),
        'sgst', round(coalesce(sum(sgst_amount), 0), 2),
        'total_gst', round(coalesce(sum(gst_amount), 0), 2),
        'gross_total', round(coalesce(sum(total), 0), 2)
      ) from paid
    ),
    'order_types', coalesce((
      select jsonb_agg(jsonb_build_object('order_type', t.order_type, 'bill_count', t.cnt, 'total', t.tot) order by t.sort_order)
      from (
        select types.order_type, count(p.id)::integer as cnt,
               round(coalesce(sum(p.total), 0), 2) as tot, types.sort_order
        from (values ('dine_in', 1), ('takeaway', 2), ('delivery', 3)) as types(order_type, sort_order)
        left join paid p on p.order_type = types.order_type
        group by types.order_type, types.sort_order
      ) t
    ), '[]'::jsonb),
    'hourly_sales', coalesce((
      select jsonb_agg(jsonb_build_object('hour', hr, 'bill_count', cnt, 'total', tot) order by hr)
      from (
        select extract(hour from (created_at at time zone 'Asia/Kolkata'))::integer as hr,
               count(*)::integer as cnt, round(coalesce(sum(total), 0), 2) as tot
        from paid group by 1
      ) h
    ), '[]'::jsonb),
    'staff_sales', coalesce((
      select jsonb_agg(jsonb_build_object('staff_name', staff_name, 'bill_count', cnt, 'total', tot) order by tot desc, staff_name)
      from (
        select coalesce(nullif(pr.full_name, ''), 'Staff') as staff_name,
               count(*)::integer as cnt, round(coalesce(sum(paid.total), 0), 2) as tot
        from paid left join public.profiles pr on pr.id = paid.created_by
        group by 1
      ) s
    ), '[]'::jsonb),
    'bills', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'bill_number', bill_number, 'order_type', order_type, 'table_name', table_name,
          'subtotal', subtotal, 'discount_amount', discount_amount, 'taxable_amount', taxable_amount,
          'cgst_amount', cgst_amount, 'sgst_amount', sgst_amount, 'gst_amount', gst_amount,
          'total', total, 'payment_mode', payment_mode, 'created_at', created_at
        ) order by created_at desc
      ) from paid
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_advanced_reports(date, date, uuid) from public, anon;
grant execute on function public.get_advanced_reports(date, date, uuid) to authenticated;

drop function if exists public.get_dashboard_sales_summary();

create or replace function public.get_dashboard_sales_summary(
  p_outlet_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_outlet_id uuid;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_from timestamptz := (v_today::timestamp at time zone 'Asia/Kolkata');
  v_to timestamptz := ((v_today + 1)::timestamp at time zone 'Asia/Kolkata');
  v_result jsonb;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;

  if public.is_admin() then
    v_outlet_id := p_outlet_id;
  else
    select coalesce(
      case when p_outlet_id is not null and public.can_access_outlet(p_outlet_id) then p_outlet_id else null end,
      (select outlet_id from public.profiles where id = v_uid),
      public.default_outlet_id()
    ) into v_outlet_id;
  end if;

  if v_outlet_id is not null and not public.can_access_outlet(v_outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with today_bills as (
    select b.id, coalesce(b.order_type, o.order_type, 'dine_in') as order_type, b.total
    from public.bills b
    join public.orders o on o.id = b.order_id
    where o.status = 'paid' and o.is_deleted = false
      and b.is_deleted = false and b.status <> 'voided'
      and b.created_at >= v_from and b.created_at < v_to
      and (v_outlet_id is null or b.outlet_id = v_outlet_id)
    union all
    select qb.id, qb.order_type, qb.total
    from public.quick_bills qb
    where qb.created_at >= v_from and qb.created_at < v_to
      and (v_outlet_id is null or qb.outlet_id = v_outlet_id)
  )
  select jsonb_build_object(
    'date', v_today,
    'outlet_id', v_outlet_id,
    'total_bills', (select count(*)::integer from today_bills),
    'total_sales', (select round(coalesce(sum(total), 0), 2) from today_bills),
    'open_quick_orders', (
      select count(*)::integer from public.orders
      where order_type in ('takeaway', 'delivery') and status = 'open' and is_deleted = false
        and (v_outlet_id is null or outlet_id = v_outlet_id)
    ),
    'order_types', coalesce((
      select jsonb_agg(jsonb_build_object('order_type', t.order_type, 'bill_count', t.cnt, 'total', t.tot) order by t.sort_order)
      from (
        select types.order_type, count(tb.id)::integer as cnt,
               round(coalesce(sum(tb.total), 0), 2) as tot, types.sort_order
        from (values ('dine_in', 1), ('takeaway', 2), ('delivery', 3)) as types(order_type, sort_order)
        left join today_bills tb on tb.order_type = types.order_type
        group by types.order_type, types.sort_order
      ) t
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_dashboard_sales_summary(uuid) from public, anon;
grant execute on function public.get_dashboard_sales_summary(uuid) to authenticated;

-- Update submit_qr_order to stamp outlet_id from the table
create or replace function public.submit_qr_order(
  p_table_id uuid,
  p_customer_name text,
  p_phone text,
  p_notes text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_table_outlet uuid;
  v_req_id uuid;
begin
  select outlet_id into v_table_outlet from public.tables where id = p_table_id;
  if not found then
    raise exception 'table_not_found' using errcode = 'P0002';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty_order' using errcode = '22023';
  end if;

  insert into public.qr_order_requests (
    table_id, outlet_id, customer_name, phone, notes, items, status
  ) values (
    p_table_id, v_table_outlet,
    left(btrim(coalesce(p_customer_name, '')), 80),
    left(btrim(coalesce(p_phone, '')), 20),
    left(btrim(coalesce(p_notes, '')), 240),
    p_items, 'pending'
  ) returning id into v_req_id;

  return v_req_id;
end;
$$;

revoke all on function public.submit_qr_order(uuid, text, text, text, jsonb) from public;
grant execute on function public.submit_qr_order(uuid, text, text, text, jsonb) to anon, authenticated;
