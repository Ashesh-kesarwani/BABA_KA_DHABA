-- DineDesk Petpooja Advanced Upgrades.
-- 100% additive & idempotent: run AFTER supabase/petpooja_modules.sql.

-- ============================================================================
-- 1. Item-wise GST Override & Kitchen Station Routing
-- ============================================================================
create table if not exists public.menu_item_gst_stations (
  menu_item_id uuid primary key references public.menu_items (id) on delete cascade,
  gst_rate numeric(5, 2) check (gst_rate is null or (gst_rate >= 0 and gst_rate <= 100)),
  station text not null default 'kitchen' check (station in ('kitchen', 'bar', 'dessert', 'bakery')),
  updated_at timestamptz not null default now()
);

alter table public.menu_item_gst_stations enable row level security;
revoke all on table public.menu_item_gst_stations from anon, authenticated;
grant select, insert, update, delete on table public.menu_item_gst_stations to authenticated;

drop policy if exists "item_gst_station_read" on public.menu_item_gst_stations;
create policy "item_gst_station_read" on public.menu_item_gst_stations
  for select to authenticated using (true);

drop policy if exists "item_gst_station_admin" on public.menu_item_gst_stations;
create policy "item_gst_station_admin" on public.menu_item_gst_stations
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ============================================================================
-- 2. Accept QR Order -> Real Table Order + KOT Batch
-- ============================================================================
create or replace function public.accept_qr_order_to_table(p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_req public.qr_order_requests;
  v_order_id uuid;
  v_item jsonb;
  v_menu_item_id uuid;
  v_qty integer;
  v_mi record;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;

  select * into v_req
  from public.qr_order_requests
  where id = p_request_id
  for update;
  if not found then
    raise exception 'request_not_found' using errcode = 'P0002';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'already_processed' using errcode = '22023';
  end if;

  perform 1 from public.tables where id = v_req.table_id for update;
  if not found then
    raise exception 'table_not_found' using errcode = 'P0002';
  end if;

  select id into v_order_id
  from public.orders
  where table_id = v_req.table_id and status = 'open'
  for update;

  if v_order_id is null then
    insert into public.orders (table_id, created_by)
    values (v_req.table_id, (select auth.uid()))
    returning id into v_order_id;
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(v_req.items, '[]'::jsonb)) loop
    v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
    v_qty := greatest(1, least(999, (v_item ->> 'quantity')::integer));

    select id, name, price, available into v_mi
    from public.menu_items
    where id = v_menu_item_id;
    if not found or not v_mi.available then
      continue;
    end if;

    insert into public.order_items (order_id, menu_item_id, item_name, unit_price, quantity)
    values (v_order_id, v_mi.id, v_mi.name, v_mi.price, v_qty)
    on conflict (order_id, menu_item_id) do update
      set quantity = least(999, public.order_items.quantity + excluded.quantity);
  end loop;

  update public.qr_order_requests set status = 'accepted' where id = p_request_id;
  update public.orders set updated_at = now() where id = v_order_id;

  -- Fire a real KOT for all newly added items.
  if exists (
    select 1 from public.order_items
    where order_id = v_order_id and quantity > sent_quantity
  ) then
    perform public.create_kot(v_order_id);
  end if;

  return v_order_id;
end;
$$;

revoke all on function public.accept_qr_order_to_table(uuid) from public, anon;
grant execute on function public.accept_qr_order_to_table(uuid) to authenticated;

-- ============================================================================
-- 3. Merge Open Table Orders (Combine two occupied tables into one order)
-- ============================================================================
create or replace function public.merge_table_orders(p_from_table_id uuid, p_to_table_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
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

  perform 1 from public.tables where id in (p_from_table_id, p_to_table_id) order by id for update;

  select id into v_from_order from public.orders where table_id = p_from_table_id and status = 'open' for update;
  select id into v_to_order from public.orders where table_id = p_to_table_id and status = 'open' for update;

  if v_from_order is null or v_to_order is null then
    raise exception 'both_tables_must_be_open' using errcode = '22023';
  end if;

  for v_line in select * from public.order_items where order_id = v_from_order loop
    insert into public.order_items (
      order_id, menu_item_id, item_name, unit_price, quantity, sent_quantity
    )
    values (
      v_to_order, v_line.menu_item_id, v_line.item_name, v_line.unit_price,
      v_line.quantity, v_line.sent_quantity
    )
    on conflict (order_id, menu_item_id) do update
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

-- ============================================================================
-- 4. Auto CRM Link & Loyalty Points Award on Saved Bills
-- ============================================================================
create table if not exists public.bill_customers (
  bill_id uuid primary key references public.bills (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  points_awarded integer not null default 0 check (points_awarded >= 0),
  created_at timestamptz not null default now()
);

alter table public.bill_customers enable row level security;
revoke all on table public.bill_customers from anon, authenticated;
grant select on table public.bill_customers to authenticated;

drop policy if exists "bill_customers_read" on public.bill_customers;
create policy "bill_customers_read" on public.bill_customers
  for select to authenticated using (true);

create or replace function public.link_customer_to_bill(
  p_bill_id uuid,
  p_phone text,
  p_name text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_bill public.bills;
  v_phone text := btrim(coalesce(p_phone, ''));
  v_name text := btrim(coalesce(nullif(btrim(p_name), ''), 'Guest'));
  v_customer_id uuid;
  v_points integer;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if char_length(v_phone) < 7 then
    raise exception 'invalid_phone' using errcode = '22023';
  end if;

  select * into v_bill from public.bills where id = p_bill_id;
  if not found then
    raise exception 'bill_not_found' using errcode = 'P0002';
  end if;

  if exists (select 1 from public.bill_customers where bill_id = p_bill_id) then
    raise exception 'already_linked' using errcode = '23505';
  end if;

  v_points := greatest(0, floor(v_bill.total / 100)::integer);

  insert into public.customers (name, phone, visits, total_spent, loyalty_points)
  values (left(v_name, 80), left(v_phone, 20), 1, v_bill.total, v_points)
  on conflict (phone) do update
    set visits = public.customers.visits + 1,
        total_spent = public.customers.total_spent + excluded.total_spent,
        loyalty_points = public.customers.loyalty_points + excluded.loyalty_points
  returning id into v_customer_id;

  insert into public.bill_customers (bill_id, customer_id, points_awarded)
  values (p_bill_id, v_customer_id, v_points);

  return v_customer_id;
end;
$$;

revoke all on function public.link_customer_to_bill(uuid, text, text) from public, anon;
grant execute on function public.link_customer_to_bill(uuid, text, text) to authenticated;

-- ============================================================================
-- 5. Takeaway / Delivery GST Invoices (DD-TW-XXXXXX)
-- ============================================================================
create sequence if not exists public.quick_bill_seq;

create table if not exists public.quick_bills (
  id uuid primary key default gen_random_uuid(),
  bill_number text not null unique,
  quick_order_id uuid not null unique references public.quick_orders (id) on delete cascade,
  order_type text not null,
  customer_name text not null,
  phone text not null default '',
  address text not null default '',
  items_summary text not null,
  subtotal numeric(14, 2) not null check (subtotal >= 0),
  discount_amount numeric(14, 2) not null default 0 check (discount_amount >= 0),
  gst_rate numeric(5, 2) not null check (gst_rate >= 0 and gst_rate <= 100),
  taxable_amount numeric(14, 2) not null check (taxable_amount >= 0),
  cgst_amount numeric(14, 2) not null check (cgst_amount >= 0),
  sgst_amount numeric(14, 2) not null check (sgst_amount >= 0),
  total numeric(14, 2) not null check (total >= 0),
  payment_mode text not null check (payment_mode in ('cash', 'upi', 'card')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.quick_bills enable row level security;
revoke all on table public.quick_bills from anon, authenticated;
grant select on table public.quick_bills to authenticated;
drop policy if exists "quick_bills_read" on public.quick_bills;
create policy "quick_bills_read" on public.quick_bills
  for select to authenticated using (true);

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
  v_gst_rate numeric(5, 2);
  v_discount numeric(14, 2);
  v_taxable numeric(14, 2);
  v_cgst numeric(14, 2);
  v_sgst numeric(14, 2);
  v_total numeric(14, 2);
  v_bill_id uuid;
  v_bill_number text;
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

  if p_payment_mode not in ('cash', 'upi', 'card') then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;

  select gst_rate into v_gst_rate from public.settings where id = 1;
  if not found then
    v_gst_rate := 5;
  end if;

  v_discount := round(v_qo.total_amount * greatest(0, least(100, coalesce(p_discount_pct, 0))) / 100, 2);
  v_taxable := round(v_qo.total_amount - v_discount, 2);
  v_cgst := round(v_taxable * v_gst_rate / 200, 2);
  v_sgst := v_cgst;
  v_total := round(v_taxable + v_cgst + v_sgst, 2);
  v_bill_number := 'DD-TW-' || lpad(nextval('public.quick_bill_seq')::text, 6, '0');

  insert into public.quick_bills (
    bill_number, quick_order_id, order_type, customer_name, phone, address,
    items_summary, subtotal, discount_amount, gst_rate, taxable_amount,
    cgst_amount, sgst_amount, total, payment_mode, created_by
  ) values (
    v_bill_number, v_qo.id, v_qo.order_type, v_qo.customer_name, v_qo.phone, v_qo.address,
    v_qo.items_summary, v_qo.total_amount, v_discount, v_gst_rate, v_taxable,
    v_cgst, v_sgst, v_total, p_payment_mode, (select auth.uid())
  ) returning id into v_bill_id;

  update public.quick_orders set status = 'completed' where id = v_qo.id;

  return v_bill_id;
end;
$$;

revoke all on function public.create_quick_bill(uuid, numeric, text) from public, anon;
grant execute on function public.create_quick_bill(uuid, numeric, text) to authenticated;
