-- DineDesk Petpooja Gaps Fix (variants, item-wise GST, itemized split bills, outlet_id columns).
-- 100% additive & idempotent: run AFTER supabase/petpooja_advanced.sql.

-- ============================================================================
-- 1. Order Item Variants (Half / Full as distinct order lines)
-- ============================================================================
alter table public.order_items
  add column if not exists variant_name text not null default '';

drop index if exists public.order_items_order_menu_unique;
create unique index if not exists order_items_order_menu_variant_unique
  on public.order_items (order_id, menu_item_id, variant_name);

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
  v_variant_name text;
  v_quantity integer;
  v_keys text[] := '{}';
  v_key text;
  v_menu record;
  v_variant_price numeric(10, 2);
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
      v_variant_name := btrim(coalesce(left(v_item ->> 'variant_name', 40), ''));
    exception when others then
      raise exception 'invalid_items' using errcode = '22023';
    end;

    if v_menu_item_id is null or v_quantity is null or v_quantity < 1 or v_quantity > 999 then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    v_key := v_menu_item_id::text || '::' || v_variant_name;
    if v_key = any(v_keys) then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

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
        raise exception 'invalid_items' using errcode = '22023';
      end if;
      v_price := v_variant_price;
      v_item_label := left(v_menu.name || ' (' || v_variant_name || ')', 100);
    else
      v_price := v_menu.price;
      v_item_label := v_menu.name;
    end if;

    insert into public.order_items (
      order_id, menu_item_id, variant_name, item_name, unit_price, quantity
    )
    values (v_order_id, v_menu.id, v_variant_name, v_item_label, v_price, v_quantity)
    on conflict (order_id, menu_item_id, variant_name) do update
      set quantity = excluded.quantity;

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
-- 2. Item-wise GST Calculation in create_bill() (with recipe stock deduction)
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

  -- Stock deduction
  for v_oi in select * from public.order_items where order_id = p_order_id loop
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
  end loop;

  select gst_rate into v_global_gst from public.settings where id = 1;
  if not found then
    v_global_gst := 5;
  end if;

  v_taxable := round(v_subtotal - v_discount, 2);
  if v_subtotal > 0 then
    v_ratio := v_taxable / v_subtotal;
  else
    v_ratio := 0;
  end if;

  -- Per-item GST override support (falls back to global GST rate).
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

  select name into v_table_name from public.tables where id = v_order.table_id;
  v_bill_number := 'DD-' || lpad(nextval('public.bill_number_seq')::text, 6, '0');

  insert into public.bills (
    bill_number, order_id, table_id, table_name,
    subtotal, discount_type, discount_value, discount_amount,
    gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total,
    payment_mode, created_by
  ) values (
    v_bill_number, p_order_id, v_order.table_id, coalesce(v_table_name, 'Table'),
    v_subtotal, p_discount_type, round(p_discount_value, 2), v_discount,
    v_effective_rate, v_taxable, v_cgst, v_sgst, v_gst, v_total,
    p_payment_mode, (select auth.uid())
  ) returning id into v_bill_id;

  insert into public.bill_items (bill_id, item_name, unit_price, quantity, line_total)
  select v_bill_id, item_name, unit_price, quantity, round(unit_price * quantity, 2)
  from public.order_items
  where order_id = p_order_id
  order by created_at, id;

  update public.orders set status = 'paid', updated_at = now() where id = p_order_id;

  return v_bill_id;
end;
$$;

revoke all on function public.create_bill(uuid, text, numeric, text) from public;
grant execute on function public.create_bill(uuid, text, numeric, text) to authenticated;

-- ============================================================================
-- 3. Itemized Split GST Bill RPC (splits selected quantities to a real DD- bill)
-- ============================================================================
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

  -- Create a paid child order row so orders_one_open_per_table stays satisfied.
  insert into public.orders (table_id, status, created_by)
  values (v_order.table_id, 'paid', (select auth.uid()))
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

    -- Deduct stock for the split portion.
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
    bill_number, order_id, table_id, table_name,
    subtotal, discount_type, discount_value, discount_amount,
    gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total,
    payment_mode, created_by
  ) values (
    v_bill_number, v_split_order_id, v_order.table_id, coalesce(v_table_name, 'Table') || ' (Split)',
    v_subtotal, 'amount', 0, 0,
    v_effective_rate, v_subtotal, v_cgst, v_sgst, v_gst, v_total,
    p_payment_mode, (select auth.uid())
  ) returning id into v_bill_id;

  insert into public.bill_items (bill_id, item_name, unit_price, quantity, line_total)
  select
    v_bill_id,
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
-- 4. Multi-Outlet Nullable Columns (safe foundation for per-branch isolation)
-- ============================================================================
alter table public.tables add column if not exists outlet_id uuid references public.outlets (id) on delete set null;
alter table public.orders add column if not exists outlet_id uuid references public.outlets (id) on delete set null;
alter table public.bills add column if not exists outlet_id uuid references public.outlets (id) on delete set null;

create index if not exists tables_outlet_id_idx on public.tables (outlet_id);
create index if not exists orders_outlet_id_idx on public.orders (outlet_id);
create index if not exists bills_outlet_id_idx on public.bills (outlet_id);
