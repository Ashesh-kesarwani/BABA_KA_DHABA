-- ============================================================================
-- BABA KA DHABA: Step 5 — Financial Accounting, Expense Tracking, Daybook,
-- Automated Slab-Wise GST Breakdown & Reconciliation (CGST / SGST / IGST).
-- Run AFTER 20261231030000_recipes_auto_deduct.sql (Step 4).
-- Safe & idempotent (re-runnable).
-- ============================================================================

-- ============================================================================
-- 1. Expenses table + indexes + strict outlet-scoped RLS
-- ============================================================================
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete restrict,
  category text not null check (category in ('raw_material', 'rent', 'utilities', 'salary', 'maintenance', 'misc')),
  amount numeric(14, 2) not null check (amount > 0),
  gst_amount numeric(14, 2) not null default 0 check (gst_amount >= 0 and gst_amount <= amount),
  payment_mode text not null check (payment_mode in ('cash', 'upi', 'card', 'bank_transfer')),
  vendor_name text not null default '' check (char_length(vendor_name) <= 100),
  receipt_ref text not null default '' check (char_length(receipt_ref) <= 60),
  notes text not null default '' check (char_length(notes) <= 300),
  recorded_by uuid references public.profiles (id) on delete set null,
  expense_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists expenses_outlet_date_idx on public.expenses (outlet_id, expense_date desc);
create index if not exists expenses_outlet_category_idx on public.expenses (outlet_id, category);

alter table public.expenses enable row level security;
revoke all on table public.expenses from anon, authenticated;
grant select on table public.expenses to authenticated;

drop policy if exists "expenses_admin_manager_read" on public.expenses;
create policy "expenses_admin_manager_read"
on public.expenses for select to authenticated
using (
  (select public.is_admin_or_manager())
  and (select public.can_access_outlet(outlet_id))
);
-- Writes go exclusively through save_expense() / archive_expense() RPCs for audit logging.

-- ============================================================================
-- 2. GST columns on bills, bill_items & purchase_orders + backfill
-- ============================================================================
alter table public.bills
  add column if not exists igst_amount numeric(14, 2) not null default 0;

alter table public.bill_items
  add column if not exists gst_rate numeric(5, 2) not null default 5,
  add column if not exists taxable_amount numeric(14, 2) not null default 0,
  add column if not exists cgst_amount numeric(14, 2) not null default 0,
  add column if not exists sgst_amount numeric(14, 2) not null default 0,
  add column if not exists igst_amount numeric(14, 2) not null default 0,
  add column if not exists gst_amount numeric(14, 2) not null default 0;

-- Backfill existing bill_items proportionally from parent bills so historical slabs populate cleanly
update public.bill_items bi
set
  gst_rate = b.gst_rate,
  taxable_amount = round(
    bi.line_total * (case when b.subtotal > 0 then b.taxable_amount / b.subtotal else 1 end),
    2
  ),
  cgst_amount = round(
    bi.line_total * (case when b.subtotal > 0 then b.taxable_amount / b.subtotal else 1 end) * b.gst_rate / 200,
    2
  ),
  sgst_amount = round(
    bi.line_total * (case when b.subtotal > 0 then b.taxable_amount / b.subtotal else 1 end) * b.gst_rate / 200,
    2
  ),
  igst_amount = 0,
  gst_amount = round(
    bi.line_total * (case when b.subtotal > 0 then b.taxable_amount / b.subtotal else 1 end) * b.gst_rate / 100,
    2
  )
from public.bills b
where b.id = bi.bill_id
  and bi.taxable_amount = 0
  and bi.line_total > 0;

do $$
begin
  if to_regclass('public.purchase_orders') is not null then
    alter table public.purchase_orders
      add column if not exists gst_amount numeric(14, 2) not null default 0;
  end if;
end
$$;

-- Extend audit_logs CHECK constraints for expenses
alter table public.audit_logs drop constraint if exists audit_logs_action_check;
alter table public.audit_logs
  add constraint audit_logs_action_check check (action in (
    'discount_applied',
    'discount_overridden',
    'order_void_requested',
    'order_voided',
    'order_cancelled',
    'order_void_rejected',
    'bill_void_requested',
    'bill_voided',
    'bill_void_rejected',
    'kot_voided',
    'rbac_settings_updated',
    'role_changed',
    'stock_adjusted',
    'low_stock_alert',
    'recipe_updated',
    'expense_recorded',
    'expense_updated',
    'expense_archived'
  ));

alter table public.audit_logs drop constraint if exists audit_logs_entity_type_check;
alter table public.audit_logs
  add constraint audit_logs_entity_type_check
  check (entity_type in ('order', 'bill', 'kot', 'settings', 'staff', 'inventory', 'recipe', 'expense'));

-- ============================================================================
-- 3. Expense CRUD RPCs (Admin / Manager, outlet-scoped, soft-archive, audited)
-- ============================================================================
create or replace function public.save_expense(
  p_expense_id uuid,
  p_outlet_id uuid,
  p_category text,
  p_amount numeric,
  p_gst_amount numeric,
  p_payment_mode text,
  p_vendor_name text,
  p_receipt_ref text,
  p_notes text,
  p_expense_date date
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_outlet_id uuid := p_outlet_id;
  v_amount numeric(14, 2) := round(coalesce(p_amount, 0), 2);
  v_gst numeric(14, 2) := round(greatest(0, coalesce(p_gst_amount, 0)), 2);
  v_vendor text := btrim(coalesce(left(p_vendor_name, 100), ''));
  v_receipt text := btrim(coalesce(left(p_receipt_ref, 60), ''));
  v_notes text := btrim(coalesce(left(p_notes, 300), ''));
  v_date date := coalesce(p_expense_date, (now() at time zone 'Asia/Kolkata')::date);
  v_id uuid;
  v_is_edit boolean := false;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_outlet_id is null then v_outlet_id := public.default_outlet_id(); end if;
  if v_outlet_id is null or not public.can_access_outlet(v_outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_category not in ('raw_material', 'rent', 'utilities', 'salary', 'maintenance', 'misc') then
    raise exception 'invalid_category' using errcode = '22023';
  end if;
  if p_payment_mode not in ('cash', 'upi', 'card', 'bank_transfer') then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;
  if v_amount <= 0 or v_gst > v_amount then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  if p_expense_id is not null then
    update public.expenses
    set category = p_category,
        amount = v_amount,
        gst_amount = v_gst,
        payment_mode = p_payment_mode,
        vendor_name = v_vendor,
        receipt_ref = v_receipt,
        notes = v_notes,
        expense_date = v_date,
        updated_at = now()
    where id = p_expense_id
      and outlet_id = v_outlet_id
      and is_deleted = false
    returning id into v_id;

    if v_id is null then
      raise exception 'expense_not_found' using errcode = 'P0002';
    end if;
    v_is_edit := true;
  else
    insert into public.expenses (
      outlet_id, category, amount, gst_amount, payment_mode,
      vendor_name, receipt_ref, notes, recorded_by, expense_date
    ) values (
      v_outlet_id, p_category, v_amount, v_gst, p_payment_mode,
      v_vendor, v_receipt, v_notes, v_uid, v_date
    ) returning id into v_id;
  end if;

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    case when v_is_edit then 'expense_updated' else 'expense_recorded' end,
    'expense', v_outlet_id, v_uid, v_uid,
    coalesce(nullif(v_notes, ''), p_category || ' expense'),
    jsonb_build_object(
      'expense_id', v_id, 'category', p_category, 'amount', v_amount,
      'gst_amount', v_gst, 'payment_mode', p_payment_mode,
      'vendor_name', v_vendor, 'expense_date', v_date
    )
  );

  return v_id;
end;
$$;

revoke all on function public.save_expense(uuid, uuid, text, numeric, numeric, text, text, text, text, date) from public, anon;
grant execute on function public.save_expense(uuid, uuid, text, numeric, numeric, text, text, text, text, date) to authenticated;

create or replace function public.archive_expense(p_expense_id uuid, p_reason text default 'Removed by Admin/Manager')
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_exp public.expenses;
  v_reason text := btrim(coalesce(nullif(left(p_reason, 200), ''), 'Removed by Admin/Manager'));
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into v_exp from public.expenses where id = p_expense_id and is_deleted = false for update;
  if not found then raise exception 'expense_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_exp.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;

  update public.expenses set is_deleted = true, updated_at = now() where id = p_expense_id;

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    'expense_archived', 'expense', v_exp.outlet_id, v_uid, v_uid, v_reason,
    jsonb_build_object('expense_id', v_exp.id, 'category', v_exp.category, 'amount', v_exp.amount, 'gst_amount', v_exp.gst_amount)
  );
end;
$$;

revoke all on function public.archive_expense(uuid, text) from public, anon;
grant execute on function public.archive_expense(uuid, text) to authenticated;

-- ============================================================================
-- 4. Update create_bill() & create_split_bill() to snapshot exact per-line GST
--    (Preserves Steps 1–4: unified orders, RBAC PIN override, multi-outlet,
--     variant-aware idempotent auto stock deduction & low-stock alerts!)
-- ============================================================================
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
  v_line_rate numeric(5, 2);
  v_line_total numeric(14, 2);
  v_line_taxable numeric(14, 2);
  v_line_cgst numeric(14, 2);
  v_is_priv boolean := public.is_admin_or_manager();
  v_approved_by uuid := null;
  v_override_used boolean := false;
  v_reason text := btrim(coalesce(left(p_discount_reason, 240), ''));
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if p_order_id is null then raise exception 'order_not_found' using errcode = 'P0002'; end if;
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
  if not found then raise exception 'order_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_order.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_order.status <> 'open' then raise exception 'already_billed' using errcode = '23505'; end if;
  if exists (select 1 from public.bills where order_id = p_order_id) then
    raise exception 'already_billed' using errcode = '23505';
  end if;

  select count(*) into v_item_count from public.order_items where order_id = p_order_id;
  if v_item_count = 0 then raise exception 'empty_order' using errcode = '22023'; end if;

  select round(coalesce(sum(round(unit_price * quantity, 2)), 0), 2)
  into v_subtotal from public.order_items where order_id = p_order_id;

  if p_discount_type = 'percent' then
    if p_discount_value > 100 then raise exception 'invalid_discount' using errcode = '22023'; end if;
    v_discount := round(v_subtotal * p_discount_value / 100, 2);
  else
    if p_discount_value > v_subtotal then raise exception 'invalid_discount' using errcode = '22023'; end if;
    v_discount := round(p_discount_value, 2);
  end if;

  select coalesce(gst_rate, 5), coalesce(cashier_max_discount_pct, 0)
  into v_global_gst, v_max_cashier_pct from public.settings where id = 1;
  if not found then v_global_gst := 5; v_max_cashier_pct := 0; end if;

  v_discount_pct := case when v_subtotal > 0 then round(v_discount * 100 / v_subtotal, 2) else 0 end;

  if v_discount > 0 then
    if v_is_priv or v_discount_pct <= v_max_cashier_pct then
      v_approved_by := v_uid;
    else
      if p_override_pin is null or btrim(p_override_pin) = '' then
        raise exception 'discount_override_required' using errcode = '42501';
      end if;
      if v_reason = '' then raise exception 'reason_required' using errcode = '22023'; end if;
      v_approved_by := public._verify_manager_pin(p_override_pin);
      if v_approved_by is null then raise exception 'invalid_manager_pin' using errcode = '42501'; end if;
      v_override_used := true;
    end if;
  end if;

  v_taxable := round(v_subtotal - v_discount, 2);
  v_ratio := case when v_subtotal > 0 then v_taxable / v_subtotal else 0 end;

  for v_oi in select * from public.order_items where order_id = p_order_id loop
    select coalesce(gs.gst_rate, v_global_gst) into v_line_rate
    from public.menu_item_gst_stations gs where gs.menu_item_id = v_oi.menu_item_id;
    if not found then v_line_rate := v_global_gst; end if;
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
    gst_rate, taxable_amount, cgst_amount, sgst_amount, igst_amount, gst_amount, total,
    payment_mode, created_by
  ) values (
    v_bill_number, p_order_id, v_order.table_id, v_order.outlet_id, left(v_table_name, 120), v_order.order_type,
    v_order.customer_name, v_order.phone, v_order.address, 'paid', false,
    v_subtotal, p_discount_type, round(p_discount_value, 2), v_discount,
    v_reason, v_approved_by,
    v_effective_rate, v_taxable, v_cgst, v_sgst, 0, v_gst, v_total,
    p_payment_mode, v_uid
  ) returning id into v_bill_id;

  for v_oi in select * from public.order_items where order_id = p_order_id order by created_at, id loop
    perform public._deduct_recipe_stock_for_item(
      v_order.outlet_id, p_order_id, v_bill_id, v_oi.id,
      v_oi.menu_item_id, v_oi.variant_id, v_oi.variant_name, v_oi.quantity,
      'bill', 'bill:' || p_order_id::text, v_uid
    );

    select coalesce(gs.gst_rate, v_global_gst) into v_line_rate
    from public.menu_item_gst_stations gs where gs.menu_item_id = v_oi.menu_item_id;
    if not found then v_line_rate := v_global_gst; end if;

    v_line_total := round(v_oi.unit_price * v_oi.quantity, 2);
    v_line_taxable := round(v_line_total * v_ratio, 2);
    v_line_cgst := round(v_line_taxable * v_line_rate / 200, 2);

    insert into public.bill_items (
      bill_id, menu_item_id, variant_id, variant_name,
      item_name, unit_price, quantity, line_total,
      gst_rate, taxable_amount, cgst_amount, sgst_amount, igst_amount, gst_amount
    ) values (
      v_bill_id, v_oi.menu_item_id, v_oi.variant_id, v_oi.variant_name,
      v_oi.item_name, v_oi.unit_price, v_oi.quantity, v_line_total,
      v_line_rate, v_line_taxable, v_line_cgst, v_line_cgst, 0, v_line_cgst * 2
    );
  end loop;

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
  v_uid uuid := (select auth.uid());
  v_order public.orders;
  v_table_name text;
  v_entry jsonb;
  v_order_item_id uuid;
  v_split_qty integer;
  v_oi public.order_items;
  v_global_gst numeric(5, 2);
  v_line_rate numeric(5, 2);
  v_line_total numeric(14, 2);
  v_line_cgst numeric(14, 2);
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
  v_deduct_lines jsonb := '[]'::jsonb;
  v_d jsonb;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if p_payment_mode is null or p_payment_mode not in ('cash', 'upi', 'card') then
    raise exception 'invalid_payment' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty_split' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.status <> 'open' then raise exception 'order_not_open' using errcode = '22023'; end if;
  if not public.can_access_outlet(v_order.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;

  select gst_rate into v_global_gst from public.settings where id = 1;
  if not found then v_global_gst := 5; end if;

  insert into public.orders (table_id, outlet_id, order_type, status, created_by)
  values (v_order.table_id, v_order.outlet_id, 'dine_in', 'paid', v_uid)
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

    select coalesce(gs.gst_rate, v_global_gst) into v_line_rate
    from public.menu_item_gst_stations gs where gs.menu_item_id = v_oi.menu_item_id;
    if not found then v_line_rate := v_global_gst; end if;

    v_line_total := round(v_oi.unit_price * v_split_qty, 2);
    v_line_cgst := round(v_line_total * v_line_rate / 200, 2);
    v_subtotal := v_subtotal + v_line_total;
    v_cgst := v_cgst + v_line_cgst;
    v_sgst := v_sgst + v_line_cgst;

    v_selected_items := v_selected_items || jsonb_build_object(
      'menu_item_id', v_oi.menu_item_id, 'variant_id', v_oi.variant_id,
      'variant_name', v_oi.variant_name, 'item_name', v_oi.item_name,
      'unit_price', v_oi.unit_price, 'quantity', v_split_qty, 'line_total', v_line_total,
      'gst_rate', v_line_rate, 'cgst', v_line_cgst, 'sgst', v_line_cgst, 'gst', v_line_cgst * 2
    );

    v_deduct_lines := v_deduct_lines || jsonb_build_object(
      'order_item_id', v_oi.id, 'menu_item_id', v_oi.menu_item_id,
      'variant_id', v_oi.variant_id, 'variant_name', v_oi.variant_name, 'qty', v_split_qty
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
    gst_rate, taxable_amount, cgst_amount, sgst_amount, igst_amount, gst_amount, total,
    payment_mode, created_by
  ) values (
    v_bill_number, v_split_order_id, v_order.table_id, v_order.outlet_id, coalesce(v_table_name, 'Table') || ' (Split)', 'dine_in',
    v_subtotal, 'amount', 0, 0,
    v_effective_rate, v_subtotal, v_cgst, v_sgst, 0, v_gst, v_total,
    p_payment_mode, v_uid
  ) returning id into v_bill_id;

  for v_d in select * from jsonb_array_elements(v_deduct_lines) loop
    perform public._deduct_recipe_stock_for_item(
      v_order.outlet_id, v_split_order_id, v_bill_id, null,
      nullif(v_d ->> 'menu_item_id', '')::uuid,
      nullif(v_d ->> 'variant_id', '')::uuid,
      coalesce(v_d ->> 'variant_name', ''),
      (v_d ->> 'qty')::integer,
      'split_bill',
      'split:' || v_bill_id::text || ':' || coalesce(v_d ->> 'order_item_id', 'item'),
      v_uid
    );
  end loop;

  insert into public.bill_items (
    bill_id, menu_item_id, variant_id, variant_name, item_name, unit_price, quantity, line_total,
    gst_rate, taxable_amount, cgst_amount, sgst_amount, igst_amount, gst_amount
  )
  select
    v_bill_id,
    nullif(x ->> 'menu_item_id', '')::uuid,
    nullif(x ->> 'variant_id', '')::uuid,
    coalesce(x ->> 'variant_name', ''),
    x ->> 'item_name',
    (x ->> 'unit_price')::numeric,
    (x ->> 'quantity')::integer,
    (x ->> 'line_total')::numeric,
    (x ->> 'gst_rate')::numeric,
    (x ->> 'line_total')::numeric,
    (x ->> 'cgst')::numeric,
    (x ->> 'sgst')::numeric,
    0,
    (x ->> 'gst')::numeric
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
-- 5. Automated GST Reconciliation & Daybook RPC (Admin / Manager + Outlet-Scoped)
-- ============================================================================
create or replace function public.get_gst_reconciliation(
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
  v_uid uuid := (select auth.uid());
  v_outlet_id uuid;
  v_from timestamptz;
  v_to timestamptz;
  v_result jsonb;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_from > p_to then
    raise exception 'invalid_date_range' using errcode = '22023';
  end if;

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

  v_from := (p_from::timestamp at time zone 'Asia/Kolkata');
  v_to := ((p_to + 1)::timestamp at time zone 'Asia/Kolkata');

  with valid_bills as (
    select
      b.id,
      b.bill_number,
      coalesce(b.order_type, o.order_type, 'dine_in') as order_type,
      b.table_name,
      b.payment_mode,
      b.gst_rate,
      b.taxable_amount,
      b.cgst_amount,
      b.sgst_amount,
      coalesce(b.igst_amount, 0) as igst_amount,
      b.gst_amount,
      b.total,
      (b.created_at at time zone 'Asia/Kolkata')::date as entry_date,
      b.created_at
    from public.bills b
    join public.orders o on o.id = b.order_id
    where o.status = 'paid'
      and o.is_deleted = false
      and b.is_deleted = false
      and b.status <> 'voided'
      and b.created_at >= v_from
      and b.created_at < v_to
      and (v_outlet_id is null or b.outlet_id = v_outlet_id)
    union all
    select
      qb.id,
      qb.bill_number,
      qb.order_type,
      initcap(qb.order_type) || ' · ' || qb.customer_name as table_name,
      qb.payment_mode,
      qb.gst_rate,
      qb.taxable_amount,
      qb.cgst_amount,
      qb.sgst_amount,
      0::numeric(14, 2) as igst_amount,
      round(qb.cgst_amount + qb.sgst_amount, 2) as gst_amount,
      qb.total,
      (qb.created_at at time zone 'Asia/Kolkata')::date as entry_date,
      qb.created_at
    from public.quick_bills qb
    where qb.created_at >= v_from
      and qb.created_at < v_to
      and (v_outlet_id is null or qb.outlet_id = v_outlet_id)
  ),
  slab_lines as (
    select
      round(coalesce(bi.gst_rate, b.gst_rate), 2) as gst_rate,
      coalesce(bi.taxable_amount, 0) as taxable_amount,
      coalesce(bi.cgst_amount, 0) as cgst_amount,
      coalesce(bi.sgst_amount, 0) as sgst_amount,
      coalesce(bi.igst_amount, 0) as igst_amount,
      coalesce(bi.gst_amount, 0) as gst_amount
    from public.bill_items bi
    join public.bills b on b.id = bi.bill_id
    join public.orders o on o.id = b.order_id
    where o.status = 'paid'
      and o.is_deleted = false
      and b.is_deleted = false
      and b.status <> 'voided'
      and b.created_at >= v_from
      and b.created_at < v_to
      and (v_outlet_id is null or b.outlet_id = v_outlet_id)
    union all
    select
      round(qbi.gst_rate, 2) as gst_rate,
      round(qbi.line_total, 2) as taxable_amount,
      qbi.cgst_amount,
      qbi.sgst_amount,
      0::numeric(14, 2) as igst_amount,
      round(qbi.cgst_amount + qbi.sgst_amount, 2) as gst_amount
    from public.quick_bill_items qbi
    join public.quick_bills qb on qb.id = qbi.quick_bill_id
    where qb.created_at >= v_from
      and qb.created_at < v_to
      and (v_outlet_id is null or qb.outlet_id = v_outlet_id)
  ),
  valid_expenses as (
    select
      id, category, amount, gst_amount, payment_mode,
      vendor_name, receipt_ref, notes, expense_date, created_at
    from public.expenses
    where is_deleted = false
      and expense_date >= p_from
      and expense_date <= p_to
      and (v_outlet_id is null or outlet_id = v_outlet_id)
  ),
  valid_purchases as (
    select
      coalesce(total_cost, 0) as total_cost,
      coalesce(gst_amount, 0) as gst_amount
    from public.purchase_orders
    where created_at >= v_from
      and created_at < v_to
      and (v_outlet_id is null or outlet_id = v_outlet_id)
  ),
  all_slabs as (
    select distinct slab_rate from (
      values (0::numeric), (5::numeric), (12::numeric), (18::numeric)
    ) as defaults(slab_rate)
    union
    select distinct gst_rate from slab_lines
  ),
  daily_sales as (
    select entry_date as d, round(coalesce(sum(total), 0), 2) as sales, round(coalesce(sum(gst_amount), 0), 2) as out_gst
    from valid_bills group by 1
  ),
  daily_exp as (
    select expense_date as d, round(coalesce(sum(amount), 0), 2) as exp, round(coalesce(sum(gst_amount), 0), 2) as in_gst
    from valid_expenses group by 1
  ),
  all_days as (
    select d from daily_sales union select d from daily_exp
  )
  select jsonb_build_object(
    'summary', jsonb_build_object(
      'total_bills', (select count(*)::integer from valid_bills),
      'total_sales', (select round(coalesce(sum(total), 0), 2) from valid_bills),
      'taxable_sales', (select round(coalesce(sum(taxable_amount), 0), 2) from valid_bills),
      'output_cgst', (select round(coalesce(sum(cgst_amount), 0), 2) from valid_bills),
      'output_sgst', (select round(coalesce(sum(sgst_amount), 0), 2) from valid_bills),
      'output_igst', (select round(coalesce(sum(igst_amount), 0), 2) from valid_bills),
      'output_gst', (select round(coalesce(sum(gst_amount), 0), 2) from valid_bills),
      'total_expenses', (select round(coalesce(sum(amount), 0), 2) from valid_expenses),
      'input_gst_expenses', (select round(coalesce(sum(gst_amount), 0), 2) from valid_expenses),
      'input_gst_purchases', (select round(coalesce(sum(gst_amount), 0), 2) from valid_purchases),
      'total_purchases_cost', (select round(coalesce(sum(total_cost), 0), 2) from valid_purchases),
      'input_gst_total', (
        (select round(coalesce(sum(gst_amount), 0), 2) from valid_expenses)
        + (select round(coalesce(sum(gst_amount), 0), 2) from valid_purchases)
      ),
      'net_gst_payable', (
        (select round(coalesce(sum(gst_amount), 0), 2) from valid_bills)
        - (select round(coalesce(sum(gst_amount), 0), 2) from valid_expenses)
        - (select round(coalesce(sum(gst_amount), 0), 2) from valid_purchases)
      ),
      'net_cash_profit', (
        (select round(coalesce(sum(total), 0), 2) from valid_bills)
        - (select round(coalesce(sum(amount), 0), 2) from valid_expenses)
      )
    ),
    'tax_slabs', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'gst_rate', s.slab_rate,
          'line_count', count(sl.gst_rate)::integer,
          'taxable', round(coalesce(sum(sl.taxable_amount), 0), 2),
          'cgst', round(coalesce(sum(sl.cgst_amount), 0), 2),
          'sgst', round(coalesce(sum(sl.sgst_amount), 0), 2),
          'igst', round(coalesce(sum(sl.igst_amount), 0), 2),
          'total_gst', round(coalesce(sum(sl.gst_amount), 0), 2),
          'gross_amount', round(coalesce(sum(sl.taxable_amount + sl.gst_amount), 0), 2)
        ) order by s.slab_rate asc
      )
      from all_slabs s
      left join slab_lines sl on sl.gst_rate = s.slab_rate
      group by s.slab_rate
    ), '[]'::jsonb),
    'order_types', coalesce((
      select jsonb_agg(
        jsonb_build_object('order_type', t.order_type, 'bill_count', t.cnt, 'taxable', t.taxable, 'gst', t.gst, 'total', t.tot)
        order by t.sort_order
      )
      from (
        select types.order_type, count(vb.id)::integer as cnt,
               round(coalesce(sum(vb.taxable_amount), 0), 2) as taxable,
               round(coalesce(sum(vb.gst_amount), 0), 2) as gst,
               round(coalesce(sum(vb.total), 0), 2) as tot,
               types.sort_order
        from (values ('dine_in', 1), ('takeaway', 2), ('delivery', 3)) as types(order_type, sort_order)
        left join valid_bills vb on vb.order_type = types.order_type
        group by types.order_type, types.sort_order
      ) t
    ), '[]'::jsonb),
    'payment_modes', coalesce((
      select jsonb_agg(
        jsonb_build_object('payment_mode', m.payment_mode, 'bill_count', m.cnt, 'total', m.tot)
        order by m.sort_order
      )
      from (
        select modes.payment_mode, count(vb.id)::integer as cnt,
               round(coalesce(sum(vb.total), 0), 2) as tot, modes.sort_order
        from (values ('cash', 1), ('upi', 2), ('card', 3)) as modes(payment_mode, sort_order)
        left join valid_bills vb on vb.payment_mode = modes.payment_mode
        group by modes.payment_mode, modes.sort_order
      ) m
    ), '[]'::jsonb),
    'expense_categories', coalesce((
      select jsonb_agg(
        jsonb_build_object('category', c.category, 'count', c.cnt, 'amount', c.amt, 'gst_amount', c.gst)
        order by c.amt desc, c.category
      )
      from (
        select category, count(*)::integer as cnt,
               round(coalesce(sum(amount), 0), 2) as amt,
               round(coalesce(sum(gst_amount), 0), 2) as gst
        from valid_expenses group by category
      ) c
    ), '[]'::jsonb),
    'daily_ledger', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'date', to_char(ad.d, 'YYYY-MM-DD'),
          'sales', coalesce(ds.sales, 0),
          'output_gst', coalesce(ds.out_gst, 0),
          'expenses', coalesce(de.exp, 0),
          'input_gst', coalesce(de.in_gst, 0),
          'net_cash', round(coalesce(ds.sales, 0) - coalesce(de.exp, 0), 2)
        ) order by ad.d desc
      )
      from all_days ad
      left join daily_sales ds on ds.d = ad.d
      left join daily_exp de on de.d = ad.d
    ), '[]'::jsonb),
    'gst_bills', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'bill_number', bill_number, 'date', to_char(entry_date, 'YYYY-MM-DD'),
          'order_type', order_type, 'table_name', table_name, 'payment_mode', payment_mode,
          'gst_rate', gst_rate, 'taxable_amount', taxable_amount,
          'cgst_amount', cgst_amount, 'sgst_amount', sgst_amount,
          'igst_amount', igst_amount, 'gst_amount', gst_amount, 'total', total
        ) order by created_at desc
      ) from valid_bills
    ), '[]'::jsonb),
    'ledger_rows', coalesce((
      select jsonb_agg(row_json order by sort_date desc, sort_kind asc)
      from (
        select
          entry_date as sort_date, 1 as sort_kind,
          jsonb_build_object(
            'date', to_char(entry_date, 'YYYY-MM-DD'),
            'type', 'SALE',
            'ref', bill_number,
            'category', order_type,
            'party', table_name,
            'payment_mode', payment_mode,
            'taxable', taxable_amount,
            'gst', gst_amount,
            'amount', total
          ) as row_json
        from valid_bills
        union all
        select
          expense_date as sort_date, 2 as sort_kind,
          jsonb_build_object(
            'date', to_char(expense_date, 'YYYY-MM-DD'),
            'type', 'EXPENSE',
            'ref', coalesce(nullif(receipt_ref, ''), 'EXP'),
            'category', category,
            'party', coalesce(nullif(vendor_name, ''), notes),
            'payment_mode', payment_mode,
            'taxable', round(amount - gst_amount, 2),
            'gst', gst_amount,
            'amount', -amount
          ) as row_json
        from valid_expenses
      ) l
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_gst_reconciliation(date, date, uuid) from public, anon;
grant execute on function public.get_gst_reconciliation(date, date, uuid) to authenticated;
