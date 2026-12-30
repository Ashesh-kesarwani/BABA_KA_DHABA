-- BABA KA DHABA: Structured Takeaway & Delivery Orders, Quick KOTs with Station Routing,
-- Recipe Stock Deduction on Quick Bills, and Unified Dine-In + Takeaway/Delivery Reports.
-- Run after supabase/migrations/20261229040000_kot.sql, reports.sql, inventory.sql,
-- petpooja_modules.sql, petpooja_advanced.sql, and petpooja_gaps_fix.sql.
-- Safe to re-run (idempotent).

-- ============================================================================
-- 1. Extend quick_orders & quick_bills; add structured item tables
-- ============================================================================
alter table public.quick_orders
  alter column items_summary set default '',
  add column if not exists subtotal numeric(14, 2) not null default 0 check (subtotal >= 0),
  add column if not exists discount_type text not null default 'amount' check (discount_type in ('amount', 'percent')),
  add column if not exists discount_value numeric(14, 2) not null default 0 check (discount_value >= 0),
  add column if not exists discount_amount numeric(14, 2) not null default 0 check (discount_amount >= 0),
  add column if not exists gst_amount numeric(14, 2) not null default 0 check (gst_amount >= 0);

create table if not exists public.quick_order_items (
  id uuid primary key default gen_random_uuid(),
  quick_order_id uuid not null references public.quick_orders (id) on delete cascade,
  menu_item_id uuid references public.menu_items (id) on delete set null,
  item_name text not null check (char_length(item_name) between 1 and 100),
  variant_name text not null default '' check (char_length(variant_name) <= 40),
  quantity integer not null check (quantity between 1 and 999),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  gst_rate numeric(5, 2) not null default 5 check (gst_rate >= 0 and gst_rate <= 100),
  station text not null default 'kitchen' check (station in ('kitchen', 'bar', 'dessert', 'bakery')),
  sent_quantity integer not null default 0 check (sent_quantity >= 0),
  created_at timestamptz not null default now()
);

create index if not exists quick_order_items_order_id_idx
  on public.quick_order_items (quick_order_id);

alter table public.quick_order_items enable row level security;
revoke all on table public.quick_order_items from anon, authenticated;
grant select on table public.quick_order_items to authenticated;

drop policy if exists "quick_order_items_staff_read" on public.quick_order_items;
create policy "quick_order_items_staff_read"
on public.quick_order_items for select
to authenticated
using (true);

alter table public.quick_bills
  add column if not exists discount_type text not null default 'amount' check (discount_type in ('amount', 'percent')),
  add column if not exists discount_value numeric(14, 2) not null default 0 check (discount_value >= 0),
  add column if not exists gst_amount numeric(14, 2) not null default 0 check (gst_amount >= 0);

create table if not exists public.quick_bill_items (
  id uuid primary key default gen_random_uuid(),
  quick_bill_id uuid not null references public.quick_bills (id) on delete cascade,
  menu_item_id uuid references public.menu_items (id) on delete set null,
  item_name text not null check (char_length(item_name) between 1 and 100),
  variant_name text not null default '' check (char_length(variant_name) <= 40),
  quantity integer not null check (quantity between 1 and 999),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  line_total numeric(14, 2) not null check (line_total >= 0),
  gst_rate numeric(5, 2) not null default 5 check (gst_rate >= 0 and gst_rate <= 100),
  cgst_amount numeric(14, 2) not null default 0 check (cgst_amount >= 0),
  sgst_amount numeric(14, 2) not null default 0 check (sgst_amount >= 0),
  created_at timestamptz not null default now()
);

create index if not exists quick_bill_items_bill_id_idx
  on public.quick_bill_items (quick_bill_id);

alter table public.quick_bill_items enable row level security;
revoke all on table public.quick_bill_items from anon, authenticated;
grant select on table public.quick_bill_items to authenticated;

drop policy if exists "quick_bill_items_staff_read" on public.quick_bill_items;
create policy "quick_bill_items_staff_read"
on public.quick_bill_items for select
to authenticated
using (true);

-- ============================================================================
-- 2. Extend kots & kot_items to support Quick Orders + accurate Station routing
-- ============================================================================
alter table public.kots
  alter column order_id drop not null,
  alter column table_id drop not null,
  add column if not exists quick_order_id uuid references public.quick_orders (id) on delete cascade;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'kots_exactly_one_order_check'
      and conrelid = 'public.kots'::regclass
  ) then
    alter table public.kots
      add constraint kots_exactly_one_order_check
      check (num_nonnulls(order_id, quick_order_id) = 1);
  end if;
end
$$;

create index if not exists kots_quick_order_id_idx on public.kots (quick_order_id);

alter table public.kot_items
  add column if not exists menu_item_id uuid references public.menu_items (id) on delete set null,
  add column if not exists station text not null default 'kitchen';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'kot_items_station_check'
      and conrelid = 'public.kot_items'::regclass
  ) then
    alter table public.kot_items
      add constraint kot_items_station_check
      check (station in ('kitchen', 'bar', 'dessert', 'bakery'));
  end if;
end
$$;

-- Upgrade dine-in create_kot() so kot_items also snapshot menu_item_id & station.
create or replace function public.create_kot(p_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders;
  v_table_name text;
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
  if v_order.status <> 'open' then
    raise exception 'order_not_open' using errcode = '22023';
  end if;

  select count(*) into v_pending
  from public.order_items
  where order_id = p_order_id
    and quantity > sent_quantity;
  if v_pending = 0 then
    raise exception 'nothing_to_send' using errcode = '22023';
  end if;

  select name into v_table_name from public.tables where id = v_order.table_id;
  if not found then
    raise exception 'table_not_found' using errcode = 'P0002';
  end if;

  v_kot_number := 'KOT-' || lpad(nextval('public.kot_number_seq')::text, 6, '0');

  insert into public.kots (kot_number, order_id, table_id, table_name, created_by)
  values (v_kot_number, p_order_id, v_order.table_id, v_table_name, (select auth.uid()))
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

-- New RPC: Fire KOT for a Takeaway / Delivery quick order.
create or replace function public.create_quick_kot(p_quick_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_qo public.quick_orders;
  v_kot_id uuid;
  v_kot_number text;
  v_pending integer;
  v_label text;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_quick_order_id is null then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;

  select * into v_qo from public.quick_orders where id = p_quick_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if v_qo.status = 'cancelled' then
    raise exception 'order_cancelled' using errcode = '22023';
  end if;

  select count(*) into v_pending
  from public.quick_order_items
  where quick_order_id = p_quick_order_id
    and quantity > sent_quantity;
  if v_pending = 0 then
    raise exception 'nothing_to_send' using errcode = '22023';
  end if;

  v_kot_number := 'KOT-' || lpad(nextval('public.kot_number_seq')::text, 6, '0');
  v_label := left(initcap(v_qo.order_type) || ' · ' || v_qo.order_number, 60);

  insert into public.kots (kot_number, quick_order_id, table_name, created_by)
  values (v_kot_number, p_quick_order_id, v_label, (select auth.uid()))
  returning id into v_kot_id;

  insert into public.kot_items (kot_id, menu_item_id, item_name, quantity, station)
  select
    v_kot_id,
    qoi.menu_item_id,
    qoi.item_name,
    qoi.quantity - qoi.sent_quantity,
    qoi.station
  from public.quick_order_items qoi
  where qoi.quick_order_id = p_quick_order_id
    and qoi.quantity > qoi.sent_quantity
  order by qoi.created_at, qoi.id;

  update public.quick_order_items
  set sent_quantity = quantity
  where quick_order_id = p_quick_order_id
    and quantity > sent_quantity;

  return v_kot_id;
end;
$$;

revoke all on function public.create_quick_kot(uuid) from public, anon;
grant execute on function public.create_quick_kot(uuid) to authenticated;

-- ============================================================================
-- 3. Structured Quick Order Creation RPC (server-side pricing, GST & KOT)
-- ============================================================================
create or replace function public.create_quick_order_structured(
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
  v_global_gst numeric(5, 2);
  v_entry jsonb;
  v_menu_item_id uuid;
  v_variant_name text;
  v_qty integer;
  v_keys text[] := '{}';
  v_key text;
  v_menu record;
  v_variant_price numeric(10, 2);
  v_unit_price numeric(10, 2);
  v_item_label text;
  v_item_gst numeric(5, 2);
  v_item_station text;
  v_line_total numeric(14, 2);
  v_subtotal numeric(14, 2) := 0;
  v_discount numeric(14, 2) := 0;
  v_taxable numeric(14, 2) := 0;
  v_ratio numeric := 1;
  v_cgst numeric(14, 2) := 0;
  v_sgst numeric(14, 2) := 0;
  v_gst numeric(14, 2) := 0;
  v_total numeric(14, 2) := 0;
  v_order_number text;
  v_quick_order_id uuid;
  v_summary_parts text[] := '{}';
  v_qoi record;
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

  select gst_rate into v_global_gst from public.settings where id = 1;
  if not found then
    v_global_gst := 5;
  end if;

  v_order_number := case when p_order_type = 'delivery' then 'DL-' else 'TW-' end
    || lpad(nextval('public.quick_order_seq')::text, 6, '0');

  insert into public.quick_orders (
    order_number, order_type, customer_name, phone, address,
    items_summary, total_amount, subtotal, discount_type, discount_value,
    discount_amount, gst_amount, payment_mode, created_by
  ) values (
    v_order_number, p_order_type, v_name, v_phone, v_address,
    '', 0, 0, p_discount_type, round(p_discount_value, 2),
    0, 0, p_payment_mode, (select auth.uid())
  ) returning id into v_quick_order_id;

  for v_entry in select * from jsonb_array_elements(p_items) loop
    begin
      v_menu_item_id := (v_entry ->> 'menu_item_id')::uuid;
      v_qty := (v_entry ->> 'quantity')::integer;
      v_variant_name := btrim(coalesce(left(v_entry ->> 'variant_name', 40), ''));
    exception when others then
      raise exception 'invalid_items' using errcode = '22023';
    end;

    if v_menu_item_id is null or v_qty is null or v_qty < 1 or v_qty > 999 then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    v_key := v_menu_item_id::text || '::' || lower(v_variant_name);
    if v_key = any(v_keys) then
      raise exception 'invalid_items' using errcode = '22023';
    end if;
    v_keys := array_append(v_keys, v_key);

    select id, name, price, available into v_menu
    from public.menu_items
    where id = v_menu_item_id;
    if not found or not v_menu.available then
      raise exception 'item_unavailable' using errcode = '22023';
    end if;

    if v_variant_name <> '' then
      select price into v_variant_price
      from public.menu_variants
      where menu_item_id = v_menu_item_id
        and lower(name) = lower(v_variant_name);
      if not found then
        raise exception 'invalid_variant' using errcode = '22023';
      end if;
      v_unit_price := v_variant_price;
      v_item_label := left(v_menu.name || ' (' || v_variant_name || ')', 100);
    else
      v_unit_price := v_menu.price;
      v_item_label := v_menu.name;
    end if;

    select coalesce(gs.gst_rate, v_global_gst), coalesce(gs.station, 'kitchen')
    into v_item_gst, v_item_station
    from public.menu_item_gst_stations gs
    where gs.menu_item_id = v_menu_item_id;
    if not found then
      v_item_gst := v_global_gst;
      v_item_station := 'kitchen';
    end if;

    v_line_total := round(v_unit_price * v_qty, 2);
    v_subtotal := v_subtotal + v_line_total;
    v_summary_parts := array_append(v_summary_parts, v_qty::text || '× ' || v_item_label);

    insert into public.quick_order_items (
      quick_order_id, menu_item_id, item_name, variant_name,
      quantity, unit_price, gst_rate, station, sent_quantity
    ) values (
      v_quick_order_id, v_menu.id, v_item_label, v_variant_name,
      v_qty, v_unit_price, v_item_gst, v_item_station, 0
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

  v_taxable := round(v_subtotal - v_discount, 2);
  v_ratio := case when v_subtotal > 0 then v_taxable / v_subtotal else 0 end;

  for v_qoi in select * from public.quick_order_items where quick_order_id = v_quick_order_id loop
    v_cgst := v_cgst + round(round(v_qoi.unit_price * v_qoi.quantity * v_ratio, 2) * v_qoi.gst_rate / 200, 2);
    v_sgst := v_sgst + round(round(v_qoi.unit_price * v_qoi.quantity * v_ratio, 2) * v_qoi.gst_rate / 200, 2);
  end loop;

  v_gst := v_cgst + v_sgst;
  v_total := round(v_taxable + v_gst, 2);

  update public.quick_orders
  set
    items_summary = left(array_to_string(v_summary_parts, ', '), 1000),
    subtotal = v_subtotal,
    discount_amount = v_discount,
    gst_amount = v_gst,
    total_amount = v_total
  where id = v_quick_order_id;

  if coalesce(p_send_kot, true) then
    perform public.create_quick_kot(v_quick_order_id);
  end if;

  return v_quick_order_id;
end;
$$;

revoke all on function public.create_quick_order_structured(text, text, text, text, text, numeric, text, jsonb, boolean) from public, anon;
grant execute on function public.create_quick_order_structured(text, text, text, text, text, numeric, text, jsonb, boolean) to authenticated;

-- ============================================================================
-- 4. Upgrade create_quick_bill() -> item-wise GST + recipe stock deduction
-- ============================================================================
create or replace function public.create_quick_bill(
  p_quick_order_id uuid,
  p_discount_pct numeric,
  p_payment_mode text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_qo public.quick_orders;
  v_existing uuid;
  v_global_gst numeric(5, 2);
  v_has_structured boolean := false;
  v_subtotal numeric(14, 2) := 0;
  v_discount_type text;
  v_discount_value numeric(14, 2);
  v_discount numeric(14, 2) := 0;
  v_taxable numeric(14, 2) := 0;
  v_ratio numeric := 1;
  v_cgst numeric(14, 2) := 0;
  v_sgst numeric(14, 2) := 0;
  v_gst numeric(14, 2) := 0;
  v_effective_rate numeric(5, 2);
  v_total numeric(14, 2) := 0;
  v_bill_id uuid;
  v_bill_number text;
  v_qoi record;
  v_recipe record;
  v_line_total numeric(14, 2);
  v_line_taxable numeric(14, 2);
  v_line_cgst numeric(14, 2);
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;

  select id into v_existing from public.quick_bills where quick_order_id = p_quick_order_id;
  if v_existing is not null then
    return v_existing;
  end if;

  select * into v_qo from public.quick_orders where id = p_quick_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if p_payment_mode is null or p_payment_mode not in ('cash', 'upi', 'card') then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;

  select gst_rate into v_global_gst from public.settings where id = 1;
  if not found then
    v_global_gst := 5;
  end if;

  select exists (
    select 1 from public.quick_order_items where quick_order_id = p_quick_order_id
  ) into v_has_structured;

  if v_has_structured then
    -- Stock deduction mirrors dine-in create_bill().
    for v_qoi in select * from public.quick_order_items where quick_order_id = p_quick_order_id loop
      if v_qoi.menu_item_id is not null then
        for v_recipe in select * from public.recipes where menu_item_id = v_qoi.menu_item_id loop
          update public.stock_items
          set quantity = quantity - (v_recipe.quantity * v_qoi.quantity),
              updated_at = now()
          where id = v_recipe.stock_item_id
            and quantity >= (v_recipe.quantity * v_qoi.quantity);
          if not found then
            raise exception 'insufficient_stock' using errcode = '22023';
          end if;
        end loop;
      end if;
    end loop;

    select round(coalesce(sum(round(unit_price * quantity, 2)), 0), 2)
    into v_subtotal
    from public.quick_order_items
    where quick_order_id = p_quick_order_id;

    if p_discount_pct is not null then
      v_discount_type := 'percent';
      v_discount_value := greatest(0, least(100, p_discount_pct));
      v_discount := round(v_subtotal * v_discount_value / 100, 2);
    else
      v_discount_type := coalesce(v_qo.discount_type, 'amount');
      v_discount_value := coalesce(v_qo.discount_value, 0);
      if v_discount_type = 'percent' then
        v_discount := round(v_subtotal * greatest(0, least(100, v_discount_value)) / 100, 2);
      else
        v_discount := round(greatest(0, least(v_subtotal, v_discount_value)), 2);
      end if;
    end if;

    v_taxable := round(v_subtotal - v_discount, 2);
    v_ratio := case when v_subtotal > 0 then v_taxable / v_subtotal else 0 end;

    for v_qoi in select * from public.quick_order_items where quick_order_id = p_quick_order_id loop
      v_line_total := round(v_qoi.unit_price * v_qoi.quantity, 2);
      v_line_taxable := round(v_line_total * v_ratio, 2);
      v_line_cgst := round(v_line_taxable * v_qoi.gst_rate / 200, 2);
      v_cgst := v_cgst + v_line_cgst;
      v_sgst := v_sgst + v_line_cgst;
    end loop;

    v_gst := v_cgst + v_sgst;
    v_total := round(v_taxable + v_gst, 2);
    v_effective_rate := case
      when v_taxable > 0 then round(v_gst * 100 / v_taxable, 2)
      else v_global_gst
    end;
    v_bill_number := 'DD-TW-' || lpad(nextval('public.quick_bill_seq')::text, 6, '0');

    insert into public.quick_bills (
      bill_number, quick_order_id, order_type, customer_name, phone, address,
      items_summary, subtotal, discount_type, discount_value, discount_amount,
      gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total,
      payment_mode, created_by
    ) values (
      v_bill_number, v_qo.id, v_qo.order_type, v_qo.customer_name, v_qo.phone, v_qo.address,
      v_qo.items_summary, v_subtotal, v_discount_type, round(v_discount_value, 2), v_discount,
      v_effective_rate, v_taxable, v_cgst, v_sgst, v_gst, v_total,
      p_payment_mode, (select auth.uid())
    ) returning id into v_bill_id;

    insert into public.quick_bill_items (
      quick_bill_id, menu_item_id, item_name, variant_name,
      quantity, unit_price, line_total, gst_rate, cgst_amount, sgst_amount
    )
    select
      v_bill_id,
      qoi.menu_item_id,
      qoi.item_name,
      qoi.variant_name,
      qoi.quantity,
      qoi.unit_price,
      round(qoi.unit_price * qoi.quantity, 2),
      qoi.gst_rate,
      round(round(qoi.unit_price * qoi.quantity * v_ratio, 2) * qoi.gst_rate / 200, 2),
      round(round(qoi.unit_price * qoi.quantity * v_ratio, 2) * qoi.gst_rate / 200, 2)
    from public.quick_order_items qoi
    where qoi.quick_order_id = p_quick_order_id
    order by qoi.created_at, qoi.id;
  else
    -- Legacy free-text quick order fallback.
    v_subtotal := v_qo.total_amount;
    v_discount_type := 'percent';
    v_discount_value := greatest(0, least(100, coalesce(p_discount_pct, 0)));
    v_discount := round(v_subtotal * v_discount_value / 100, 2);
    v_taxable := round(v_subtotal - v_discount, 2);
    v_cgst := round(v_taxable * v_global_gst / 200, 2);
    v_sgst := v_cgst;
    v_gst := v_cgst + v_sgst;
    v_total := round(v_taxable + v_gst, 2);
    v_bill_number := 'DD-TW-' || lpad(nextval('public.quick_bill_seq')::text, 6, '0');

    insert into public.quick_bills (
      bill_number, quick_order_id, order_type, customer_name, phone, address,
      items_summary, subtotal, discount_type, discount_value, discount_amount,
      gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total,
      payment_mode, created_by
    ) values (
      v_bill_number, v_qo.id, v_qo.order_type, v_qo.customer_name, v_qo.phone, v_qo.address,
      v_qo.items_summary, v_subtotal, v_discount_type, round(v_discount_value, 2), v_discount,
      v_global_gst, v_taxable, v_cgst, v_sgst, v_gst, v_total,
      p_payment_mode, (select auth.uid())
    ) returning id into v_bill_id;
  end if;

  update public.quick_orders set status = 'completed' where id = v_qo.id;

  return v_bill_id;
end;
$$;

revoke all on function public.create_quick_bill(uuid, numeric, text) from public, anon;
grant execute on function public.create_quick_bill(uuid, numeric, text) to authenticated;

-- ============================================================================
-- 5. Unified Reports: Dine-In (bills) + Takeaway / Delivery (quick_bills)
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
      'dine_in'::text as order_type,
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
    from (
      values ('cash', 1), ('upi', 2), ('card', 3)
    ) as m(payment_mode, sort_order)
    left join all_bills b on b.payment_mode = m.payment_mode
    group by m.payment_mode, m.sort_order
  ),
  types as (
    select
      t.order_type,
      count(b.id)::integer as bill_count,
      round(coalesce(sum(b.total), 0), 2) as total,
      t.sort_order
    from (
      values ('dine_in', 1), ('takeaway', 2), ('delivery', 3)
    ) as t(order_type, sort_order)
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
      )
      from daily
    ), '[]'::jsonb),
    'payment_modes', coalesce((
      select jsonb_agg(
        jsonb_build_object('payment_mode', payment_mode, 'bill_count', bill_count, 'total', total)
        order by sort_order
      )
      from modes
    ), '[]'::jsonb),
    'order_types', coalesce((
      select jsonb_agg(
        jsonb_build_object('order_type', order_type, 'bill_count', bill_count, 'total', total)
        order by sort_order
      )
      from types
    ), '[]'::jsonb),
    'top_items', coalesce((
      select jsonb_agg(
        jsonb_build_object('item_name', item_name, 'quantity', quantity, 'revenue', revenue)
        order by quantity desc, revenue desc, item_name
      )
      from top_items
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
      'dine_in'::text as order_type,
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
      )
      from paid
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
      )
      from paid
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_advanced_reports(date, date) from public, anon;
grant execute on function public.get_advanced_reports(date, date) to authenticated;
