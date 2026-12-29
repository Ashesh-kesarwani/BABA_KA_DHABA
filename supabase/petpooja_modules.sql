-- DineDesk Petpooja-style expansion modules.
-- 100% additive & backwards-compatible: run this AFTER all existing migrations,
-- reports.sql, inventory.sql, and website.sql.
-- Safe to run multiple times (idempotent).

-- ============================================================================
-- 1. Table Reservations & Waitlist
-- ============================================================================
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  guest_name text not null check (guest_name = btrim(guest_name) and char_length(guest_name) between 1 and 80),
  phone text not null default '',
  party_size integer not null check (party_size between 1 and 50),
  reserved_at timestamptz not null,
  table_id uuid references public.tables (id) on delete set null,
  status text not null default 'booked' check (status in ('booked', 'seated', 'completed', 'cancelled')),
  notes text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists reservations_reserved_at_idx on public.reservations (reserved_at);

alter table public.reservations enable row level security;
revoke all on table public.reservations from anon, authenticated;
grant select, insert, update, delete on table public.reservations to authenticated;

drop policy if exists "reservations_staff_all" on public.reservations;
create policy "reservations_staff_all"
on public.reservations for all
to authenticated
using (true)
with check (true);

-- ============================================================================
-- 2. CRM: Customers, Loyalty Points & Public QR Feedback
-- ============================================================================
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 80),
  phone text not null unique check (phone = btrim(phone) and char_length(phone) between 7 and 20),
  email text not null default '',
  visits integer not null default 0 check (visits >= 0),
  total_spent numeric(14, 2) not null default 0 check (total_spent >= 0),
  loyalty_points integer not null default 0 check (loyalty_points >= 0),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.customer_feedback (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null default '',
  phone text not null default '',
  rating integer not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1000),
  created_at timestamptz not null default now()
);

alter table public.customers enable row level security;
alter table public.customer_feedback enable row level security;

revoke all on table public.customers from anon, authenticated;
grant select, insert, update, delete on table public.customers to authenticated;

drop policy if exists "customers_staff_all" on public.customers;
create policy "customers_staff_all"
on public.customers for all
to authenticated
using (true)
with check (true);

revoke all on table public.customer_feedback from anon, authenticated;
grant insert on table public.customer_feedback to anon, authenticated;
grant select, delete on table public.customer_feedback to authenticated;

drop policy if exists "feedback_public_insert" on public.customer_feedback;
create policy "feedback_public_insert"
on public.customer_feedback for insert
to anon, authenticated
with check (rating between 1 and 5);

drop policy if exists "feedback_staff_read" on public.customer_feedback;
create policy "feedback_staff_read"
on public.customer_feedback for select
to authenticated
using (true);

drop policy if exists "feedback_admin_delete" on public.customer_feedback;
create policy "feedback_admin_delete"
on public.customer_feedback for delete
to authenticated
using ((select public.is_admin()));

-- ============================================================================
-- 3. Inventory Supply Chain: Vendors, Purchase Orders & Wastage Logs
-- ============================================================================
create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 100),
  phone text not null default '',
  gstin text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid references public.vendors (id) on delete set null,
  stock_item_id uuid not null references public.stock_items (id) on delete restrict,
  quantity numeric(14, 3) not null check (quantity > 0),
  total_cost numeric(14, 2) not null default 0 check (total_cost >= 0),
  invoice_ref text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.wastage_logs (
  id uuid primary key default gen_random_uuid(),
  stock_item_id uuid not null references public.stock_items (id) on delete restrict,
  quantity numeric(14, 3) not null check (quantity > 0),
  reason text not null default '' check (char_length(reason) <= 200),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.vendors enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.wastage_logs enable row level security;

revoke all on table public.vendors from anon, authenticated;
grant select, insert, update, delete on table public.vendors to authenticated;
drop policy if exists "vendors_read" on public.vendors;
create policy "vendors_read" on public.vendors for select to authenticated using (true);
drop policy if exists "vendors_admin" on public.vendors;
create policy "vendors_admin" on public.vendors for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on table public.purchase_orders from anon, authenticated;
grant select on table public.purchase_orders to authenticated;
drop policy if exists "po_admin_read" on public.purchase_orders;
create policy "po_admin_read" on public.purchase_orders for select to authenticated
  using ((select public.is_admin()));

revoke all on table public.wastage_logs from anon, authenticated;
grant select on table public.wastage_logs to authenticated;
drop policy if exists "wastage_admin_read" on public.wastage_logs;
create policy "wastage_admin_read" on public.wastage_logs for select to authenticated
  using ((select public.is_admin()));

create or replace function public.record_purchase_order(
  p_vendor_id uuid,
  p_stock_item_id uuid,
  p_quantity numeric,
  p_total_cost numeric,
  p_invoice_ref text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;

  update public.stock_items
  set quantity = quantity + p_quantity, updated_at = now()
  where id = p_stock_item_id;
  if not found then
    raise exception 'stock_item_not_found' using errcode = 'P0002';
  end if;

  insert into public.purchase_orders (vendor_id, stock_item_id, quantity, total_cost, invoice_ref, created_by)
  values (p_vendor_id, p_stock_item_id, p_quantity, greatest(coalesce(p_total_cost, 0), 0), btrim(coalesce(p_invoice_ref, '')), (select auth.uid()))
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.record_wastage(
  p_stock_item_id uuid,
  p_quantity numeric,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;

  update public.stock_items
  set quantity = quantity - p_quantity, updated_at = now()
  where id = p_stock_item_id and quantity >= p_quantity;
  if not found then
    raise exception 'insufficient_stock' using errcode = '22023';
  end if;

  insert into public.wastage_logs (stock_item_id, quantity, reason, created_by)
  values (p_stock_item_id, p_quantity, btrim(coalesce(p_reason, '')), (select auth.uid()))
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.record_purchase_order(uuid, uuid, numeric, numeric, text) from public, anon;
grant execute on function public.record_purchase_order(uuid, uuid, numeric, numeric, text) to authenticated;
revoke all on function public.record_wastage(uuid, numeric, text) from public, anon;
grant execute on function public.record_wastage(uuid, numeric, text) to authenticated;

-- ============================================================================
-- 4. Menu Meta (Veg/Non-Veg, HSN, Prep time) & Variants (Half/Full)
-- ============================================================================
create table if not exists public.menu_item_meta (
  menu_item_id uuid primary key references public.menu_items (id) on delete cascade,
  dietary_type text not null default 'veg' check (dietary_type in ('veg', 'non_veg', 'egg', 'vegan')),
  description text not null default '' check (char_length(description) <= 300),
  hsn_code text not null default '' check (char_length(hsn_code) <= 20),
  prep_minutes integer check (prep_minutes is null or prep_minutes between 1 and 240),
  updated_at timestamptz not null default now()
);

create table if not exists public.menu_variants (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 40),
  price numeric(10, 2) not null check (price >= 0),
  created_at timestamptz not null default now(),
  unique (menu_item_id, name)
);

alter table public.menu_item_meta enable row level security;
alter table public.menu_variants enable row level security;

revoke all on table public.menu_item_meta from anon, authenticated;
grant select, insert, update, delete on table public.menu_item_meta to authenticated;
drop policy if exists "menu_meta_read" on public.menu_item_meta;
create policy "menu_meta_read" on public.menu_item_meta for select to authenticated using (true);
drop policy if exists "menu_meta_admin" on public.menu_item_meta;
create policy "menu_meta_admin" on public.menu_item_meta for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on table public.menu_variants from anon, authenticated;
grant select, insert, update, delete on table public.menu_variants to authenticated;
drop policy if exists "menu_variants_read" on public.menu_variants;
create policy "menu_variants_read" on public.menu_variants for select to authenticated using (true);
drop policy if exists "menu_variants_admin" on public.menu_variants;
create policy "menu_variants_admin" on public.menu_variants for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ============================================================================
-- 5. Takeaway / Delivery Quick Orders
-- ============================================================================
create sequence if not exists public.quick_order_seq;

create table if not exists public.quick_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  order_type text not null check (order_type in ('takeaway', 'delivery')),
  customer_name text not null check (customer_name = btrim(customer_name) and char_length(customer_name) between 1 and 80),
  phone text not null default '',
  address text not null default '',
  items_summary text not null check (char_length(items_summary) between 1 and 1000),
  total_amount numeric(14, 2) not null default 0 check (total_amount >= 0),
  payment_mode text not null default 'cash' check (payment_mode in ('cash', 'upi', 'card')),
  status text not null default 'preparing' check (status in ('preparing', 'ready', 'completed', 'cancelled')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.quick_orders enable row level security;
revoke all on table public.quick_orders from anon, authenticated;
grant select, insert, update, delete on table public.quick_orders to authenticated;
grant usage, select on sequence public.quick_order_seq to authenticated;

drop policy if exists "quick_orders_staff_all" on public.quick_orders;
create policy "quick_orders_staff_all"
on public.quick_orders for all
to authenticated
using (true)
with check (true);

-- ============================================================================
-- 6. Table Shift RPC (move open order from one table to an empty table)
-- ============================================================================
create or replace function public.shift_table_order(p_from_table_id uuid, p_to_table_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_from_table_id is null or p_to_table_id is null or p_from_table_id = p_to_table_id then
    raise exception 'invalid_tables' using errcode = '22023';
  end if;

  perform 1 from public.tables where id in (p_from_table_id, p_to_table_id) order by id for update;

  select id into v_order_id from public.orders where table_id = p_from_table_id and status = 'open' for update;
  if v_order_id is null then
    raise exception 'no_open_order' using errcode = 'P0002';
  end if;

  if exists (select 1 from public.orders where table_id = p_to_table_id and status = 'open') then
    raise exception 'target_occupied' using errcode = '23505';
  end if;

  update public.orders
  set table_id = p_to_table_id, updated_at = now()
  where id = v_order_id;

  return v_order_id;
end;
$$;

revoke all on function public.shift_table_order(uuid, uuid) from public, anon;
grant execute on function public.shift_table_order(uuid, uuid) to authenticated;

-- ============================================================================
-- 7. QR Scan & Order (Public table menu + safe guest request queue)
-- ============================================================================
create table if not exists public.qr_order_requests (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.tables (id) on delete cascade,
  table_name text not null,
  guest_name text not null default '',
  items jsonb not null default '[]'::jsonb,
  total_estimate numeric(14, 2) not null default 0 check (total_estimate >= 0),
  notes text not null default '' check (char_length(notes) <= 300),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'dismissed')),
  created_at timestamptz not null default now()
);

alter table public.qr_order_requests enable row level security;
revoke all on table public.qr_order_requests from anon, authenticated;
grant select, update, delete on table public.qr_order_requests to authenticated;

drop policy if exists "qr_requests_staff_all" on public.qr_order_requests;
create policy "qr_requests_staff_all"
on public.qr_order_requests for all
to authenticated
using (true)
with check (true);

create or replace function public.get_public_qr_menu(p_table_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_table_name text;
  v_items jsonb;
begin
  select name into v_table_name from public.tables where id = p_table_id;
  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', mi.id,
      'name', mi.name,
      'price', mi.price,
      'category', mc.name,
      'dietary_type', coalesce(mm.dietary_type, 'veg'),
      'description', coalesce(mm.description, ''),
      'prep_minutes', mm.prep_minutes
    )
    order by mc.name, mi.name
  ), '[]'::jsonb)
  into v_items
  from public.menu_items mi
  join public.menu_categories mc on mc.id = mi.category_id
  left join public.menu_item_meta mm on mm.menu_item_id = mi.id
  where mi.available = true;

  return jsonb_build_object(
    'table_id', p_table_id,
    'table_name', v_table_name,
    'items', v_items
  );
end;
$$;

create or replace function public.submit_qr_order(
  p_table_id uuid,
  p_guest_name text,
  p_notes text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_table_name text;
  v_item jsonb;
  v_menu_item_id uuid;
  v_qty integer;
  v_mi record;
  v_clean jsonb := '[]'::jsonb;
  v_total numeric(14, 2) := 0;
  v_req_id uuid;
begin
  select name into v_table_name from public.tables where id = p_table_id;
  if not found then
    raise exception 'table_not_found' using errcode = 'P0002';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty_order' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
    v_qty := (v_item ->> 'quantity')::integer;
    if v_menu_item_id is null or v_qty is null or v_qty < 1 or v_qty > 50 then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    select id, name, price into v_mi
    from public.menu_items
    where id = v_menu_item_id and available = true;
    if not found then
      raise exception 'item_unavailable' using errcode = '22023';
    end if;

    v_clean := v_clean || jsonb_build_object(
      'menu_item_id', v_mi.id,
      'name', v_mi.name,
      'price', v_mi.price,
      'quantity', v_qty
    );
    v_total := v_total + round(v_mi.price * v_qty, 2);
  end loop;

  insert into public.qr_order_requests (table_id, table_name, guest_name, items, total_estimate, notes)
  values (
    p_table_id,
    v_table_name,
    btrim(coalesce(left(p_guest_name, 80), '')),
    v_clean,
    v_total,
    btrim(coalesce(left(p_notes, 300), ''))
  )
  returning id into v_req_id;

  return v_req_id;
end;
$$;

revoke all on function public.get_public_qr_menu(uuid) from public;
grant execute on function public.get_public_qr_menu(uuid) to anon, authenticated;
revoke all on function public.submit_qr_order(uuid, text, text, jsonb) from public;
grant execute on function public.submit_qr_order(uuid, text, text, jsonb) to anon, authenticated;

-- ============================================================================
-- 8. Daily Shift Tasks (Stepwise-style operations checklist)
-- ============================================================================
create table if not exists public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (title = btrim(title) and char_length(title) between 1 and 120),
  shift text not null default 'opening' check (shift in ('opening', 'service', 'closing')),
  assigned_to text not null default '',
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.daily_tasks enable row level security;
revoke all on table public.daily_tasks from anon, authenticated;
grant select, insert, update, delete on table public.daily_tasks to authenticated;

drop policy if exists "daily_tasks_staff_all" on public.daily_tasks;
create policy "daily_tasks_staff_all"
on public.daily_tasks for all
to authenticated
using (true)
with check (true);

-- ============================================================================
-- 9. Multi-Outlet Management
-- ============================================================================
create table if not exists public.outlets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 100),
  city text not null default '',
  address text not null default '',
  phone text not null default '',
  gstin text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.outlets enable row level security;
revoke all on table public.outlets from anon, authenticated;
grant select, insert, update, delete on table public.outlets to authenticated;

drop policy if exists "outlets_read" on public.outlets;
create policy "outlets_read" on public.outlets for select to authenticated using (true);
drop policy if exists "outlets_admin" on public.outlets;
create policy "outlets_admin" on public.outlets for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ============================================================================
-- 10. Advanced Reports RPC (GST Summary, Hourly IST, Staff-wise, Bill Rows)
-- ============================================================================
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
      b.id, b.bill_number, b.table_name, b.subtotal, b.discount_amount,
      b.taxable_amount, b.cgst_amount, b.sgst_amount, b.gst_amount,
      b.total, b.payment_mode, b.created_by, b.created_at
    from public.bills b
    join public.orders o on o.id = b.order_id
    where o.status = 'paid'
      and b.created_at >= v_from
      and b.created_at < v_to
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
          coalesce(nullif(p.full_name, ''), 'Staff') as staff_name,
          count(*)::integer as cnt,
          round(coalesce(sum(paid.total), 0), 2) as tot
        from paid
        left join public.profiles p on p.id = paid.created_by
        group by 1
      ) s
    ), '[]'::jsonb),
    'bills', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'bill_number', bill_number,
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
