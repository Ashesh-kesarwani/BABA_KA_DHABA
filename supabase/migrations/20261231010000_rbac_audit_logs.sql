-- BABA KA DHABA: Step 2 — Strict RBAC (Admin / Manager / Cashier),
-- Discount Thresholds & Override PIN, Soft-Delete Void/Cancel Approval Flow,
-- and Immutable Audit Logs.
-- Run AFTER 20261231000000_unify_orders.sql.
-- 100% additive & idempotent. Uses Supabase pgcrypto (in extensions schema).

create extension if not exists pgcrypto with schema extensions;

-- ============================================================================
-- 1. Roles: admin, manager, cashier + helper functions
-- ============================================================================
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('admin', 'manager', 'cashier'));

create or replace function public.is_admin_or_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('admin', 'manager')
  );
$$;

revoke all on function public.is_admin_or_manager() from public;
grant execute on function public.is_admin_or_manager() to authenticated;

-- ============================================================================
-- 2. Settings: cashier discount threshold & hashed Manager Override PIN
--    IMPORTANT: manager_pin_hash is NOT granted for SELECT to clients!
-- ============================================================================
alter table public.settings
  add column if not exists cashier_max_discount_pct numeric(5, 2) not null default 0,
  add column if not exists manager_pin_hash text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'settings_cashier_max_discount_pct_check'
      and conrelid = 'public.settings'::regclass
  ) then
    alter table public.settings
      add constraint settings_cashier_max_discount_pct_check
      check (cashier_max_discount_pct >= 0 and cashier_max_discount_pct <= 100);
  end if;
end
$$;

revoke all on table public.settings from anon, authenticated;
grant select (id, gst_rate, cashier_max_discount_pct, updated_at) on table public.settings to authenticated;
grant update (gst_rate, updated_at) on table public.settings to authenticated;

-- Safe boolean check so UI knows whether a Manager Override PIN is configured.
create or replace function public.has_manager_pin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.settings
    where id = 1 and manager_pin_hash is not null and manager_pin_hash <> ''
  );
$$;

revoke all on function public.has_manager_pin() from public, anon;
grant execute on function public.has_manager_pin() to authenticated;

-- Internal PIN verifier (returns approving admin/manager profile id, or NULL on mismatch).
create or replace function public._verify_manager_pin(p_pin text)
returns uuid
language plpgsql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_hash text;
  v_approver_id uuid;
begin
  if p_pin is null or btrim(p_pin) = '' then
    return null;
  end if;

  select manager_pin_hash into v_hash
  from public.settings
  where id = 1;

  if v_hash is null or v_hash = '' then
    return null;
  end if;

  if crypt(btrim(p_pin), v_hash) <> v_hash then
    return null;
  end if;

  select id into v_approver_id
  from public.profiles
  where role in ('admin', 'manager')
  order by case when role = 'admin' then 0 else 1 end, created_at asc
  limit 1;

  return coalesce(v_approver_id, auth.uid());
end;
$$;

revoke all on function public._verify_manager_pin(text) from public, anon, authenticated;

-- ============================================================================
-- 3. Immutable audit_logs table (writes ONLY via SECURITY DEFINER RPCs)
-- ============================================================================
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  action text not null check (action in (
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
    'role_changed'
  )),
  entity_type text not null check (entity_type in ('order', 'bill', 'kot', 'settings', 'staff')),
  order_id uuid references public.orders (id) on delete set null,
  bill_id uuid references public.bills (id) on delete set null,
  kot_id uuid references public.kots (id) on delete set null,
  performed_by uuid references public.profiles (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  reason text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_action_idx on public.audit_logs (action);
create index if not exists audit_logs_order_id_idx on public.audit_logs (order_id);
create index if not exists audit_logs_bill_id_idx on public.audit_logs (bill_id);

alter table public.audit_logs enable row level security;
revoke all on table public.audit_logs from anon, authenticated;
grant select on table public.audit_logs to authenticated;

drop policy if exists "audit_logs_admin_manager_read" on public.audit_logs;
create policy "audit_logs_admin_manager_read"
on public.audit_logs for select
to authenticated
using ((select public.is_admin_or_manager()));

-- Admin-only RPC to update cashier discount threshold & Manager Override PIN.
create or replace function public.set_rbac_settings(
  p_cashier_max_discount_pct numeric,
  p_manager_pin text default null
)
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_clean_pin text := nullif(btrim(coalesce(p_manager_pin, '')), '');
  v_pct numeric(5, 2) := round(coalesce(p_cashier_max_discount_pct, 0), 2);
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_pct < 0 or v_pct > 100 then
    raise exception 'invalid_threshold' using errcode = '22023';
  end if;
  if v_clean_pin is not null and v_clean_pin !~ '^[0-9]{4,8}$' then
    raise exception 'invalid_pin_format' using errcode = '22023';
  end if;

  update public.settings
  set cashier_max_discount_pct = v_pct,
      manager_pin_hash = case
        when v_clean_pin is not null then crypt(v_clean_pin, gen_salt('bf'))
        else manager_pin_hash
      end,
      updated_at = now()
  where id = 1;

  insert into public.audit_logs (
    action, entity_type, performed_by, approved_by, reason, metadata
  ) values (
    'rbac_settings_updated',
    'settings',
    (select auth.uid()),
    (select auth.uid()),
    case when v_clean_pin is not null then 'Updated discount threshold and rotated override PIN' else 'Updated discount threshold' end,
    jsonb_build_object(
      'cashier_max_discount_pct', v_pct,
      'pin_updated', v_clean_pin is not null
    )
  );
end;
$$;

revoke all on function public.set_rbac_settings(numeric, text) from public, anon;
grant execute on function public.set_rbac_settings(numeric, text) to authenticated;

-- Admin-only RPC to update staff role (manager <-> cashier) with audit log.
create or replace function public.update_staff_role(
  p_profile_id uuid,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old_role text;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_profile_id = (select auth.uid()) then
    raise exception 'cannot_change_self' using errcode = '42501';
  end if;
  if p_role not in ('manager', 'cashier') then
    raise exception 'invalid_role' using errcode = '22023';
  end if;

  select role into v_old_role from public.profiles where id = p_profile_id for update;
  if not found or v_old_role = 'admin' then
    raise exception 'invalid_target' using errcode = '22023';
  end if;

  update public.profiles set role = p_role where id = p_profile_id;

  insert into public.audit_logs (
    action, entity_type, performed_by, approved_by, reason, metadata
  ) values (
    'role_changed',
    'staff',
    (select auth.uid()),
    (select auth.uid()),
    'Role updated by Admin',
    jsonb_build_object('target_user_id', p_profile_id, 'old_role', v_old_role, 'new_role', p_role)
  );
end;
$$;

revoke all on function public.update_staff_role(uuid, text) from public, anon;
grant execute on function public.update_staff_role(uuid, text) to authenticated;

-- ============================================================================
-- 4. Soft-Delete / Void Columns + Hard-Delete Protection Triggers & RLS
-- ============================================================================
alter table public.orders
  add column if not exists is_deleted boolean not null default false,
  add column if not exists void_reason text not null default '',
  add column if not exists void_requested_by uuid references public.profiles (id) on delete set null,
  add column if not exists void_requested_at timestamptz,
  add column if not exists voided_by uuid references public.profiles (id) on delete set null,
  add column if not exists voided_at timestamptz,
  add column if not exists approved_by uuid references public.profiles (id) on delete set null;

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in ('open', 'paid', 'closed', 'void_requested', 'voided'));

alter table public.bills
  add column if not exists status text not null default 'paid',
  add column if not exists is_deleted boolean not null default false,
  add column if not exists discount_reason text not null default '',
  add column if not exists discount_approved_by uuid references public.profiles (id) on delete set null,
  add column if not exists void_reason text not null default '',
  add column if not exists void_requested_by uuid references public.profiles (id) on delete set null,
  add column if not exists void_requested_at timestamptz,
  add column if not exists voided_by uuid references public.profiles (id) on delete set null,
  add column if not exists voided_at timestamptz,
  add column if not exists approved_by uuid references public.profiles (id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'bills_status_check' and conrelid = 'public.bills'::regclass
  ) then
    alter table public.bills
      add constraint bills_status_check
      check (status in ('paid', 'void_requested', 'voided'));
  end if;
end
$$;

alter table public.kots
  add column if not exists is_deleted boolean not null default false,
  add column if not exists void_reason text not null default '',
  add column if not exists voided_by uuid references public.profiles (id) on delete set null,
  add column if not exists voided_at timestamptz;

alter table public.kots drop constraint if exists kots_status_check;
alter table public.kots
  add constraint kots_status_check check (status in ('pending', 'ready', 'voided'));

-- Strictly revoke direct client writes/deletes on all financial tables.
revoke insert, update, delete on table public.orders from anon, authenticated;
revoke insert, update, delete on table public.order_items from anon, authenticated;
revoke insert, update, delete on table public.bills from anon, authenticated;
revoke insert, update, delete on table public.bill_items from anon, authenticated;
revoke insert, update, delete on table public.kots from anon, authenticated;
revoke insert, update, delete on table public.kot_items from anon, authenticated;

-- Also lock down legacy quick_orders / quick_bills against hard DELETE.
do $$
begin
  if to_regclass('public.quick_orders') is not null then
    drop policy if exists "quick_orders_staff_all" on public.quick_orders;
    revoke insert, update, delete on table public.quick_orders from anon, authenticated;
    grant select on table public.quick_orders to authenticated;
    drop policy if exists "quick_orders_staff_read" on public.quick_orders;
    create policy "quick_orders_staff_read"
      on public.quick_orders for select to authenticated using (true);
  end if;

  if to_regclass('public.quick_bills') is not null then
    revoke insert, update, delete on table public.quick_bills from anon, authenticated;
    grant select on table public.quick_bills to authenticated;
  end if;
end
$$;

-- Guard triggers blocking hard deletes of finalized bills, KOTs, and non-open orders.
create or replace function public.prevent_financial_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'orders' then
    if old.status in ('paid', 'voided', 'void_requested') then
      raise exception 'hard_delete_forbidden: use void_order()' using errcode = '42501';
    end if;
    return old;
  end if;

  raise exception 'hard_delete_forbidden: use soft void flow' using errcode = '42501';
end;
$$;

revoke all on function public.prevent_financial_delete() from public;

drop trigger if exists prevent_bills_delete on public.bills;
create trigger prevent_bills_delete
before delete on public.bills
for each row execute function public.prevent_financial_delete();

drop trigger if exists prevent_kots_delete on public.kots;
create trigger prevent_kots_delete
before delete on public.kots
for each row execute function public.prevent_financial_delete();

drop trigger if exists prevent_finalized_orders_delete on public.orders;
create trigger prevent_finalized_orders_delete
before delete on public.orders
for each row execute function public.prevent_financial_delete();

-- ============================================================================
-- 5. Enforce Discount Threshold + Manager Override PIN + Audit inside create_bill()
-- ============================================================================
drop function if exists public.create_bill(uuid, text, numeric, text);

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
  v_recipe record;
  v_line_rate numeric(5, 2);
  v_line_taxable numeric(14, 2);
  v_line_cgst numeric(14, 2);
  v_is_priv boolean := public.is_admin_or_manager();
  v_approved_by uuid := null;
  v_override_used boolean := false;
  v_reason text := btrim(coalesce(left(p_discount_reason, 240), ''));
begin
  if v_uid is null then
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

  select coalesce(gst_rate, 5), coalesce(cashier_max_discount_pct, 0)
  into v_global_gst, v_max_cashier_pct
  from public.settings where id = 1;
  if not found then
    v_global_gst := 5;
    v_max_cashier_pct := 0;
  end if;

  v_discount_pct := case when v_subtotal > 0 then round(v_discount * 100 / v_subtotal, 2) else 0 end;

  -- Enforce RBAC discount threshold & Manager Override PIN on server side.
  if v_discount > 0 then
    if v_is_priv then
      v_approved_by := v_uid;
    elsif v_discount_pct <= v_max_cashier_pct then
      v_approved_by := v_uid;
    else
      if p_override_pin is null or btrim(p_override_pin) = '' then
        raise exception 'discount_override_required' using errcode = '42501';
      end if;
      if v_reason = '' then
        raise exception 'reason_required' using errcode = '22023';
      end if;
      v_approved_by := public._verify_manager_pin(p_override_pin);
      if v_approved_by is null then
        raise exception 'invalid_manager_pin' using errcode = '42501';
      end if;
      v_override_used := true;
    end if;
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
    customer_name, phone, address, status, is_deleted,
    subtotal, discount_type, discount_value, discount_amount,
    discount_reason, discount_approved_by,
    gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total,
    payment_mode, created_by
  ) values (
    v_bill_number, p_order_id, v_order.table_id, left(v_table_name, 120), v_order.order_type,
    v_order.customer_name, v_order.phone, v_order.address, 'paid', false,
    v_subtotal, p_discount_type, round(p_discount_value, 2), v_discount,
    v_reason, v_approved_by,
    v_effective_rate, v_taxable, v_cgst, v_sgst, v_gst, v_total,
    p_payment_mode, v_uid
  ) returning id into v_bill_id;

  insert into public.bill_items (
    bill_id, menu_item_id, variant_id, variant_name,
    item_name, unit_price, quantity, line_total
  )
  select
    v_bill_id, menu_item_id, variant_id, variant_name,
    item_name, unit_price, quantity, round(unit_price * quantity, 2)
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

  if v_discount > 0 then
    insert into public.audit_logs (
      action, entity_type, order_id, bill_id, performed_by, approved_by, reason, metadata
    ) values (
      case when v_override_used then 'discount_overridden' else 'discount_applied' end,
      'bill',
      p_order_id,
      v_bill_id,
      v_uid,
      v_approved_by,
      coalesce(nullif(v_reason, ''), case when v_is_priv then 'Applied by Admin/Manager' else 'Within cashier limit' end),
      jsonb_build_object(
        'bill_number', v_bill_number,
        'order_type', v_order.order_type,
        'original_amount', v_subtotal,
        'discount_type', p_discount_type,
        'discount_value', round(p_discount_value, 2),
        'discount_amount', v_discount,
        'effective_pct', v_discount_pct,
        'threshold_pct', v_max_cashier_pct,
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

-- Also enforce discount restriction on create_quick_order_unified().
drop function if exists public.create_quick_order_unified(text, text, text, text, text, numeric, text, jsonb, boolean);

create or replace function public.create_quick_order_unified(
  p_order_type text,
  p_customer_name text,
  p_phone text,
  p_address text,
  p_discount_type text,
  p_discount_value numeric,
  p_payment_mode text,
  p_items jsonb,
  p_send_kot boolean default true,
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
  v_discount numeric(14, 2) := 0;
  v_discount_pct numeric(7, 2) := 0;
  v_max_cashier_pct numeric(5, 2) := 0;
  v_is_priv boolean := public.is_admin_or_manager();
  v_approved_by uuid := null;
  v_override_used boolean := false;
  v_reason text := btrim(coalesce(left(p_discount_reason, 240), ''));
begin
  if v_uid is null then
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
    p_discount_type, round(p_discount_value, 2), p_payment_mode, v_uid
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

    if v_menu_item_id is null or v_qty is null or v_qty < 1 or v_qty > 999 then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    select id, name, price, available into v_menu
    from public.menu_items where id = v_menu_item_id;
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
    v_discount := round(v_subtotal * p_discount_value / 100, 2);
  else
    if p_discount_value > v_subtotal then
      raise exception 'invalid_discount' using errcode = '22023';
    end if;
    v_discount := round(p_discount_value, 2);
  end if;

  select coalesce(cashier_max_discount_pct, 0) into v_max_cashier_pct from public.settings where id = 1;
  v_discount_pct := case when v_subtotal > 0 then round(v_discount * 100 / v_subtotal, 2) else 0 end;

  if v_discount > 0 then
    if v_is_priv then
      v_approved_by := v_uid;
    elsif v_discount_pct <= v_max_cashier_pct then
      v_approved_by := v_uid;
    else
      if p_override_pin is null or btrim(p_override_pin) = '' then
        raise exception 'discount_override_required' using errcode = '42501';
      end if;
      if v_reason = '' then
        raise exception 'reason_required' using errcode = '22023';
      end if;
      v_approved_by := public._verify_manager_pin(p_override_pin);
      if v_approved_by is null then
        raise exception 'invalid_manager_pin' using errcode = '42501';
      end if;
      v_override_used := true;
    end if;

    insert into public.audit_logs (
      action, entity_type, order_id, performed_by, approved_by, reason, metadata
    ) values (
      case when v_override_used then 'discount_overridden' else 'discount_applied' end,
      'order',
      v_order_id,
      v_uid,
      v_approved_by,
      coalesce(nullif(v_reason, ''), case when v_is_priv then 'Applied by Admin/Manager' else 'Within cashier limit' end),
      jsonb_build_object(
        'order_number', v_order_number,
        'order_type', p_order_type,
        'original_amount', v_subtotal,
        'discount_type', p_discount_type,
        'discount_value', round(p_discount_value, 2),
        'discount_amount', v_discount,
        'effective_pct', v_discount_pct,
        'threshold_pct', v_max_cashier_pct,
        'approval_method', case when v_override_used then 'pin_override' when v_is_priv then 'direct' else 'within_limit' end
      )
    );
  end if;

  if coalesce(p_send_kot, true) then
    perform public.create_kot(v_order_id);
  end if;

  return v_order_id;
end;
$$;

revoke all on function public.create_quick_order_unified(text, text, text, text, text, numeric, text, jsonb, boolean, text, text) from public, anon;
grant execute on function public.create_quick_order_unified(text, text, text, text, text, numeric, text, jsonb, boolean, text, text) to authenticated;

-- ============================================================================
-- 6. Void / Cancel Request & Approval RPCs (soft deletes + immutable audit logs)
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
begin
  if v_uid is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if v_reason = '' then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  select * into v_bill from public.bills where id = p_bill_id for update;
  if not found then
    raise exception 'bill_not_found' using errcode = 'P0002';
  end if;
  if v_bill.status = 'voided' then
    raise exception 'already_voided' using errcode = '22023';
  end if;

  if v_is_priv then
    v_approved_by := v_uid;
  elsif p_override_pin is not null and btrim(p_override_pin) <> '' then
    v_approved_by := public._verify_manager_pin(p_override_pin);
    if v_approved_by is null then
      raise exception 'invalid_manager_pin' using errcode = '42501';
    end if;
    v_override_used := true;
  end if;

  if v_approved_by is not null then
    update public.bills
    set status = 'voided',
        is_deleted = true,
        void_reason = v_reason,
        voided_by = v_uid,
        voided_at = now(),
        approved_by = v_approved_by
    where id = p_bill_id;

    update public.orders
    set status = 'voided',
        is_deleted = true,
        fulfillment_status = case when order_type in ('takeaway', 'delivery') then 'cancelled' else fulfillment_status end,
        void_reason = v_reason,
        voided_by = v_uid,
        voided_at = now(),
        approved_by = v_approved_by,
        updated_at = now()
    where id = v_bill.order_id;

    update public.kots
    set status = 'voided',
        is_deleted = true,
        void_reason = v_reason,
        voided_by = v_uid,
        voided_at = now()
    where order_id = v_bill.order_id and status <> 'voided';

    insert into public.audit_logs (
      action, entity_type, order_id, bill_id, performed_by, approved_by, reason, metadata
    ) values (
      'bill_voided',
      'bill',
      v_bill.order_id,
      p_bill_id,
      v_uid,
      v_approved_by,
      v_reason,
      jsonb_build_object(
        'bill_number', v_bill.bill_number,
        'order_type', v_bill.order_type,
        'total', v_bill.total,
        'approval_method', case when v_override_used then 'pin_override' else 'direct' end
      )
    );
    return 'voided';
  else
    update public.bills
    set status = 'void_requested',
        void_reason = v_reason,
        void_requested_by = v_uid,
        void_requested_at = now()
    where id = p_bill_id;

    update public.orders
    set void_reason = v_reason,
        void_requested_by = v_uid,
        void_requested_at = now(),
        updated_at = now()
    where id = v_bill.order_id;

    insert into public.audit_logs (
      action, entity_type, order_id, bill_id, performed_by, reason, metadata
    ) values (
      'bill_void_requested',
      'bill',
      v_bill.order_id,
      p_bill_id,
      v_uid,
      v_reason,
      jsonb_build_object('bill_number', v_bill.bill_number, 'order_type', v_bill.order_type, 'total', v_bill.total)
    );
    return 'void_requested';
  end if;
end;
$$;

revoke all on function public.void_bill(uuid, text, text) from public, anon;
grant execute on function public.void_bill(uuid, text, text) to authenticated;

create or replace function public.void_order(
  p_order_id uuid,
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
  v_order public.orders;
  v_reason text := btrim(coalesce(left(p_reason, 240), ''));
  v_is_priv boolean := public.is_admin_or_manager();
  v_approved_by uuid := null;
  v_override_used boolean := false;
begin
  if v_uid is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if v_reason = '' then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if v_order.status = 'paid' then
    raise exception 'use_void_bill' using errcode = '22023';
  end if;
  if v_order.status = 'voided' then
    raise exception 'already_voided' using errcode = '22023';
  end if;

  if v_is_priv then
    v_approved_by := v_uid;
  elsif p_override_pin is not null and btrim(p_override_pin) <> '' then
    v_approved_by := public._verify_manager_pin(p_override_pin);
    if v_approved_by is null then
      raise exception 'invalid_manager_pin' using errcode = '42501';
    end if;
    v_override_used := true;
  end if;

  if v_approved_by is not null then
    update public.orders
    set status = 'voided',
        is_deleted = true,
        fulfillment_status = case when order_type in ('takeaway', 'delivery') then 'cancelled' else fulfillment_status end,
        void_reason = v_reason,
        voided_by = v_uid,
        voided_at = now(),
        approved_by = v_approved_by,
        updated_at = now()
    where id = p_order_id;

    update public.kots
    set status = 'voided',
        is_deleted = true,
        void_reason = v_reason,
        voided_by = v_uid,
        voided_at = now()
    where order_id = p_order_id and status <> 'voided';

    insert into public.audit_logs (
      action, entity_type, order_id, performed_by, approved_by, reason, metadata
    ) values (
      'order_voided',
      'order',
      p_order_id,
      v_uid,
      v_approved_by,
      v_reason,
      jsonb_build_object(
        'order_number', v_order.order_number,
        'order_type', v_order.order_type,
        'approval_method', case when v_override_used then 'pin_override' else 'direct' end
      )
    );
    return 'voided';
  else
    update public.orders
    set status = 'void_requested',
        void_reason = v_reason,
        void_requested_by = v_uid,
        void_requested_at = now(),
        updated_at = now()
    where id = p_order_id;

    insert into public.audit_logs (
      action, entity_type, order_id, performed_by, reason, metadata
    ) values (
      'order_void_requested',
      'order',
      p_order_id,
      v_uid,
      v_reason,
      jsonb_build_object('order_number', v_order.order_number, 'order_type', v_order.order_type)
    );
    return 'void_requested';
  end if;
end;
$$;

revoke all on function public.void_order(uuid, text, text) from public, anon;
grant execute on function public.void_order(uuid, text, text) to authenticated;

create or replace function public.reject_void_request(
  p_entity_type text,
  p_entity_id uuid,
  p_reason text default 'Request rejected'
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_reason text := btrim(coalesce(nullif(left(p_reason, 240), ''), 'Request rejected'));
  v_order_id uuid;
begin
  if v_uid is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if not public.is_admin_or_manager() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_entity_type = 'bill' then
    select order_id into v_order_id from public.bills where id = p_entity_id and status = 'void_requested' for update;
    if not found then
      raise exception 'request_not_found' using errcode = 'P0002';
    end if;

    update public.bills set status = 'paid' where id = p_entity_id;

    insert into public.audit_logs (
      action, entity_type, order_id, bill_id, performed_by, approved_by, reason
    ) values (
      'bill_void_rejected', 'bill', v_order_id, p_entity_id, v_uid, v_uid, v_reason
    );
  elsif p_entity_type = 'order' then
    perform 1 from public.orders where id = p_entity_id and status = 'void_requested' for update;
    if not found then
      raise exception 'request_not_found' using errcode = 'P0002';
    end if;

    update public.orders set status = 'open', updated_at = now() where id = p_entity_id;

    insert into public.audit_logs (
      action, entity_type, order_id, performed_by, approved_by, reason
    ) values (
      'order_void_rejected', 'order', p_entity_id, v_uid, v_uid, v_reason
    );
  else
    raise exception 'invalid_entity' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.reject_void_request(text, uuid, text) from public, anon;
grant execute on function public.reject_void_request(text, uuid, text) to authenticated;

create or replace function public.void_kot(
  p_kot_id uuid,
  p_reason text,
  p_override_pin text default null
)
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_kot public.kots;
  v_reason text := btrim(coalesce(left(p_reason, 240), ''));
  v_approved_by uuid := null;
  v_override_used boolean := false;
begin
  if v_uid is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if v_reason = '' then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  if public.is_admin_or_manager() then
    v_approved_by := v_uid;
  elsif p_override_pin is not null and btrim(p_override_pin) <> '' then
    v_approved_by := public._verify_manager_pin(p_override_pin);
    if v_approved_by is null then
      raise exception 'invalid_manager_pin' using errcode = '42501';
    end if;
    v_override_used := true;
  else
    raise exception 'approval_required' using errcode = '42501';
  end if;

  select * into v_kot from public.kots where id = p_kot_id for update;
  if not found then
    raise exception 'kot_not_found' using errcode = 'P0002';
  end if;

  update public.kots
  set status = 'voided',
      is_deleted = true,
      void_reason = v_reason,
      voided_by = v_uid,
      voided_at = now()
  where id = p_kot_id;

  insert into public.audit_logs (
    action, entity_type, order_id, kot_id, performed_by, approved_by, reason, metadata
  ) values (
    'kot_voided',
    'kot',
    v_kot.order_id,
    p_kot_id,
    v_uid,
    v_approved_by,
    v_reason,
    jsonb_build_object(
      'kot_number', v_kot.kot_number,
      'order_type', v_kot.order_type,
      'approval_method', case when v_override_used then 'pin_override' else 'direct' end
    )
  );
end;
$$;

revoke all on function public.void_kot(uuid, text, text) from public, anon;
grant execute on function public.void_kot(uuid, text, text) to authenticated;

-- Lock down direct cancellation via update_unified_quick_order_status().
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
  v_uid uuid := (select auth.uid());
  v_order public.orders;
begin
  if v_uid is null then
    raise exception 'login_required' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('preparing', 'ready', 'completed', 'cancelled') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;

  if p_status = 'cancelled' and not public.is_admin_or_manager() then
    raise exception 'void_approval_required' using errcode = '42501';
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
        when p_status = 'cancelled' and status = 'open' then 'voided'
        else status
      end,
      is_deleted = case
        when p_status = 'cancelled' and status = 'open' then true
        else is_deleted
      end,
      void_reason = case
        when p_status = 'cancelled' and void_reason = '' then 'Cancelled by Admin/Manager'
        else void_reason
      end,
      voided_by = case when p_status = 'cancelled' then v_uid else voided_by end,
      voided_at = case when p_status = 'cancelled' then now() else voided_at end,
      approved_by = case when p_status = 'cancelled' then v_uid else approved_by end,
      updated_at = now()
  where id = p_order_id;

  if p_status = 'cancelled' then
    update public.kots
    set status = 'voided',
        is_deleted = true,
        void_reason = 'Parent order cancelled',
        voided_by = v_uid,
        voided_at = now()
    where order_id = p_order_id and status <> 'voided';

    insert into public.audit_logs (
      action, entity_type, order_id, performed_by, approved_by, reason, metadata
    ) values (
      'order_cancelled',
      'order',
      p_order_id,
      v_uid,
      v_uid,
      'Cancelled via Operations Desk',
      jsonb_build_object('order_number', v_order.order_number, 'order_type', v_order.order_type)
    );
  end if;

  return p_order_id;
end;
$$;

revoke all on function public.update_unified_quick_order_status(uuid, text) from public, anon;
grant execute on function public.update_unified_quick_order_status(uuid, text) to authenticated;

-- ============================================================================
-- 7. Update Reports & Dashboard RPCs to EXCLUDE voided / soft-deleted records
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
      and o.is_deleted = false
      and b.is_deleted = false
      and b.status <> 'voided'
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
      and o.is_deleted = false
      and b.is_deleted = false
      and b.status <> 'voided'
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
      and o.is_deleted = false
      and b.is_deleted = false
      and b.status <> 'voided'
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
      and o.is_deleted = false
      and b.is_deleted = false
      and b.status <> 'voided'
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
      where order_type in ('takeaway', 'delivery')
        and status = 'open'
        and is_deleted = false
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
