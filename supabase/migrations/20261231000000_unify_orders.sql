-- BABA KA DHABA: Step 1 — Unify Takeaway & Delivery Orders with Core Orders,
-- Menu Items / Variants FKs, KOTs (with order_type), Stock Deduction, and Sales Reports.
-- Run after 20261229040000_kot.sql, inventory.sql, reports.sql, petpooja_modules.sql,
-- petpooja_advanced.sql, and petpooja_gaps_fix.sql (and 20261229050000_quick_orders_structured.sql if applied).
-- 100% additive & idempotent. Preserves all existing dine-in flows and legacy quick_bills history.

-- ============================================================================
-- 1. Extend public.orders for Dine-In, Takeaway & Delivery
-- ============================================================================
create sequence if not exists public.quick_order_seq;

alter table public.orders
  alter column table_id drop not null,
  add column if not exists order_type text not null default 'dine_in',
  add column if not exists order_number text not null default '',
  add column if not exists customer_name text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists address text not null default '',
  add column if not exists discount_type text not null default 'amount',
  add column if not exists discount_value numeric(14, 2) not null default 0,
  add column if not exists payment_mode text,
  add column if not exists fulfillment_status text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_order_type_check' and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_order_type_check
      check (order_type in ('dine_in', 'takeaway', 'delivery'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_table_required_for_dine_in_check' and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_table_required_for_dine_in_check
      check (
        (order_type = 'dine_in' and table_id is not null)
        or (order_type in ('takeaway', 'delivery') and table_id is null)
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_discount_type_check' and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_discount_type_check
      check (discount_type in ('amount', 'percent'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_discount_value_check' and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_discount_value_check
      check (discount_value >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_payment_mode_check' and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_payment_mode_check
      check (payment_mode is null or payment_mode in ('cash', 'upi', 'card'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_fulfillment_status_check' and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_fulfillment_status_check
      check (fulfillment_status is null or fulfillment_status in ('preparing', 'ready', 'completed', 'cancelled'));
  end if;
end
$$;

-- One open dine-in order per table; takeaway/delivery allow unlimited concurrent open orders.
drop index if exists public.orders_one_open_per_table;
create unique index if not exists orders_one_open_per_table
  on public.orders (table_id)
  where status = 'open' and order_type = 'dine_in' and table_id is not null;

create index if not exists orders_order_type_idx on public.orders (order_type);
create index if not exists orders_created_at_idx on public.orders (created_at desc);

-- ============================================================================
-- 2. Extend public.order_items with variant_id FK to public.menu_variants
-- ============================================================================
alter table public.order_items
  add column if not exists variant_name text not null default '',
  add column if not exists variant_id uuid references public.menu_variants (id) on delete set null;

create index if not exists order_items_variant_id_idx on public.order_items (variant_id);

update public.order_items oi
set variant_id = mv.id
from public.menu_variants mv
where oi.variant_id is null
  and oi.variant_name <> ''
  and mv.menu_item_id = oi.menu_item_id
  and lower(mv.name) = lower(oi.variant_name);

drop index if exists public.order_items_order_menu_unique;
create unique index if not exists order_items_order_menu_variant_unique
  on public.order_items (order_id, menu_item_id, variant_name);

-- ============================================================================
-- 3. Extend public.bills & public.bill_items for unified reporting & customer info
-- ============================================================================
alter table public.bills
  alter column table_id drop not null,
  add column if not exists order_type text not null default 'dine_in',
  add column if not exists customer_name text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists address text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'bills_order_type_check' and conrelid = 'public.bills'::regclass
  ) then
    alter table public.bills
      add constraint bills_order_type_check
      check (order_type in ('dine_in', 'takeaway', 'delivery'));
  end if;
end
$$;

create index if not exists bills_order_type_idx on public.bills (order_type);

alter table public.bill_items
  add column if not exists menu_item_id uuid references public.menu_items (id) on delete set null,
  add column if not exists variant_id uuid references public.menu_variants (id) on delete set null,
  add column if not exists variant_name text not null default '';

create index if not exists bill_items_menu_item_id_idx on public.bill_items (menu_item_id);

-- ============================================================================
-- 4. Extend public.kots with order_type (and ensure station column exists)
-- ============================================================================
alter table public.kots
  alter column table_id drop not null,
  add column if not exists order_type text not null default 'dine_in';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'kots_order_type_check' and conrelid = 'public.kots'::regclass
  ) then
    alter table public.kots
      add constraint kots_order_type_check
      check (order_type in ('dine_in', 'takeaway', 'delivery'));
  end if;
end
$$;

create index if not exists kots_order_type_idx on public.kots (order_type);

alter table public.kot_items
  add column if not exists menu_item_id uuid references public.menu_items (id) on delete set null,
  add column if not exists station text not null default 'kitchen';

-- Backfill order_type on any legacy quick KOTs already created.
update public.kots
set order_type = case
  when lower(table_name) like 'delivery%' then 'delivery'
  when lower(table_name) like 'takeaway%' then 'takeaway'
  else 'dine_in'
end
where order_type = 'dine_in'
  and (lower(table_name) like 'delivery%' or lower(table_name) like 'takeaway%');

-- ============================================================================
-- 5. Dine-in save_table_order() — keeps dine-in intact + links variant_id FK
-- ============================================================================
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
  v_variant_id uuid;
  v_variant_name text;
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

  perform 1 from public.tables where id = p_table_id for update;
  if not found then
    raise exception 'table_not_found' using errcode = 'P0002';
  end if;

  select id into v_order_id
  from public.orders
  where table_id = p_table_id
    and order_type = 'dine_in'
    and status = 'open';

  if jsonb_array_length(p_items) = 0 then
    if v_order_id is not null then
      delete from public.orders where id = v_order_id;
    end if;
    return null;
  end if;

  if v_order_id is null then
    insert into public.orders (table_id, order_type, created_by)
    values (p_table_id, 'dine_in', (select auth.uid()))
    returning id into v_order_id;
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    begin
      v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
      v_quantity := (v_item ->> 'quantity')::integer;
      v_variant_id := nullif(btrim(coalesce(v_item ->> 'variant_id', '')), '')::uuid;
      v_variant_name := btrim(coalesce(left(v_item ->> 'variant_name', 40), ''));
    exception when others then
      raise exception 'invalid_items' using errcode = '22023';
    end;

    if v_menu_item_id is null or v_quantity is null or v_quantity < 1 or v_quantity > 999 then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    select id, name, price, available into v_menu
    from public.menu_items
    where id = v_menu_item_id;
    if not found or not v_menu.available then
      raise exception 'item_unavailable' using errcode = '22023';
    end if;

    if v_variant_id is not null then
      select id, name, price into v_variant
      from public.menu_variants
      where id = v_variant_id and menu_item_id = v_menu_item_id;
      if not found then
        raise exception 'invalid_variant' using errcode = '22023';
      end if;
      v_variant_name := v_variant.name;
      v_price := v_variant.price;
      v_item_label := left(v_menu.name || ' (' || v_variant.name || ')', 100);
    elsif v_variant_name <> '' then
      select id, name, price into v_variant
      from public.menu_variants
      where menu_item_id = v_menu_item_id and lower(name) = lower(v_variant_name);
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
      order_id, menu_item_id, variant_id, variant_name, item_name, unit_price, quantity
    )
    values (v_order_id, v_menu.id, v_variant_id, v_variant_name, v_item_label, v_price, v_quantity)
    on conflict (order_id, menu_item_id, variant_name) do update
      set quantity = excluded.quantity,
          variant_id = excluded.variant_id;

    v_keys := array_append(v_keys, v_key);
  end loop;

  delete from public.order_items
  where order_id = v_order_id
    and (menu_item_id is null or not ((menu_item_id::text || '::' || variant_name) = any(v_keys)));

  update public.orders set updated_at = now() where id = v_order_id;
  return v_order_id;
end;
$$;

revoke all on function public.save_table_order(uuid, jsonb) from public;
grant execute on function public.save_table_order(uuid, jsonb) to authenticated;

-- ============================================================================
-- 6. Unified create_kot() — tags Dine-In, Takeaway & Delivery + Station routing
-- ============================================================================
create or replace function public.create_kot(p_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders;
  v_label text;
  v_kot_id uuid;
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
  if v_order.order_type = 'dine_in' and v_order.status <> 'open' then
    raise exception 'order_not_open' using errcode = '22023';
  end if;
  if v_order.fulfillment_status = 'cancelled' or v_order.status = 'closed' then
    raise exception 'order_not_open' using errcode = '22023';
  end if;

  select count(*) into v_pending
  from public.order_items
  where order_id = p_order_id
    and quantity > sent_quantity;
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

  v_kot_number := 'KOT-' || lpad(nextval('public.kot_number_seq')::text, 6, '0');

  insert into public.kots (kot_number, order_id, table_id, table_name, order_type, created_by)
  values (v_kot_number, p_order_id, v_order.table_id, v_label, v_order.order_type, (select auth.uid()))
  returning id into v_kot_id;

  insert into public.kot_items (kot_id, menu_item_id, item_name, quantity, station)
  select
    v_kot_id,
    oi.menu_item_id,
    oi.item_name,
    oi.quantity - oi.sent_quantity,
    coalesce(gs.station, 'kitchen')
  from public.order_items oi
  left join public.menu_item_gst_stations gs on gs.menu_item_id = oi.menu_item_id
  where oi.order_id = p_order_id
    and oi.quantity > oi.sent_quantity
  order by oi.created_at, oi.id;

  update public.order_items
  set sent_quantity = quantity
  where order_id = p_order_id
    and quantity > sent_quantity;

  update public.orders set updated_at = now() where id = p_order_id;
  return v_kot_id;
end;
$$;

revoke all on function public.create_kot(uuid) from public;
grant execute on function public.create_kot(uuid) to authenticated;

-- ============================================================================
-- 7. Unified create_bill() — exact same GST + stock deduction for all order types
-- ============================================================================
create or replace function public.create_bill(
  p_order_id uuid,
  p_discount_type text,
  p_discount_value numeric,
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
  v_subtotal numeric(14, 2);
  v_discount numeric(14, 2);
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
begin
  if (select auth.uid()) is null then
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
  into v_subtotal
  from public.order_items
  where order_id = p_order_id;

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

  -- Identical ingredient/recipe stock deduction for dine_in, takeaway, and delivery.
  for v_oi in select * from public.order_items where order_id = p_order_id loop
    if v_oi.menu_item_id is not null then
      for v_recipe in select * from public.recipes where menu_item_id = v_oi.menu_item_id loop
        update public.stock_items
        set quantity = quantity - (v_recipe.quantity * v_oi.quantity),
            updated_at = now()
        where id = v_recipe.stock_item_id
          and quantity >= (v_recipe.quantity * v_oi.quantity);
        if not found then
          raise exception 'insufficient_stock' using errcode = '22023';
        end if;
      end loop;
    end if;
  end loop;

  select gst_rate into v_global_gst from public.settings where id = 1;
  if not found then
    v_global_gst := 5;
  end if;

  v_taxable := round(v_subtotal - v_discount, 2);
  v_ratio := case when v_subtotal > 0 then v_taxable / v_subtotal else 0 end;

  for v_oi in select * from public.order_items where order_id = p_order_id loop
    select coalesce(gs.gst_rate, v_global_gst) into v_line_rate
    from public.menu_item_gst_stations gs
    where gs.menu_item_id = v_oi.menu_item_id;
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
  v_effective_rate := case
    when v_taxable > 0 then round(v_gst * 100 / v_taxable, 2)
    else v_global_gst
  end;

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
    bill_number, order_id, table_id, table_name, order_type,
    customer_name, phone, address,
    subtotal, discount_type, discount_value, discount_amount,
    gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total,
    payment_mode, created_by
  ) values (
    v_bill_number, p_order_id, v_order.table_id, left(v_table_name, 120), v_order.order_type,
    v_order.customer_name, v_order.phone, v_order.address,
    v_subtotal, p_discount_type, round(p_discount_value, 2), v_discount,
    v_effective_rate, v_taxable, v_cgst, v_sgst, v_gst, v_total,
    p_payment_mode, (select auth.uid())
  ) returning id into v_bill_id;

  insert into public.bill_items (
    bill_id, menu_item_id, variant_id, variant_name,
    item_name, unit_price, quantity, line_total
  )
  select
    v_bill_id,
    menu_item_id,
    variant_id,
    variant_name,
    item_name,
    unit_price,
    quantity,
    round(unit_price * quantity, 2)
  from public.order_items
  where order_id = p_order_id
  order by created_at, id;

  update public.orders
  set status = 'paid',
      discount_type = p_discount_type,
      discount_value = round(p_discount_value, 2),
      payment_mode = p_payment_mode,
      fulfillment_status = case
        when order_type in ('takeaway', 'delivery') then 'completed'
        else fulfillment_status
      end,
      updated_at = now()
  where id = p_order_id;

  return v_bill_id;
end;
$$;

revoke all on function public.create_bill(uuid, text, numeric, text) from public;
grant execute on function public.create_bill(uuid, text, numeric, text) to authenticated;

-- ============================================================================
-- 8. Unified Takeaway / Delivery Order Creation + Auto KOT
-- ============================================================================
create or replace function public.create_quick_order_unified(
  p_order_type text,
  p_customer_name text,
  p_phone text,
  p_address text,
  p_discount_type text,
  p_discount_value numeric,
  p_payment_mode text,
  p_items jsonb,
  p_send_kot boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text := btrim(coalesce(left(p_customer_name, 80), ''));
  v_phone text := btrim(coalesce(left(p_phone, 20), ''));
  v_address text := btrim(coalesce(left(p_address, 240), ''));
  v_order_number text;
  v_order_id uuid;
  v_entry jsonb;
  v_menu_item_id uuid;
  v_variant_id uuid;
  v_variant_name text;
  v_qty integer;
  v_keys text[] := '{}';
  v_key text;
  v_menu record;
  v_variant record;
  v_unit_price numeric(10, 2);
  v_item_label text;
  v_subtotal numeric(14, 2) := 0;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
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
    table_id, order_type, order_number, status, fulfillment_status,
    customer_name, phone, address,
    discount_type, discount_value, payment_mode, created_by
  ) values (
    null, p_order_type, v_order_number, 'open', 'preparing',
    v_name, v_phone, v_address,
    p_discount_type, round(p_discount_value, 2), p_payment_mode, (select auth.uid())
  ) returning id into v_order_id;

  for v_entry in select * from jsonb_array_elements(p_items) loop
    begin
      v_menu_item_id := (v_entry ->> 'menu_item_id')::uuid;
      v_qty := (v_entry ->> 'quantity')::integer;
      v_variant_id := nullif(btrim(coalesce(v_entry ->> 'variant_id', '')), '')::uuid;
      v_variant_name := btrim(coalesce(left(v_entry ->> 'variant_name', 40), ''));
    exception when others then
      raise exception 'invalid_items' using errcode = '22023';
    end;

    -- Strictly bind every takeaway/delivery item to an existing available menu item.
    if v_menu_item_id is null or v_qty is null or v_qty < 1 or v_qty > 999 then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    select id, name, price, available into v_menu
    from public.menu_items
    where id = v_menu_item_id;
    if not found or not v_menu.available then
      raise exception 'item_unavailable' using errcode = '22023';
    end if;

    if v_variant_id is not null then
      select id, name, price into v_variant
      from public.menu_variants
      where id = v_variant_id and menu_item_id = v_menu_item_id;
      if not found then
        raise exception 'invalid_variant' using errcode = '22023';
      end if;
      v_variant_name := v_variant.name;
      v_unit_price := v_variant.price;
      v_item_label := left(v_menu.name || ' (' || v_variant.name || ')', 100);
    elsif v_variant_name <> '' then
      select id, name, price into v_variant
      from public.menu_variants
      where menu_item_id = v_menu_item_id and lower(name) = lower(v_variant_name);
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
      item_name, unit_price, quantity, sent_quantity
    ) values (
      v_order_id, v_menu.id, v_variant_id, v_variant_name,
      v_item_label, v_unit_price, v_qty, 0
    );
  end loop;

  if p_discount_type = 'percent' then
    if p_discount_value > 100 then
      raise exception 'invalid_discount' using errcode = '22023';
    end if;
  else
    if p_discount_value > v_subtotal then
      raise exception 'invalid_discount' using errcode = '22023';
    end if;
  end if;

  -- Automatically fire a KOT tagged with order_type = takeaway / delivery.
  if coalesce(p_send_kot, true) then
    perform public.create_kot(v_order_id);
  end if;

  return v_order_id;
end;
$$;

revoke all on function public.create_quick_order_unified(text, text, text, text, text, numeric, text, jsonb, boolean) from public, anon;
grant execute on function public.create_quick_order_unified(text, text, text, text, text, numeric, text, jsonb, boolean) to authenticated;

-- Update fulfillment status safely for unified takeaway/delivery orders.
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
  v_order public.orders;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('preparing', 'ready', 'completed', 'cancelled') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and order_type in ('takeaway', 'delivery')
  for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;

  update public.orders
  set fulfillment_status = p_status,
      status = case
        when p_status = 'cancelled' and status = 'open' then 'closed'
        else status
      end,
      updated_at = now()
  where id = p_order_id;

  return p_order_id;
end;
$$;

revoke all on function public.update_unified_quick_order_status(uuid, text) from public, anon;
grant execute on function public.update_unified_quick_order_status(uuid, text) to authenticated;

-- Keep itemized split bills writing order_type = 'dine_in' and variant FKs.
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

  select gst_rate into v_global_gst from public.settings where id = 1;
  if not found then
    v_global_gst := 5;
  end if;

  insert into public.orders (table_id, order_type, status, created_by)
  values (v_order.table_id, 'dine_in', 'paid', (select auth.uid()))
  returning id into v_split_order_id;

  for v_entry in select * from jsonb_array_elements(p_items) loop
    v_order_item_id := (v_entry ->> 'order_item_id')::uuid;
    v_split_qty := (v_entry ->> 'quantity')::integer;

    if v_order_item_id is null or v_split_qty is null or v_split_qty < 1 then
      raise exception 'invalid_split' using errcode = '22023';
    end if;

    select * into v_oi
    from public.order_items
    where id = v_order_item_id and order_id = p_order_id
    for update;
    if not found or v_split_qty > v_oi.quantity then
      raise exception 'invalid_split' using errcode = '22023';
    end if;

    for v_recipe in select * from public.recipes where menu_item_id = v_oi.menu_item_id loop
      update public.stock_items
      set quantity = quantity - (v_recipe.quantity * v_split_qty),
          updated_at = now()
      where id = v_recipe.stock_item_id
        and quantity >= (v_recipe.quantity * v_split_qty);
      if not found then
        raise exception 'insufficient_stock' using errcode = '22023';
      end if;
    end loop;

    select coalesce(gs.gst_rate, v_global_gst) into v_line_rate
    from public.menu_item_gst_stations gs
    where gs.menu_item_id = v_oi.menu_item_id;
    if not found then
      v_line_rate := v_global_gst;
    end if;

    v_line_total := round(v_oi.unit_price * v_split_qty, 2);
    v_subtotal := v_subtotal + v_line_total;
    v_cgst := v_cgst + round(v_line_total * v_line_rate / 200, 2);
    v_sgst := v_sgst + round(v_line_total * v_line_rate / 200, 2);

    v_selected_items := v_selected_items || jsonb_build_object(
      'menu_item_id', v_oi.menu_item_id,
      'variant_id', v_oi.variant_id,
      'variant_name', v_oi.variant_name,
      'item_name', v_oi.item_name,
      'unit_price', v_oi.unit_price,
      'quantity', v_split_qty,
      'line_total', v_line_total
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
  v_effective_rate := case
    when v_subtotal > 0 then round(v_gst * 100 / v_subtotal, 2)
    else v_global_gst
  end;

  select name into v_table_name from public.tables where id = v_order.table_id;
  v_bill_number := 'DD-' || lpad(nextval('public.bill_number_seq')::text, 6, '0');

  insert into public.bills (
    bill_number, order_id, table_id, table_name, order_type,
    subtotal, discount_type, discount_value, discount_amount,
    gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total,
    payment_mode, created_by
  ) values (
    v_bill_number, v_split_order_id, v_order.table_id, coalesce(v_table_name, 'Table') || ' (Split)', 'dine_in',
    v_subtotal, 'amount', 0, 0,
    v_effective_rate, v_subtotal, v_cgst, v_sgst, v_gst, v_total,
    p_payment_mode, (select auth.uid())
  ) returning id into v_bill_id;

  insert into public.bill_items (
    bill_id, menu_item_id, variant_id, variant_name,
    item_name, unit_price, quantity, line_total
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

-- ============================================================================
-- 9. Unified Reports & Dashboard Summary RPCs
--    Reads all unified public.bills (dine_in, takeaway, delivery)
--    PLUS any legacy historical public.quick_bills (no double counting).
-- ============================================================================
create or replace function public.get_sales_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_from timestamptz;
  v_to timestamptz;
  v_report jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_from > p_to then
    raise exception 'invalid_date_range' using errcode = '22023';
  end if;

  v_from := (p_from::timestamp at time zone 'Asia/Kolkata');
  v_to := ((p_to + 1)::timestamp at time zone 'Asia/Kolkata');

  with all_bills as (
    select
      b.id,
      coalesce(b.order_type, o.order_type, 'dine_in') as order_type,
      b.total,
      b.payment_mode,
      b.created_at
    from public.bills b
    join public.orders o on o.id = b.order_id
    where o.status = 'paid'
      and b.created_at >= v_from
      and b.created_at < v_to
    union all
    select
      qb.id,
      qb.order_type,
      qb.total,
      qb.payment_mode,
      qb.created_at
    from public.quick_bills qb
    where qb.created_at >= v_from
      and qb.created_at < v_to
  ),
  all_items as (
    select bi.item_name, bi.quantity, bi.line_total
    from public.bill_items bi
    join public.bills b on b.id = bi.bill_id
    join public.orders o on o.id = b.order_id
    where o.status = 'paid'
      and b.created_at >= v_from
      and b.created_at < v_to
    union all
    select qbi.item_name, qbi.quantity, qbi.line_total
    from public.quick_bill_items qbi
    join public.quick_bills qb on qb.id = qbi.quick_bill_id
    where qb.created_at >= v_from
      and qb.created_at < v_to
  ),
  daily as (
    select
      to_char((created_at at time zone 'Asia/Kolkata')::date, 'YYYY-MM-DD') as sale_date,
      count(*)::integer as bill_count,
      round(coalesce(sum(total), 0), 2) as total
    from all_bills
    group by 1
  ),
  modes as (
    select
      m.payment_mode,
      count(b.id)::integer as bill_count,
      round(coalesce(sum(b.total), 0), 2) as total,
      m.sort_order
    from (values ('cash', 1), ('upi', 2), ('card', 3)) as m(payment_mode, sort_order)
    left join all_bills b on b.payment_mode = m.payment_mode
    group by m.payment_mode, m.sort_order
  ),
  types as (
    select
      t.order_type,
      count(b.id)::integer as bill_count,
      round(coalesce(sum(b.total), 0), 2) as total,
      t.sort_order
    from (values ('dine_in', 1), ('takeaway', 2), ('delivery', 3)) as t(order_type, sort_order)
    left join all_bills b on b.order_type = t.order_type
    group by t.order_type, t.sort_order
  ),
  top_items as (
    select
      item_name,
      sum(quantity)::integer as quantity,
      round(sum(line_total), 2) as revenue
    from all_items
    group by item_name
    order by quantity desc, revenue desc, item_name
    limit 10
  )
  select jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'total_bills', (select count(*)::integer from all_bills),
    'total_sales', (select round(coalesce(sum(total), 0), 2) from all_bills),
    'daily_sales', coalesce((
      select jsonb_agg(
        jsonb_build_object('date', sale_date, 'bill_count', bill_count, 'total', total)
        order by sale_date
      ) from daily
    ), '[]'::jsonb),
    'payment_modes', coalesce((
      select jsonb_agg(
        jsonb_build_object('payment_mode', payment_mode, 'bill_count', bill_count, 'total', total)
        order by sort_order
      ) from modes
    ), '[]'::jsonb),
    'order_types', coalesce((
      select jsonb_agg(
        jsonb_build_object('order_type', order_type, 'bill_count', bill_count, 'total', total)
        order by sort_order
      ) from types
    ), '[]'::jsonb),
    'top_items', coalesce((
      select jsonb_agg(
        jsonb_build_object('item_name', item_name, 'quantity', quantity, 'revenue', revenue)
        order by quantity desc, revenue desc, item_name
      ) from top_items
    ), '[]'::jsonb)
  ) into v_report;

  return v_report;
end;
$$;

revoke all on function public.get_sales_report(date, date) from public, anon;
grant execute on function public.get_sales_report(date, date) to authenticated;

create or replace function public.get_advanced_reports(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_from timestamptz;
  v_to timestamptz;
  v_result jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_from > p_to then
    raise exception 'invalid_date_range' using errcode = '22023';
  end if;

  v_from := (p_from::timestamp at time zone 'Asia/Kolkata');
  v_to := ((p_to + 1)::timestamp at time zone 'Asia/Kolkata');

  with paid as (
    select
      b.id,
      b.bill_number,
      coalesce(b.order_type, o.order_type, 'dine_in') as order_type,
      b.table_name,
      b.subtotal,
      b.discount_amount,
      b.taxable_amount,
      b.cgst_amount,
      b.sgst_amount,
      b.gst_amount,
      b.total,
      b.payment_mode,
      b.created_by,
      b.created_at
    from public.bills b
    join public.orders o on o.id = b.order_id
    where o.status = 'paid'
      and b.created_at >= v_from
      and b.created_at < v_to
    union all
    select
      qb.id,
      qb.bill_number,
      qb.order_type,
      initcap(qb.order_type) || ' · ' || qb.customer_name as table_name,
      qb.subtotal,
      qb.discount_amount,
      qb.taxable_amount,
      qb.cgst_amount,
      qb.sgst_amount,
      round(qb.cgst_amount + qb.sgst_amount, 2) as gst_amount,
      qb.total,
      qb.payment_mode,
      qb.created_by,
      qb.created_at
    from public.quick_bills qb
    where qb.created_at >= v_from
      and qb.created_at < v_to
  )
  select jsonb_build_object(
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
      select jsonb_agg(
        jsonb_build_object('order_type', t.order_type, 'bill_count', t.cnt, 'total', t.tot)
        order by t.sort_order
      )
      from (
        select
          types.order_type,
          count(p.id)::integer as cnt,
          round(coalesce(sum(p.total), 0), 2) as tot,
          types.sort_order
        from (values ('dine_in', 1), ('takeaway', 2), ('delivery', 3)) as types(order_type, sort_order)
        left join paid p on p.order_type = types.order_type
        group by types.order_type, types.sort_order
      ) t
    ), '[]'::jsonb),
    'hourly_sales', coalesce((
      select jsonb_agg(
        jsonb_build_object('hour', hr, 'bill_count', cnt, 'total', tot)
        order by hr
      )
      from (
        select
          extract(hour from (created_at at time zone 'Asia/Kolkata'))::integer as hr,
          count(*)::integer as cnt,
          round(coalesce(sum(total), 0), 2) as tot
        from paid
        group by 1
      ) h
    ), '[]'::jsonb),
    'staff_sales', coalesce((
      select jsonb_agg(
        jsonb_build_object('staff_name', staff_name, 'bill_count', cnt, 'total', tot)
        order by tot desc, staff_name
      )
      from (
        select
          coalesce(nullif(pr.full_name, ''), 'Staff') as staff_name,
          count(*)::integer as cnt,
          round(coalesce(sum(paid.total), 0), 2) as tot
        from paid
        left join public.profiles pr on pr.id = paid.created_by
        group by 1
      ) s
    ), '[]'::jsonb),
    'bills', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'bill_number', bill_number,
          'order_type', order_type,
          'table_name', table_name,
          'subtotal', subtotal,
          'discount_amount', discount_amount,
          'taxable_amount', taxable_amount,
          'cgst_amount', cgst_amount,
          'sgst_amount', sgst_amount,
          'gst_amount', gst_amount,
          'total', total,
          'payment_mode', payment_mode,
          'created_at', created_at
        )
        order by created_at desc
      ) from paid
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_advanced_reports(date, date) from public, anon;
grant execute on function public.get_advanced_reports(date, date) to authenticated;

-- Today's live shift sales summary for /dashboard (IST boundaries).
create or replace function public.get_dashboard_sales_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_from timestamptz := (v_today::timestamp at time zone 'Asia/Kolkata');
  v_to timestamptz := ((v_today + 1)::timestamp at time zone 'Asia/Kolkata');
  v_result jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;

  with today_bills as (
    select
      b.id,
      coalesce(b.order_type, o.order_type, 'dine_in') as order_type,
      b.total
    from public.bills b
    join public.orders o on o.id = b.order_id
    where o.status = 'paid'
      and b.created_at >= v_from
      and b.created_at < v_to
    union all
    select
      qb.id,
      qb.order_type,
      qb.total
    from public.quick_bills qb
    where qb.created_at >= v_from
      and qb.created_at < v_to
  )
  select jsonb_build_object(
    'date', v_today,
    'total_bills', (select count(*)::integer from today_bills),
    'total_sales', (select round(coalesce(sum(total), 0), 2) from today_bills),
    'open_quick_orders', (
      select count(*)::integer
      from public.orders
      where order_type in ('takeaway', 'delivery') and status = 'open'
    ),
    'order_types', coalesce((
      select jsonb_agg(
        jsonb_build_object('order_type', t.order_type, 'bill_count', t.cnt, 'total', t.tot)
        order by t.sort_order
      )
      from (
        select
          types.order_type,
          count(tb.id)::integer as cnt,
          round(coalesce(sum(tb.total), 0), 2) as tot,
          types.sort_order
        from (values ('dine_in', 1), ('takeaway', 2), ('delivery', 3)) as types(order_type, sort_order)
        left join today_bills tb on tb.order_type = types.order_type
        group by types.order_type, types.sort_order
      ) t
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_dashboard_sales_summary() from public, anon;
grant execute on function public.get_dashboard_sales_summary() to authenticated;
