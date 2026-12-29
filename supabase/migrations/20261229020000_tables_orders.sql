-- DineDesk tables and orders. Run after 20261229010000_menu.sql.
-- Admin: add/edit/delete tables. Admin + Cashier: take orders.
-- One open order per table; order items keep the price at the time they were added.

create table if not exists public.tables (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create unique index if not exists tables_name_unique
  on public.tables (lower(name));

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.tables (id) on delete restrict,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ek table par ek hi open order.
create unique index if not exists orders_one_open_per_table
  on public.orders (table_id)
  where status = 'open';

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  menu_item_id uuid references public.menu_items (id) on delete set null,
  item_name text not null check (char_length(item_name) between 1 and 100),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 999),
  created_at timestamptz not null default now()
);

create unique index if not exists order_items_order_menu_unique
  on public.order_items (order_id, menu_item_id);
create index if not exists order_items_order_id_idx
  on public.order_items (order_id);
create index if not exists orders_table_id_idx
  on public.orders (table_id);

alter table public.tables enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Tables: everyone logged in can read; only Admins can add/edit/delete.
revoke all on table public.tables from anon, authenticated;
grant select, insert, update, delete on table public.tables to authenticated;

drop policy if exists "tables_read" on public.tables;
create policy "tables_read"
on public.tables for select
to authenticated
using (true);

drop policy if exists "tables_admin_insert" on public.tables;
create policy "tables_admin_insert"
on public.tables for insert
to authenticated
with check ((select public.is_admin()));

drop policy if exists "tables_admin_update" on public.tables;
create policy "tables_admin_update"
on public.tables for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "tables_admin_delete" on public.tables;
create policy "tables_admin_delete"
on public.tables for delete
to authenticated
using ((select public.is_admin()));

-- Orders and order items: readable by all logged-in staff.
-- Writes go through save_table_order() so price snapshot and one-open-order
-- rules are enforced in one transaction.
revoke all on table public.orders from anon, authenticated;
revoke all on table public.order_items from anon, authenticated;
grant select on table public.orders to authenticated;
grant select on table public.order_items to authenticated;

drop policy if exists "orders_read" on public.orders;
create policy "orders_read"
on public.orders for select
to authenticated
using (true);

drop policy if exists "order_items_read" on public.order_items;
create policy "order_items_read"
on public.order_items for select
to authenticated
using (true);

create or replace function public.save_table_order(p_table_id uuid, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order_id uuid;
  v_item jsonb;
  v_menu_item_id uuid;
  v_quantity integer;
  v_ids uuid[] := '{}';
  v_menu record;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'invalid_items' using errcode = '22023';
  end if;

  -- Lock the table row so two staff cannot create two open orders at once.
  perform 1 from public.tables where id = p_table_id for update;
  if not found then
    raise exception 'table_not_found' using errcode = 'P0002';
  end if;

  select id into v_order_id
  from public.orders
  where table_id = p_table_id and status = 'open';

  if jsonb_array_length(p_items) = 0 then
    if v_order_id is not null then
      delete from public.orders where id = v_order_id;
    end if;
    return null;
  end if;

  if v_order_id is null then
    insert into public.orders (table_id, created_by)
    values (p_table_id, (select auth.uid()))
    returning id into v_order_id;
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    begin
      v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
      v_quantity := (v_item ->> 'quantity')::integer;
    exception when others then
      raise exception 'invalid_items' using errcode = '22023';
    end;

    if v_menu_item_id is null or v_quantity is null or v_quantity < 1 or v_quantity > 999 then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    if v_menu_item_id = any(v_ids) then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    select id, name, price, available into v_menu
    from public.menu_items
    where id = v_menu_item_id;
    if not found or not v_menu.available then
      raise exception 'item_unavailable' using errcode = '22023';
    end if;

    -- Existing lines keep their saved price; new lines snapshot current price.
    insert into public.order_items (order_id, menu_item_id, item_name, unit_price, quantity)
    values (v_order_id, v_menu.id, v_menu.name, v_menu.price, v_quantity)
    on conflict (order_id, menu_item_id) do update
      set quantity = excluded.quantity;

    v_ids := array_append(v_ids, v_menu_item_id);
  end loop;

  delete from public.order_items
  where order_id = v_order_id
    and (menu_item_id is null or not (menu_item_id = any(v_ids)));

  update public.orders set updated_at = now() where id = v_order_id;
  return v_order_id;
end;
$$;

revoke all on function public.save_table_order(uuid, jsonb) from public;
grant execute on function public.save_table_order(uuid, jsonb) to authenticated;
