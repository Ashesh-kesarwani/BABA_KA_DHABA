-- ============================================================================
-- BABA KA DHABA: Step 4 — Recipe Management (Item & Variant-Level),
-- Idempotent Auto Stock Deduction, Unit Conversion, Low-Stock Alerts,
-- and Inventory Audit Trail.
-- Run AFTER 20261231020000_stations_multi_outlet.sql (Step 3).
-- Safe & idempotent (re-runnable).
-- ============================================================================

-- ============================================================================
-- 1. Enhance stock_items (per-outlet uniqueness + unit_cost)
-- ============================================================================
alter table public.stock_items
  add column if not exists unit_cost numeric(12, 2) not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'stock_items_unit_cost_check' and conrelid = 'public.stock_items'::regclass
  ) then
    alter table public.stock_items
      add constraint stock_items_unit_cost_check check (unit_cost >= 0);
  end if;
end
$$;

-- Replace global name uniqueness with per-outlet uniqueness
alter table public.stock_items drop constraint if exists stock_items_name_key;
create unique index if not exists stock_items_outlet_name_unique
  on public.stock_items (outlet_id, lower(name));

-- ============================================================================
-- 2. Upgrade recipes table (variant_id, outlet_id, unit, updated_at)
-- ============================================================================
alter table public.recipes
  add column if not exists variant_id uuid references public.menu_variants (id) on delete cascade,
  add column if not exists outlet_id uuid references public.outlets (id) on delete cascade,
  add column if not exists unit text not null default 'gm',
  add column if not exists updated_at timestamptz not null default now();

-- Backfill outlet_id & unit from linked stock_items
update public.recipes r
set outlet_id = coalesce(r.outlet_id, si.outlet_id, public.default_outlet_id()),
    unit = si.unit
from public.stock_items si
where si.id = r.stock_item_id
  and (r.outlet_id is null or r.unit is null or r.unit = '');

update public.recipes
set outlet_id = public.default_outlet_id()
where outlet_id is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'recipes_unit_check' and conrelid = 'public.recipes'::regclass
  ) then
    alter table public.recipes
      add constraint recipes_unit_check check (unit in ('kg', 'gm', 'ltr', 'ml', 'pcs'));
  end if;
end
$$;

alter table public.recipes drop constraint if exists recipes_menu_item_id_stock_item_id_key;
create unique index if not exists recipes_outlet_item_variant_stock_unique
  on public.recipes (
    outlet_id,
    menu_item_id,
    coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid),
    stock_item_id
  );

create index if not exists recipes_outlet_id_idx on public.recipes (outlet_id);
create index if not exists recipes_variant_id_idx on public.recipes (variant_id);

-- Recipes RLS: scoped by outlet_id, writes restricted to admin/manager
alter table public.recipes enable row level security;
revoke all on table public.recipes from anon, authenticated;
grant select on table public.recipes to authenticated;

drop policy if exists "recipes_read" on public.recipes;
create policy "recipes_read"
on public.recipes for select to authenticated
using ((select public.can_access_outlet(outlet_id)));

drop policy if exists "recipes_admin" on public.recipes;
drop policy if exists "recipes_admin_manager_write" on public.recipes;
-- Writes go exclusively through SECURITY DEFINER RPCs below for validation & audit trail.

-- Also allow Managers to read/adjust stock via RPCs (direct table writes remain admin-only).
drop policy if exists "stock_items_read" on public.stock_items;
create policy "stock_items_read"
on public.stock_items for select to authenticated
using ((select public.can_access_outlet(outlet_id)));

-- ============================================================================
-- 3. Idempotent stock_deductions & immutable inventory_logs tables
-- ============================================================================
create table if not exists public.stock_deductions (
  id uuid primary key default gen_random_uuid(),
  deduction_key text not null unique,
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  bill_id uuid references public.bills (id) on delete cascade,
  order_item_id uuid references public.order_items (id) on delete set null,
  stock_item_id uuid not null references public.stock_items (id) on delete cascade,
  deducted_quantity numeric(14, 3) not null check (deducted_quantity > 0),
  source text not null default 'bill' check (source in ('bill', 'split_bill')),
  created_at timestamptz not null default now()
);

create index if not exists stock_deductions_order_id_idx on public.stock_deductions (order_id);
create index if not exists stock_deductions_outlet_id_idx on public.stock_deductions (outlet_id);

alter table public.stock_deductions enable row level security;
revoke all on table public.stock_deductions from anon, authenticated;
grant select on table public.stock_deductions to authenticated;

drop policy if exists "stock_deductions_read" on public.stock_deductions;
create policy "stock_deductions_read"
on public.stock_deductions for select to authenticated
using (
  (select public.is_admin_or_manager())
  and (select public.can_access_outlet(outlet_id))
);

create table if not exists public.inventory_logs (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid references public.outlets (id) on delete set null,
  stock_item_id uuid references public.stock_items (id) on delete set null,
  stock_name text not null default '',
  change_type text not null check (change_type in (
    'manual_adjust',
    'auto_deduct',
    'purchase',
    'wastage',
    'low_stock_alert'
  )),
  quantity_delta numeric(14, 3) not null default 0,
  quantity_after numeric(14, 3) not null default 0,
  unit text not null default '',
  order_id uuid references public.orders (id) on delete set null,
  bill_id uuid references public.bills (id) on delete set null,
  performed_by uuid references public.profiles (id) on delete set null,
  reason text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists inventory_logs_outlet_created_idx
  on public.inventory_logs (outlet_id, created_at desc);
create index if not exists inventory_logs_stock_item_idx
  on public.inventory_logs (stock_item_id);

alter table public.inventory_logs enable row level security;
revoke all on table public.inventory_logs from anon, authenticated;
grant select on table public.inventory_logs to authenticated;

drop policy if exists "inventory_logs_read" on public.inventory_logs;
create policy "inventory_logs_read"
on public.inventory_logs for select to authenticated
using (
  (select public.is_admin())
  or (
    (select public.is_admin_or_manager())
    and (select public.can_access_outlet(outlet_id))
  )
);

-- Extend audit_logs CHECK constraints for inventory & recipe events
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
    'recipe_updated'
  ));

alter table public.audit_logs drop constraint if exists audit_logs_entity_type_check;
alter table public.audit_logs
  add constraint audit_logs_entity_type_check
  check (entity_type in ('order', 'bill', 'kot', 'settings', 'staff', 'inventory', 'recipe'));

-- ============================================================================
-- 4. Unit conversion & variant-aware idempotent stock deduction helpers
-- ============================================================================
create or replace function public._convert_recipe_qty(
  p_qty numeric,
  p_from_unit text,
  p_to_unit text
)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_qty is null or p_qty <= 0 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;
  if p_from_unit = p_to_unit then
    return round(p_qty, 3);
  end if;
  if p_from_unit = 'gm' and p_to_unit = 'kg' then
    return round(p_qty / 1000.0, 3);
  end if;
  if p_from_unit = 'kg' and p_to_unit = 'gm' then
    return round(p_qty * 1000.0, 3);
  end if;
  if p_from_unit = 'ml' and p_to_unit = 'ltr' then
    return round(p_qty / 1000.0, 3);
  end if;
  if p_from_unit = 'ltr' and p_to_unit = 'ml' then
    return round(p_qty * 1000.0, 3);
  end if;
  raise exception 'incompatible_unit' using errcode = '22023';
end;
$$;

revoke all on function public._convert_recipe_qty(numeric, text, text) from public, anon, authenticated;

create or replace function public._deduct_recipe_stock_for_item(
  p_outlet_id uuid,
  p_order_id uuid,
  p_bill_id uuid,
  p_order_item_id uuid,
  p_menu_item_id uuid,
  p_variant_id uuid,
  p_variant_name text,
  p_qty integer,
  p_source text,
  p_deduction_prefix text,
  p_uid uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_variant_id uuid := p_variant_id;
  v_has_variant_recipe boolean := false;
  v_recipe record;
  v_stock public.stock_items;
  v_deduct numeric(14, 3);
  v_deduction_id uuid;
  v_deduction_key text;
  v_after numeric(14, 3);
begin
  if p_menu_item_id is null or p_qty is null or p_qty <= 0 or p_outlet_id is null then
    return;
  end if;

  -- Fallback variant lookup if only variant_name was stored
  if v_variant_id is null and coalesce(btrim(p_variant_name), '') <> '' then
    select id into v_variant_id
    from public.menu_variants
    where menu_item_id = p_menu_item_id and lower(name) = lower(btrim(p_variant_name))
    limit 1;
  end if;

  -- Variant recipe takes precedence over base menu item recipe
  if v_variant_id is not null then
    select exists (
      select 1 from public.recipes
      where outlet_id = p_outlet_id
        and menu_item_id = p_menu_item_id
        and variant_id = v_variant_id
    ) into v_has_variant_recipe;
  end if;

  for v_recipe in
    select r.stock_item_id, r.quantity, r.unit
    from public.recipes r
    join public.stock_items si on si.id = r.stock_item_id
    where r.outlet_id = p_outlet_id
      and si.outlet_id = p_outlet_id
      and r.menu_item_id = p_menu_item_id
      and (
        (v_has_variant_recipe and r.variant_id = v_variant_id)
        or (not v_has_variant_recipe and r.variant_id is null)
      )
  loop
    select * into v_stock
    from public.stock_items
    where id = v_recipe.stock_item_id and outlet_id = p_outlet_id
    for update;

    if not found then
      continue;
    end if;

    v_deduct := public._convert_recipe_qty(v_recipe.quantity * p_qty, v_recipe.unit, v_stock.unit);
    if v_deduct <= 0 then
      continue;
    end if;

    v_deduction_key := p_deduction_prefix || ':' || coalesce(p_order_item_id::text, 'item') || ':' || v_stock.id::text;

    -- Idempotency check: skip silently if this exact deduction was already applied
    insert into public.stock_deductions (
      deduction_key, outlet_id, order_id, bill_id, order_item_id,
      stock_item_id, deducted_quantity, source
    ) values (
      v_deduction_key, p_outlet_id, p_order_id, p_bill_id, p_order_item_id,
      v_stock.id, v_deduct, p_source
    )
    on conflict (deduction_key) do nothing
    returning id into v_deduction_id;

    if v_deduction_id is null then
      continue;
    end if;

    update public.stock_items
    set quantity = quantity - v_deduct,
        updated_at = now()
    where id = v_stock.id
      and outlet_id = p_outlet_id
      and quantity >= v_deduct
    returning quantity into v_after;

    if not found then
      raise exception 'insufficient_stock' using errcode = '22023';
    end if;

    insert into public.inventory_logs (
      outlet_id, stock_item_id, stock_name, change_type,
      quantity_delta, quantity_after, unit, order_id, bill_id, performed_by, reason
    ) values (
      p_outlet_id, v_stock.id, v_stock.name, 'auto_deduct',
      -v_deduct, v_after, v_stock.unit, p_order_id, p_bill_id, p_uid,
      case when v_has_variant_recipe then 'Auto-deducted (variant recipe)' else 'Auto-deducted (base recipe)' end
    );

    if v_after <= v_stock.low_stock_limit then
      insert into public.inventory_logs (
        outlet_id, stock_item_id, stock_name, change_type,
        quantity_delta, quantity_after, unit, order_id, bill_id, performed_by, reason
      ) values (
        p_outlet_id, v_stock.id, v_stock.name, 'low_stock_alert',
        0, v_after, v_stock.unit, p_order_id, p_bill_id, p_uid,
        'Dropped to/below reorder limit (' || v_stock.low_stock_limit::text || ' ' || v_stock.unit || ')'
      );

      insert into public.audit_logs (
        action, entity_type, order_id, bill_id, outlet_id, performed_by, reason, metadata
      ) values (
        'low_stock_alert', 'inventory', p_order_id, p_bill_id, p_outlet_id, p_uid,
        v_stock.name || ' is low on stock (' || v_after::text || ' ' || v_stock.unit || ' left)',
        jsonb_build_object(
          'stock_item_id', v_stock.id,
          'stock_name', v_stock.name,
          'quantity_after', v_after,
          'low_stock_limit', v_stock.low_stock_limit,
          'unit', v_stock.unit
        )
      );
    end if;
  end loop;
end;
$$;

revoke all on function public._deduct_recipe_stock_for_item(uuid, uuid, uuid, uuid, uuid, uuid, text, integer, text, text, uuid) from public, anon, authenticated;

-- ============================================================================
-- 5. Recipe CRUD & Copy RPCs (Admin / Manager + Outlet-Scoped + Audited)
-- ============================================================================
create or replace function public.upsert_recipe_ingredient(
  p_outlet_id uuid,
  p_menu_item_id uuid,
  p_variant_id uuid,
  p_stock_item_id uuid,
  p_quantity numeric,
  p_unit text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_stock public.stock_items;
  v_recipe_id uuid;
  v_existing_id uuid;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_outlet_id is null or not public.can_access_outlet(p_outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;
  if p_unit not in ('kg', 'gm', 'ltr', 'ml', 'pcs') then
    raise exception 'incompatible_unit' using errcode = '22023';
  end if;
  if not exists (select 1 from public.menu_items where id = p_menu_item_id) then
    raise exception 'item_not_found' using errcode = 'P0002';
  end if;
  if p_variant_id is not null and not exists (
    select 1 from public.menu_variants where id = p_variant_id and menu_item_id = p_menu_item_id
  ) then
    raise exception 'invalid_variant' using errcode = '22023';
  end if;

  select * into v_stock from public.stock_items where id = p_stock_item_id and outlet_id = p_outlet_id;
  if not found then
    raise exception 'stock_item_not_found' using errcode = 'P0002';
  end if;

  -- Verify unit compatibility right away
  perform public._convert_recipe_qty(p_quantity, p_unit, v_stock.unit);

  select id into v_existing_id
  from public.recipes
  where outlet_id = p_outlet_id
    and menu_item_id = p_menu_item_id
    and coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid) = coalesce(p_variant_id, '00000000-0000-0000-0000-000000000000'::uuid)
    and stock_item_id = p_stock_item_id;

  if v_existing_id is not null then
    update public.recipes
    set quantity = round(p_quantity, 3),
        unit = p_unit,
        updated_at = now()
    where id = v_existing_id
    returning id into v_recipe_id;
  else
    insert into public.recipes (
      outlet_id, menu_item_id, variant_id, stock_item_id, quantity, unit
    ) values (
      p_outlet_id, p_menu_item_id, p_variant_id, p_stock_item_id, round(p_quantity, 3), p_unit
    ) returning id into v_recipe_id;
  end if;

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    'recipe_updated', 'recipe', p_outlet_id, v_uid, v_uid,
    'Saved ingredient ' || v_stock.name || ' (' || round(p_quantity, 3)::text || ' ' || p_unit || ')',
    jsonb_build_object(
      'menu_item_id', p_menu_item_id, 'variant_id', p_variant_id,
      'stock_item_id', p_stock_item_id, 'quantity', round(p_quantity, 3), 'unit', p_unit
    )
  );

  return v_recipe_id;
end;
$$;

revoke all on function public.upsert_recipe_ingredient(uuid, uuid, uuid, uuid, numeric, text) from public, anon;
grant execute on function public.upsert_recipe_ingredient(uuid, uuid, uuid, uuid, numeric, text) to authenticated;

create or replace function public.delete_recipe_ingredient(p_recipe_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_rec public.recipes;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into v_rec from public.recipes where id = p_recipe_id for update;
  if not found then raise exception 'recipe_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_rec.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;

  delete from public.recipes where id = p_recipe_id;

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    'recipe_updated', 'recipe', v_rec.outlet_id, v_uid, v_uid,
    'Removed ingredient from recipe',
    jsonb_build_object('menu_item_id', v_rec.menu_item_id, 'variant_id', v_rec.variant_id, 'stock_item_id', v_rec.stock_item_id)
  );
end;
$$;

revoke all on function public.delete_recipe_ingredient(uuid) from public, anon;
grant execute on function public.delete_recipe_ingredient(uuid) to authenticated;

create or replace function public.copy_recipe(
  p_outlet_id uuid,
  p_menu_item_id uuid,
  p_from_variant_id uuid,
  p_to_variant_id uuid,
  p_multiplier numeric default 1
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_mult numeric := greatest(0.01, least(100, coalesce(p_multiplier, 1)));
  v_src record;
  v_count integer := 0;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_outlet_id is null or not public.can_access_outlet(p_outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if coalesce(p_from_variant_id, '00000000-0000-0000-0000-000000000000'::uuid)
     = coalesce(p_to_variant_id, '00000000-0000-0000-0000-000000000000'::uuid) then
    raise exception 'same_source_target' using errcode = '22023';
  end if;

  for v_src in
    select stock_item_id, quantity, unit
    from public.recipes
    where outlet_id = p_outlet_id
      and menu_item_id = p_menu_item_id
      and coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid)
        = coalesce(p_from_variant_id, '00000000-0000-0000-0000-000000000000'::uuid)
  loop
    perform public.upsert_recipe_ingredient(
      p_outlet_id,
      p_menu_item_id,
      p_to_variant_id,
      v_src.stock_item_id,
      greatest(0.001, round(v_src.quantity * v_mult, 3)),
      v_src.unit
    );
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then
    raise exception 'source_recipe_empty' using errcode = '22023';
  end if;

  return v_count;
end;
$$;

revoke all on function public.copy_recipe(uuid, uuid, uuid, uuid, numeric) from public, anon;
grant execute on function public.copy_recipe(uuid, uuid, uuid, uuid, numeric) to authenticated;

-- ============================================================================
-- 6. Manual Stock Adjustment RPC (Audited + Low-Stock Alert)
-- ============================================================================
create or replace function public.adjust_stock_item(
  p_stock_item_id uuid,
  p_new_quantity numeric,
  p_reason text,
  p_low_stock_limit numeric default null,
  p_unit_cost numeric default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_stock public.stock_items;
  v_reason text := btrim(coalesce(left(p_reason, 200), ''));
  v_new_qty numeric(14, 3);
  v_new_limit numeric(14, 3);
  v_new_cost numeric(12, 2);
  v_delta numeric(14, 3);
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_reason = '' then raise exception 'reason_required' using errcode = '22023'; end if;
  if p_new_quantity is null or p_new_quantity < 0 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;

  select * into v_stock from public.stock_items where id = p_stock_item_id for update;
  if not found then raise exception 'stock_item_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_stock.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;

  v_new_qty := round(p_new_quantity, 3);
  v_new_limit := round(greatest(0, coalesce(p_low_stock_limit, v_stock.low_stock_limit)), 3);
  v_new_cost := round(greatest(0, coalesce(p_unit_cost, v_stock.unit_cost)), 2);
  v_delta := v_new_qty - v_stock.quantity;

  update public.stock_items
  set quantity = v_new_qty,
      low_stock_limit = v_new_limit,
      unit_cost = v_new_cost,
      updated_at = now()
  where id = p_stock_item_id;

  insert into public.inventory_logs (
    outlet_id, stock_item_id, stock_name, change_type,
    quantity_delta, quantity_after, unit, performed_by, reason
  ) values (
    v_stock.outlet_id, v_stock.id, v_stock.name, 'manual_adjust',
    v_delta, v_new_qty, v_stock.unit, v_uid, v_reason
  );

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    'stock_adjusted', 'inventory', v_stock.outlet_id, v_uid, v_uid, v_reason,
    jsonb_build_object(
      'stock_item_id', v_stock.id, 'stock_name', v_stock.name,
      'old_quantity', v_stock.quantity, 'new_quantity', v_new_qty,
      'delta', v_delta, 'unit', v_stock.unit, 'unit_cost', v_new_cost
    )
  );

  if v_new_qty <= v_new_limit then
    insert into public.inventory_logs (
      outlet_id, stock_item_id, stock_name, change_type,
      quantity_delta, quantity_after, unit, performed_by, reason
    ) values (
      v_stock.outlet_id, v_stock.id, v_stock.name, 'low_stock_alert',
      0, v_new_qty, v_stock.unit, v_uid,
      'At/below reorder limit (' || v_new_limit::text || ' ' || v_stock.unit || ')'
    );
  end if;
end;
$$;

revoke all on function public.adjust_stock_item(uuid, numeric, text, numeric, numeric) from public, anon;
grant execute on function public.adjust_stock_item(uuid, numeric, text, numeric, numeric) to authenticated;

-- ============================================================================
-- 7. Update create_bill() & create_split_bill() to use variant-aware idempotent deduction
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
    gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total,
    payment_mode, created_by
  ) values (
    v_bill_number, p_order_id, v_order.table_id, v_order.outlet_id, left(v_table_name, 120), v_order.order_type,
    v_order.customer_name, v_order.phone, v_order.address, 'paid', false,
    v_subtotal, p_discount_type, round(p_discount_value, 2), v_discount,
    v_reason, v_approved_by,
    v_effective_rate, v_taxable, v_cgst, v_sgst, v_gst, v_total,
    p_payment_mode, v_uid
  ) returning id into v_bill_id;

  -- Idempotent, variant-aware auto stock deduction + low-stock alerts
  for v_oi in select * from public.order_items where order_id = p_order_id loop
    perform public._deduct_recipe_stock_for_item(
      v_order.outlet_id,
      p_order_id,
      v_bill_id,
      v_oi.id,
      v_oi.menu_item_id,
      v_oi.variant_id,
      v_oi.variant_name,
      v_oi.quantity,
      'bill',
      'bill:' || p_order_id::text,
      v_uid
    );
  end loop;

  insert into public.bill_items (
    bill_id, menu_item_id, variant_id, variant_name, item_name, unit_price, quantity, line_total
  )
  select
    v_bill_id, menu_item_id, variant_id, variant_name, item_name, unit_price, quantity, round(unit_price * quantity, 2)
  from public.order_items where order_id = p_order_id order by created_at, id;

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
    v_subtotal := v_subtotal + v_line_total;
    v_cgst := v_cgst + round(v_line_total * v_line_rate / 200, 2);
    v_sgst := v_sgst + round(v_line_total * v_line_rate / 200, 2);

    v_selected_items := v_selected_items || jsonb_build_object(
      'menu_item_id', v_oi.menu_item_id, 'variant_id', v_oi.variant_id,
      'variant_name', v_oi.variant_name, 'item_name', v_oi.item_name,
      'unit_price', v_oi.unit_price, 'quantity', v_split_qty, 'line_total', v_line_total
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
    gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total,
    payment_mode, created_by
  ) values (
    v_bill_number, v_split_order_id, v_order.table_id, v_order.outlet_id, coalesce(v_table_name, 'Table') || ' (Split)', 'dine_in',
    v_subtotal, 'amount', 0, 0,
    v_effective_rate, v_subtotal, v_cgst, v_sgst, v_gst, v_total,
    p_payment_mode, v_uid
  ) returning id into v_bill_id;

  -- Idempotent, variant-aware auto stock deduction per split bill
  -- Pass NULL for order_item_id FK (line may already be deleted on full split) and embed line id in deduction_prefix
  for v_d in select * from jsonb_array_elements(v_deduct_lines) loop
    perform public._deduct_recipe_stock_for_item(
      v_order.outlet_id,
      v_split_order_id,
      v_bill_id,
      null,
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
    bill_id, menu_item_id, variant_id, variant_name, item_name, unit_price, quantity, line_total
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
