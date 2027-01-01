-- ============================================================================
-- BABA KA DHABA: Step 7 — QA Audit Bug Fixes & Security Hardening
-- Run AFTER Steps 1–6 migrations (20261231000000 .. 20261231050000).
-- 100% idempotent & safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- ============================================================================
-- 1. Fix QR Self-Ordering (submit_qr_order mismatch + outlet-aware menu)
-- ============================================================================
drop function if exists public.submit_qr_order(uuid, text, text, text, jsonb);

create or replace function public.get_public_qr_menu(p_table_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_table_name text;
  v_outlet_id uuid;
  v_items jsonb;
begin
  select name, outlet_id
  into v_table_name, v_outlet_id
  from public.tables
  where id = p_table_id;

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
      'prep_minutes', mm.prep_minutes,
      'variants', coalesce((
        select jsonb_agg(
          jsonb_build_object('id', mv.id, 'name', mv.name, 'price', mv.price)
          order by mv.price, mv.name
        )
        from public.menu_variants mv
        where mv.menu_item_id = mi.id
      ), '[]'::jsonb)
    )
    order by mc.name, mi.name
  ), '[]'::jsonb)
  into v_items
  from public.menu_items mi
  join public.menu_categories mc on mc.id = mi.category_id
  left join public.menu_item_meta mm on mm.menu_item_id = mi.id
  where coalesce(
    (select omi.available from public.outlet_menu_items omi
      where omi.outlet_id = v_outlet_id and omi.menu_item_id = mi.id),
    mi.available,
    false
  ) = true;

  return jsonb_build_object(
    'table_id', p_table_id,
    'table_name', v_table_name,
    'outlet_id', v_outlet_id,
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
  v_outlet_id uuid;
  v_item jsonb;
  v_menu_item_id uuid;
  v_variant_id uuid;
  v_qty integer;
  v_mi record;
  v_mv record;
  v_item_name text;
  v_unit_price numeric(10, 2);
  v_is_avail boolean;
  v_clean jsonb := '[]'::jsonb;
  v_total numeric(14, 2) := 0;
  v_req_id uuid;
begin
  select name, outlet_id
  into v_table_name, v_outlet_id
  from public.tables
  where id = p_table_id;

  if not found then
    raise exception 'table_not_found' using errcode = 'P0002';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty_order' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    begin
      v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
      v_variant_id := nullif(btrim(coalesce(v_item ->> 'variant_id', '')), '')::uuid;
      v_qty := (v_item ->> 'quantity')::integer;
    exception when others then
      raise exception 'invalid_items' using errcode = '22023';
    end;

    if v_menu_item_id is null or v_qty is null or v_qty < 1 or v_qty > 50 then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    select id, name, price, available into v_mi
    from public.menu_items
    where id = v_menu_item_id;
    if not found then
      raise exception 'item_unavailable' using errcode = '22023';
    end if;

    select coalesce(
      (select omi.available from public.outlet_menu_items omi
        where omi.outlet_id = v_outlet_id and omi.menu_item_id = v_menu_item_id),
      v_mi.available,
      false
    ) into v_is_avail;

    if not v_is_avail then
      raise exception 'item_unavailable' using errcode = '22023';
    end if;

    if v_variant_id is not null then
      select id, name, price into v_mv
      from public.menu_variants
      where id = v_variant_id and menu_item_id = v_menu_item_id;
      if not found then
        raise exception 'invalid_variant' using errcode = '22023';
      end if;
      v_item_name := left(v_mi.name || ' (' || v_mv.name || ')', 100);
      v_unit_price := v_mv.price;
    else
      v_item_name := v_mi.name;
      v_unit_price := v_mi.price;
    end if;

    v_clean := v_clean || jsonb_build_object(
      'menu_item_id', v_mi.id,
      'variant_id', v_variant_id,
      'name', v_item_name,
      'price', v_unit_price,
      'quantity', v_qty
    );
    v_total := v_total + round(v_unit_price * v_qty, 2);
  end loop;

  insert into public.qr_order_requests (
    table_id, outlet_id, table_name, guest_name, items, total_estimate, notes, status
  ) values (
    p_table_id,
    v_outlet_id,
    v_table_name,
    btrim(coalesce(left(p_guest_name, 80), '')),
    v_clean,
    v_total,
    btrim(coalesce(left(p_notes, 300), '')),
    'pending'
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
-- 2. Extend inventory_logs & audit_logs constraints for restock & PIN alerts
-- ============================================================================
alter table public.inventory_logs drop constraint if exists inventory_logs_change_type_check;
alter table public.inventory_logs
  add constraint inventory_logs_change_type_check check (change_type in (
    'manual_adjust',
    'auto_deduct',
    'purchase',
    'wastage',
    'low_stock_alert',
    'void_restock'
  ));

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
    'expense_archived',
    'attendance_marked',
    'payroll_saved',
    'payroll_paid',
    'task_completed',
    'pin_failed'
  ));

-- ============================================================================
-- 3. Upgrade Purchase Orders & Wastage RPCs (outlet_id, gst_amount, logs)
-- ============================================================================
do $$
begin
  if to_regclass('public.purchase_orders') is not null then
    alter table public.purchase_orders
      add column if not exists outlet_id uuid references public.outlets (id) on delete set null,
      add column if not exists gst_amount numeric(14, 2) not null default 0;
  end if;
  if to_regclass('public.wastage_logs') is not null then
    alter table public.wastage_logs
      add column if not exists outlet_id uuid references public.outlets (id) on delete set null;
  end if;
end
$$;

drop policy if exists "po_admin_read" on public.purchase_orders;
create policy "po_admin_read" on public.purchase_orders for select to authenticated
  using (
    (select public.is_admin_or_manager())
    and (select public.can_access_outlet(outlet_id))
  );

drop policy if exists "wastage_admin_read" on public.wastage_logs;
create policy "wastage_admin_read" on public.wastage_logs for select to authenticated
  using (
    (select public.is_admin_or_manager())
    and (select public.can_access_outlet(outlet_id))
  );

drop function if exists public.record_purchase_order(uuid, uuid, numeric, numeric, text);

create or replace function public.record_purchase_order(
  p_vendor_id uuid,
  p_stock_item_id uuid,
  p_quantity numeric,
  p_total_cost numeric,
  p_invoice_ref text,
  p_gst_amount numeric default 0
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_stock public.stock_items;
  v_after numeric(14, 3);
  v_cost numeric(14, 2) := round(greatest(coalesce(p_total_cost, 0), 0), 2);
  v_gst numeric(14, 2) := round(greatest(coalesce(p_gst_amount, 0), 0), 2);
  v_ref text := btrim(coalesce(left(p_invoice_ref, 60), ''));
  v_id uuid;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;
  if v_gst > v_cost then
    v_gst := v_cost;
  end if;

  select * into v_stock from public.stock_items where id = p_stock_item_id for update;
  if not found then
    raise exception 'stock_item_not_found' using errcode = 'P0002';
  end if;
  if not public.can_access_outlet(v_stock.outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.stock_items
  set quantity = quantity + p_quantity, updated_at = now()
  where id = p_stock_item_id
  returning quantity into v_after;

  insert into public.purchase_orders (
    vendor_id, stock_item_id, outlet_id, quantity, total_cost, gst_amount, invoice_ref, created_by
  ) values (
    p_vendor_id, p_stock_item_id, v_stock.outlet_id, p_quantity, v_cost, v_gst, v_ref, v_uid
  )
  returning id into v_id;

  insert into public.inventory_logs (
    outlet_id, stock_item_id, stock_name, change_type,
    quantity_delta, quantity_after, unit, performed_by, reason
  ) values (
    v_stock.outlet_id, v_stock.id, v_stock.name, 'purchase',
    round(p_quantity, 3), v_after, v_stock.unit, v_uid,
    case when v_ref <> '' then 'PO ' || v_ref else 'Purchase Order stock-in' end
  );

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
  v_uid uuid := (select auth.uid());
  v_stock public.stock_items;
  v_after numeric(14, 3);
  v_reason text := btrim(coalesce(left(p_reason, 200), ''));
  v_id uuid;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;

  select * into v_stock from public.stock_items where id = p_stock_item_id for update;
  if not found then
    raise exception 'stock_item_not_found' using errcode = 'P0002';
  end if;
  if not public.can_access_outlet(v_stock.outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_stock.quantity < p_quantity then
    raise exception 'insufficient_stock' using errcode = '22023';
  end if;

  update public.stock_items
  set quantity = quantity - p_quantity, updated_at = now()
  where id = p_stock_item_id
  returning quantity into v_after;

  insert into public.wastage_logs (stock_item_id, outlet_id, quantity, reason, created_by)
  values (p_stock_item_id, v_stock.outlet_id, p_quantity, v_reason, v_uid)
  returning id into v_id;

  insert into public.inventory_logs (
    outlet_id, stock_item_id, stock_name, change_type,
    quantity_delta, quantity_after, unit, performed_by, reason
  ) values (
    v_stock.outlet_id, v_stock.id, v_stock.name, 'wastage',
    -round(p_quantity, 3), v_after, v_stock.unit, v_uid,
    case when v_reason <> '' then v_reason else 'Kitchen wastage' end
  );

  if v_after <= v_stock.low_stock_limit then
    insert into public.inventory_logs (
      outlet_id, stock_item_id, stock_name, change_type,
      quantity_delta, quantity_after, unit, performed_by, reason
    ) values (
      v_stock.outlet_id, v_stock.id, v_stock.name, 'low_stock_alert',
      0, v_after, v_stock.unit, v_uid,
      'Below reorder threshold (' || v_stock.low_stock_limit || ' ' || v_stock.unit || ') after wastage'
    );
    insert into public.audit_logs (
      action, entity_type, outlet_id, performed_by, reason, metadata
    ) values (
      'low_stock_alert', 'inventory', v_stock.outlet_id, v_uid,
      v_stock.name || ' dropped to ' || v_after || ' ' || v_stock.unit || ' (wastage)',
      jsonb_build_object('stock_item_id', v_stock.id, 'quantity', v_after, 'limit', v_stock.low_stock_limit)
    );
  end if;

  return v_id;
end;
$$;

revoke all on function public.record_purchase_order(uuid, uuid, numeric, numeric, text, numeric) from public, anon;
grant execute on function public.record_purchase_order(uuid, uuid, numeric, numeric, text, numeric) to authenticated;
revoke all on function public.record_wastage(uuid, numeric, text) from public, anon;
grant execute on function public.record_wastage(uuid, numeric, text) to authenticated;

-- ============================================================================
-- 4. Atomic CRM Loyalty Points RPC (prevents client tampering / races)
-- ============================================================================
create or replace function public.adjust_customer_loyalty(
  p_customer_id uuid,
  p_delta integer
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_points integer;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_customer_id is null or p_delta is null or p_delta < -100000 or p_delta > 100000 then
    raise exception 'invalid_delta' using errcode = '22023';
  end if;

  update public.customers
  set loyalty_points = greatest(0, loyalty_points + p_delta)
  where id = p_customer_id
  returning loyalty_points into v_points;

  if not found then
    raise exception 'customer_not_found' using errcode = 'P0002';
  end if;

  return v_points;
end;
$$;

revoke all on function public.adjust_customer_loyalty(uuid, integer) from public, anon;
grant execute on function public.adjust_customer_loyalty(uuid, integer) to authenticated;

-- ============================================================================
-- 5. Manager Override PIN Lockout & Failed Attempt Audit Logging
--    (columns are NOT granted for SELECT to clients)
-- ============================================================================
alter table public.settings
  add column if not exists pin_failed_attempts integer not null default 0,
  add column if not exists pin_locked_until timestamptz;

create or replace function public._verify_manager_pin(p_pin text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_hash text;
  v_locked_until timestamptz;
  v_approver_id uuid;
begin
  if p_pin is null or btrim(p_pin) = '' then
    return null;
  end if;

  select manager_pin_hash, pin_locked_until
  into v_hash, v_locked_until
  from public.settings
  where id = 1;

  if v_hash is null or v_hash = '' then
    return null;
  end if;

  if v_locked_until is not null and v_locked_until > now() then
    raise exception 'pin_locked' using errcode = '42501';
  end if;

  if crypt(btrim(p_pin), v_hash) <> v_hash then
    return null;
  end if;

  update public.settings
  set pin_failed_attempts = 0, pin_locked_until = null
  where id = 1 and (pin_failed_attempts <> 0 or pin_locked_until is not null);

  select id into v_approver_id
  from public.profiles
  where role in ('admin', 'manager')
  order by case when role = 'admin' then 0 else 1 end, created_at asc
  limit 1;

  return coalesce(v_approver_id, auth.uid());
end;
$$;

revoke all on function public._verify_manager_pin(text) from public, anon, authenticated;

-- Called by Server Actions when an override RPC returns invalid_manager_pin,
-- so the counter & audit alert commit cleanly in their own transaction.
create or replace function public.record_failed_pin_attempt(
  p_context text default 'override'
)
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_attempts integer;
  v_locked_until timestamptz := null;
  v_outlet_id uuid;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;

  select outlet_id into v_outlet_id from public.profiles where id = v_uid;

  update public.settings
  set
    pin_failed_attempts = case
      when pin_locked_until is not null and pin_locked_until <= now() then 1
      else pin_failed_attempts + 1
    end,
    pin_locked_until = case
      when (case when pin_locked_until is not null and pin_locked_until <= now() then 1 else pin_failed_attempts + 1 end) >= 5
        then now() + interval '5 minutes'
      else null
    end
  where id = 1
  returning pin_failed_attempts, pin_locked_until into v_attempts, v_locked_until;

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, reason, metadata
  ) values (
    'pin_failed', 'settings', v_outlet_id, v_uid,
    case when v_locked_until is not null
      then 'Manager PIN locked for 5 min after ' || v_attempts || ' failed attempts'
      else 'Invalid Manager Override PIN attempt (' || coalesce(v_attempts, 1) || '/5)'
    end,
    jsonb_build_object(
      'context', left(coalesce(p_context, 'override'), 40),
      'attempts', coalesce(v_attempts, 1),
      'locked_until', v_locked_until
    )
  );

  return v_locked_until;
end;
$$;

revoke all on function public.record_failed_pin_attempt(text) from public, anon;
grant execute on function public.record_failed_pin_attempt(text) to authenticated;

-- ============================================================================
-- 6. Void Bill: Idempotent Auto-Restock from stock_deductions
-- ============================================================================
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
  v_ded record;
  v_stock public.stock_items;
  v_after numeric(14, 3);
  v_restocked_count integer := 0;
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

    -- Restore any deducted recipe stock for this bill idempotently
    for v_ded in
      select id, stock_item_id, deducted_quantity
      from public.stock_deductions
      where bill_id = p_bill_id
      for update
    loop
      select * into v_stock from public.stock_items where id = v_ded.stock_item_id for update;
      if found then
        update public.stock_items
        set quantity = quantity + v_ded.deducted_quantity, updated_at = now()
        where id = v_stock.id
        returning quantity into v_after;

        insert into public.inventory_logs (
          outlet_id, stock_item_id, stock_name, change_type,
          quantity_delta, quantity_after, unit, order_id, bill_id, performed_by, reason
        ) values (
          v_bill.outlet_id, v_stock.id, v_stock.name, 'void_restock',
          round(v_ded.deducted_quantity, 3), v_after, v_stock.unit,
          v_bill.order_id, p_bill_id, v_uid,
          'Restored on void of ' || v_bill.bill_number
        );
        v_restocked_count := v_restocked_count + 1;
      end if;
      delete from public.stock_deductions where id = v_ded.id;
    end loop;

    insert into public.audit_logs (
      action, entity_type, order_id, bill_id, outlet_id, performed_by, approved_by, reason, metadata
    ) values (
      'bill_voided', 'bill', v_bill.order_id, p_bill_id, v_bill.outlet_id, v_uid, v_approved_by, v_reason,
      jsonb_build_object(
        'bill_number', v_bill.bill_number,
        'order_type', v_bill.order_type,
        'total', v_bill.total,
        'restocked_items', v_restocked_count,
        'approval_method', case when v_override_used then 'pin_override' else 'direct' end
      )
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

-- ============================================================================
-- 7. Fix get_gst_reconciliation() nested aggregate bug in tax_slabs (42803)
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
  slab_summary as (
    select
      s.slab_rate,
      count(sl.gst_rate)::integer as line_count,
      round(coalesce(sum(sl.taxable_amount), 0), 2) as taxable,
      round(coalesce(sum(sl.cgst_amount), 0), 2) as cgst,
      round(coalesce(sum(sl.sgst_amount), 0), 2) as sgst,
      round(coalesce(sum(sl.igst_amount), 0), 2) as igst,
      round(coalesce(sum(sl.gst_amount), 0), 2) as total_gst,
      round(coalesce(sum(sl.taxable_amount + sl.gst_amount), 0), 2) as gross_amount
    from all_slabs s
    left join slab_lines sl on sl.gst_rate = s.slab_rate
    group by s.slab_rate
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
          'gst_rate', ts.slab_rate,
          'line_count', ts.line_count,
          'taxable', ts.taxable,
          'cgst', ts.cgst,
          'sgst', ts.sgst,
          'igst', ts.igst,
          'total_gst', ts.total_gst,
          'gross_amount', ts.gross_amount
        ) order by ts.slab_rate asc
      )
      from slab_summary ts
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
