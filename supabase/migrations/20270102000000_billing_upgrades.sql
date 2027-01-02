-- ============================================================================
-- BABA KA DHABA: Petpooja-Parity Upgrade #1 — Billing Charges, Round-Off,
-- Auto Customer Link + Loyalty Points Earn/Redeem, Complimentary (NC) Bills,
-- and Outlet UPI ID for Invoice QR.
-- Run AFTER 20261231060000_qa_bug_fixes.sql.
-- 100% idempotent & safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- 1. Extend bills table with extra charges, round-off, loyalty & NC flags
alter table public.bills
  add column if not exists packaging_charge numeric(14, 2) not null default 0,
  add column if not exists delivery_charge numeric(14, 2) not null default 0,
  add column if not exists service_charge numeric(14, 2) not null default 0,
  add column if not exists round_off numeric(6, 2) not null default 0,
  add column if not exists loyalty_redeemed integer not null default 0,
  add column if not exists loyalty_earned integer not null default 0,
  add column if not exists is_complimentary boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'bills_extra_charges_nonneg_check' and conrelid = 'public.bills'::regclass
  ) then
    alter table public.bills
      add constraint bills_extra_charges_nonneg_check
      check (
        packaging_charge >= 0
        and delivery_charge >= 0
        and service_charge >= 0
        and loyalty_redeemed >= 0
        and loyalty_earned >= 0
      );
  end if;
end
$$;

-- 2. Add upi_id column to settings (safe to read/update; PIN columns stay private)
alter table public.settings
  add column if not exists upi_id text not null default '';

revoke all on table public.settings from anon, authenticated;
grant select (id, gst_rate, cashier_max_discount_pct, upi_id, updated_at) on table public.settings to authenticated;
grant update (gst_rate, upi_id, updated_at) on table public.settings to authenticated;

-- 3. Upgrade create_bill() with charges, round-off, auto CRM loyalty & NC bills
drop function if exists public.create_bill(uuid, text, numeric, text, text, text);

create or replace function public.create_bill(
  p_order_id uuid,
  p_discount_type text,
  p_discount_value numeric,
  p_payment_mode text,
  p_override_pin text default null,
  p_discount_reason text default '',
  p_packaging_charge numeric default 0,
  p_delivery_charge numeric default 0,
  p_service_charge numeric default 0,
  p_auto_round_off boolean default true,
  p_customer_phone text default '',
  p_customer_name text default '',
  p_redeem_points integer default 0,
  p_is_complimentary boolean default false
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
  v_pkg numeric(14, 2) := least(100000, greatest(0, round(coalesce(p_packaging_charge, 0), 2)));
  v_del numeric(14, 2) := least(100000, greatest(0, round(coalesce(p_delivery_charge, 0), 2)));
  v_svc numeric(14, 2) := least(100000, greatest(0, round(coalesce(p_service_charge, 0), 2)));
  v_raw_total numeric(14, 2);
  v_round_off numeric(6, 2) := 0;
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
  v_phone text := regexp_replace(btrim(coalesce(p_customer_phone, '')), '[^0-9+]', '', 'g');
  v_cname text := btrim(coalesce(left(p_customer_name, 80), ''));
  v_customer_id uuid := null;
  v_cust_points integer := 0;
  v_redeem integer := greatest(0, coalesce(p_redeem_points, 0));
  v_earned integer := 0;
  v_payable numeric(14, 2) := 0;
  v_is_nc boolean := coalesce(p_is_complimentary, false);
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
  if v_is_nc and not v_is_priv then
    raise exception 'forbidden' using errcode = '42501';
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
  v_raw_total := round(v_taxable + v_gst + v_pkg + v_del + v_svc, 2);

  if v_is_nc then
    v_total := 0;
    v_round_off := 0;
    v_redeem := 0;
  elsif coalesce(p_auto_round_off, true) then
    v_total := round(v_raw_total, 0);
    v_round_off := round(v_total - v_raw_total, 2);
  else
    v_total := v_raw_total;
    v_round_off := 0;
  end if;

  v_effective_rate := case when v_taxable > 0 then round(v_gst * 100 / v_taxable, 2) else v_global_gst end;

  -- Fallback to order customer fields if cashier didn't retype them
  if v_phone = '' then
    v_phone := regexp_replace(btrim(coalesce(v_order.phone, '')), '[^0-9+]', '', 'g');
  end if;
  if v_cname = '' then
    v_cname := btrim(coalesce(v_order.customer_name, ''));
  end if;

  -- Auto-link CRM customer & handle loyalty points atomically (1 pt = ₹1 redeem, 1 pt / ₹100 paid earn)
  if char_length(v_phone) >= 7 and char_length(v_phone) <= 20 then
    select id, loyalty_points into v_customer_id, v_cust_points
    from public.customers
    where phone = v_phone
    for update;

    if not found then
      insert into public.customers (name, phone)
      values (coalesce(nullif(v_cname, ''), 'Guest'), v_phone)
      returning id, loyalty_points into v_customer_id, v_cust_points;
    elsif v_cname <> '' then
      update public.customers set name = v_cname where id = v_customer_id and name = 'Guest';
    end if;

    if v_is_nc then
      v_redeem := 0;
      v_earned := 0;
      v_payable := 0;
    else
      v_redeem := least(v_redeem, coalesce(v_cust_points, 0), floor(v_total)::integer);
      v_payable := greatest(0, v_total - v_redeem);
      v_earned := floor(v_payable / 100)::integer;
    end if;

    update public.customers
    set
      visits = visits + 1,
      total_spent = total_spent + v_payable,
      loyalty_points = greatest(0, loyalty_points - v_redeem + v_earned)
    where id = v_customer_id;

    v_total := v_payable;
  else
    v_redeem := 0;
    v_earned := 0;
  end if;

  if v_order.order_type = 'dine_in' then
    select name into v_table_name from public.tables where id = v_order.table_id;
    v_table_name := coalesce(v_table_name, 'Table');
  else
    v_table_name := initcap(v_order.order_type) || ' · '
      || coalesce(nullif(v_cname, ''), nullif(v_order.order_number, ''), 'Guest');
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
    gst_rate, taxable_amount, cgst_amount, sgst_amount, igst_amount, gst_amount,
    packaging_charge, delivery_charge, service_charge, round_off,
    loyalty_redeemed, loyalty_earned, is_complimentary,
    total, payment_mode, created_by
  ) values (
    v_bill_number, p_order_id, v_order.table_id, v_order.outlet_id, left(v_table_name, 120), v_order.order_type,
    v_cname, v_phone, v_order.address, 'paid', false,
    v_subtotal, p_discount_type, round(p_discount_value, 2), v_discount,
    v_reason, coalesce(v_approved_by, case when v_is_nc then v_uid else null end),
    v_effective_rate, v_taxable, v_cgst, v_sgst, 0, v_gst,
    v_pkg, v_del, v_svc, v_round_off,
    v_redeem, v_earned, v_is_nc,
    v_total, p_payment_mode, v_uid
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
      customer_name = case when v_cname <> '' then v_cname else customer_name end,
      phone = case when v_phone <> '' then v_phone else phone end,
      fulfillment_status = case when order_type in ('takeaway', 'delivery') then 'completed' else fulfillment_status end,
      updated_at = now()
  where id = p_order_id;

  if v_discount > 0 or v_is_nc then
    insert into public.audit_logs (
      action, entity_type, order_id, bill_id, outlet_id, performed_by, approved_by, reason, metadata
    ) values (
      case when v_override_used or v_is_nc then 'discount_overridden' else 'discount_applied' end,
      'bill', p_order_id, v_bill_id, v_order.outlet_id, v_uid, coalesce(v_approved_by, v_uid),
      coalesce(
        nullif(v_reason, ''),
        case when v_is_nc then 'Complimentary (NC) bill' when v_is_priv then 'Applied by Admin/Manager' else 'Within cashier limit' end
      ),
      jsonb_build_object(
        'bill_number', v_bill_number, 'order_type', v_order.order_type,
        'original_amount', v_subtotal, 'discount_type', p_discount_type,
        'discount_value', round(p_discount_value, 2), 'discount_amount', v_discount,
        'effective_pct', v_discount_pct, 'threshold_pct', v_max_cashier_pct,
        'is_complimentary', v_is_nc,
        'packaging_charge', v_pkg, 'delivery_charge', v_del, 'service_charge', v_svc,
        'loyalty_redeemed', v_redeem, 'loyalty_earned', v_earned,
        'final_total', v_total,
        'approval_method', case when v_override_used then 'pin_override' when v_is_priv then 'direct' else 'within_limit' end
      )
    );
  end if;

  return v_bill_id;
end;
$$;

revoke all on function public.create_bill(uuid, text, numeric, text, text, text, numeric, numeric, numeric, boolean, text, text, integer, boolean) from public, anon;
grant execute on function public.create_bill(uuid, text, numeric, text, text, text, numeric, numeric, numeric, boolean, text, text, integer, boolean) to authenticated;
