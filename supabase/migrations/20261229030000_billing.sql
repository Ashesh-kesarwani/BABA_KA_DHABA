-- DineDesk billing. Run after 20261229020000_tables_orders.sql.
-- Admin sets GST rate; Admin + Cashier can create bills for open orders.
-- Totals are calculated in create_bill() on the database side.

create table if not exists public.settings (
  id smallint primary key default 1 check (id = 1),
  gst_rate numeric(5, 2) not null default 5 check (gst_rate >= 0 and gst_rate <= 100),
  updated_at timestamptz not null default now()
);

insert into public.settings (id, gst_rate)
values (1, 5)
on conflict (id) do nothing;

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check check (status in ('open', 'paid', 'closed'));

create sequence if not exists public.bill_number_seq;

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  bill_number text not null unique,
  order_id uuid not null unique references public.orders (id) on delete restrict,
  table_id uuid not null references public.tables (id) on delete restrict,
  table_name text not null,
  subtotal numeric(14, 2) not null check (subtotal >= 0),
  discount_type text not null check (discount_type in ('amount', 'percent')),
  discount_value numeric(14, 2) not null check (discount_value >= 0),
  discount_amount numeric(14, 2) not null check (discount_amount >= 0),
  gst_rate numeric(5, 2) not null check (gst_rate >= 0 and gst_rate <= 100),
  taxable_amount numeric(14, 2) not null check (taxable_amount >= 0),
  cgst_amount numeric(14, 2) not null check (cgst_amount >= 0),
  sgst_amount numeric(14, 2) not null check (sgst_amount >= 0),
  gst_amount numeric(14, 2) not null check (gst_amount >= 0),
  total numeric(14, 2) not null check (total >= 0),
  payment_mode text not null check (payment_mode in ('cash', 'upi', 'card')),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.bill_items (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills (id) on delete cascade,
  item_name text not null check (char_length(item_name) between 1 and 100),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 999),
  line_total numeric(14, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index if not exists bill_items_bill_id_idx
  on public.bill_items (bill_id);
create index if not exists bills_created_at_idx
  on public.bills (created_at desc);

alter table public.settings enable row level security;
alter table public.bills enable row level security;
alter table public.bill_items enable row level security;

-- GST setting: everyone logged in can read; only Admin can update.
revoke all on table public.settings from anon, authenticated;
grant select on table public.settings to authenticated;
grant update (gst_rate, updated_at) on table public.settings to authenticated;

drop policy if exists "settings_read" on public.settings;
create policy "settings_read"
on public.settings for select
to authenticated
using (true);

drop policy if exists "settings_admin_update" on public.settings;
create policy "settings_admin_update"
on public.settings for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

-- Bills: readable by logged-in staff; writes go through create_bill().
revoke all on table public.bills from anon, authenticated;
revoke all on table public.bill_items from anon, authenticated;
grant select on table public.bills to authenticated;
grant select on table public.bill_items to authenticated;

revoke all on sequence public.bill_number_seq from public, anon, authenticated;

drop policy if exists "bills_read" on public.bills;
create policy "bills_read"
on public.bills for select
to authenticated
using (true);

drop policy if exists "bill_items_read" on public.bill_items;
create policy "bill_items_read"
on public.bill_items for select
to authenticated
using (true);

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
  v_gst_rate numeric(5, 2);
  v_taxable numeric(14, 2);
  v_cgst numeric(14, 2);
  v_sgst numeric(14, 2);
  v_gst numeric(14, 2);
  v_total numeric(14, 2);
  v_bill_id uuid;
  v_bill_number text;
  v_item_count integer;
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

  -- Lock the order so two bill attempts cannot succeed at the same time.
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

  select count(*) into v_item_count
  from public.order_items
  where order_id = p_order_id;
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

  select gst_rate into v_gst_rate from public.settings where id = 1;
  if not found then
    v_gst_rate := 5;
  end if;

  v_taxable := round(v_subtotal - v_discount, 2);
  v_cgst := round(v_taxable * v_gst_rate / 200, 2);
  v_sgst := v_cgst;
  v_gst := v_cgst + v_sgst;
  v_total := round(v_taxable + v_gst, 2);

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
    v_gst_rate, v_taxable, v_cgst, v_sgst, v_gst, v_total,
    p_payment_mode, (select auth.uid())
  ) returning id into v_bill_id;

  insert into public.bill_items (bill_id, item_name, unit_price, quantity, line_total)
  select v_bill_id, item_name, unit_price, quantity, round(unit_price * quantity, 2)
  from public.order_items
  where order_id = p_order_id
  order by created_at, id;

  update public.orders
  set status = 'paid', updated_at = now()
  where id = p_order_id;

  return v_bill_id;
end;
$$;

revoke all on function public.create_bill(uuid, text, numeric, text) from public;
grant execute on function public.create_bill(uuid, text, numeric, text) to authenticated;
