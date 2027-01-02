-- ============================================================================
-- BABA KA DHABA: Purchase Order Draft -> GRN (Goods Received Note) Lifecycle
-- Run AFTER 20270102020000_table_sections.sql.
-- Safe & idempotent (re-runnable).
-- ============================================================================

-- 1. Add status & GRN audit columns on purchase_orders
alter table public.purchase_orders
  add column if not exists status text not null default 'received',
  add column if not exists received_at timestamptz,
  add column if not exists received_by uuid references public.profiles (id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'purchase_orders_status_check'
      and conrelid = 'public.purchase_orders'::regclass
  ) then
    alter table public.purchase_orders
      add constraint purchase_orders_status_check
      check (status in ('draft', 'received', 'cancelled'));
  end if;
end
$$;

-- Backfill received_at for existing received rows
update public.purchase_orders
set received_at = coalesce(received_at, created_at)
where status = 'received' and received_at is null;

create index if not exists purchase_orders_outlet_status_idx
  on public.purchase_orders (outlet_id, status, created_at desc);

-- 2. Keep instant stock-in RPC setting status='received'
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
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;
  if v_gst > v_cost then v_gst := v_cost; end if;

  select * into v_stock from public.stock_items where id = p_stock_item_id for update;
  if not found then raise exception 'stock_item_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_stock.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;

  update public.stock_items
  set quantity = quantity + p_quantity, updated_at = now()
  where id = p_stock_item_id
  returning quantity into v_after;

  insert into public.purchase_orders (
    vendor_id, stock_item_id, outlet_id, quantity, total_cost, gst_amount,
    invoice_ref, status, received_at, received_by, created_by
  ) values (
    p_vendor_id, p_stock_item_id, v_stock.outlet_id, p_quantity, v_cost, v_gst,
    v_ref, 'received', now(), v_uid, v_uid
  )
  returning id into v_id;

  insert into public.inventory_logs (
    outlet_id, stock_item_id, stock_name, change_type,
    quantity_delta, quantity_after, unit, performed_by, reason
  ) values (
    v_stock.outlet_id, v_stock.id, v_stock.name, 'purchase',
    round(p_quantity, 3), v_after, v_stock.unit, v_uid,
    case when v_ref <> '' then 'PO/GRN ' || v_ref else 'Purchase Order stock-in' end
  );

  return v_id;
end;
$$;

revoke all on function public.record_purchase_order(uuid, uuid, numeric, numeric, text, numeric) from public, anon;
grant execute on function public.record_purchase_order(uuid, uuid, numeric, numeric, text, numeric) to authenticated;

-- 3. Create Draft PO (does NOT change stock or Input GST until GRN)
create or replace function public.create_draft_purchase_order(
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
  v_cost numeric(14, 2) := round(greatest(coalesce(p_total_cost, 0), 0), 2);
  v_gst numeric(14, 2) := round(greatest(coalesce(p_gst_amount, 0), 0), 2);
  v_ref text := btrim(coalesce(left(p_invoice_ref, 60), ''));
  v_id uuid;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;
  if v_gst > v_cost then v_gst := v_cost; end if;

  select * into v_stock from public.stock_items where id = p_stock_item_id;
  if not found then raise exception 'stock_item_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_stock.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;

  insert into public.purchase_orders (
    vendor_id, stock_item_id, outlet_id, quantity, total_cost, gst_amount,
    invoice_ref, status, created_by
  ) values (
    p_vendor_id, p_stock_item_id, v_stock.outlet_id, round(p_quantity, 3), v_cost, v_gst,
    v_ref, 'draft', v_uid
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.create_draft_purchase_order(uuid, uuid, numeric, numeric, text, numeric) from public, anon;
grant execute on function public.create_draft_purchase_order(uuid, uuid, numeric, numeric, text, numeric) to authenticated;

-- 4. Receive Draft PO (GRN) — atomically increases stock & logs purchase
create or replace function public.receive_purchase_order(
  p_po_id uuid,
  p_received_quantity numeric default null,
  p_invoice_ref text default null,
  p_total_cost numeric default null,
  p_gst_amount numeric default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_po public.purchase_orders;
  v_stock public.stock_items;
  v_qty numeric(14, 3);
  v_cost numeric(14, 2);
  v_gst numeric(14, 2);
  v_ref text;
  v_after numeric(14, 3);
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into v_po from public.purchase_orders where id = p_po_id for update;
  if not found then raise exception 'po_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_po.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_po.status <> 'draft' then
    raise exception 'po_not_draft' using errcode = '22023';
  end if;

  v_qty := round(coalesce(p_received_quantity, v_po.quantity), 3);
  if v_qty <= 0 then raise exception 'invalid_quantity' using errcode = '22023'; end if;

  v_cost := round(greatest(coalesce(p_total_cost, v_po.total_cost), 0), 2);
  v_gst := round(greatest(coalesce(p_gst_amount, v_po.gst_amount), 0), 2);
  if v_gst > v_cost then v_gst := v_cost; end if;

  v_ref := btrim(coalesce(left(coalesce(p_invoice_ref, v_po.invoice_ref), 60), ''));

  select * into v_stock from public.stock_items where id = v_po.stock_item_id for update;
  if not found then raise exception 'stock_item_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_stock.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;

  update public.stock_items
  set quantity = quantity + v_qty, updated_at = now()
  where id = v_stock.id
  returning quantity into v_after;

  update public.purchase_orders
  set quantity = v_qty,
      total_cost = v_cost,
      gst_amount = v_gst,
      invoice_ref = v_ref,
      status = 'received',
      received_at = now(),
      received_by = v_uid
  where id = v_po.id;

  insert into public.inventory_logs (
    outlet_id, stock_item_id, stock_name, change_type,
    quantity_delta, quantity_after, unit, performed_by, reason
  ) values (
    v_stock.outlet_id, v_stock.id, v_stock.name, 'purchase',
    v_qty, v_after, v_stock.unit, v_uid,
    case when v_ref <> '' then 'GRN ' || v_ref else 'GRN received from draft PO' end
  );

  return v_po.id;
end;
$$;

revoke all on function public.receive_purchase_order(uuid, numeric, text, numeric, numeric) from public, anon;
grant execute on function public.receive_purchase_order(uuid, numeric, text, numeric, numeric) to authenticated;

-- 5. Cancel Draft PO (no stock change)
create or replace function public.cancel_purchase_order(p_po_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_po public.purchase_orders;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into v_po from public.purchase_orders where id = p_po_id for update;
  if not found then raise exception 'po_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_po.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_po.status <> 'draft' then
    raise exception 'po_not_draft' using errcode = '22023';
  end if;

  update public.purchase_orders
  set status = 'cancelled'
  where id = v_po.id;

  return v_po.id;
end;
$$;

revoke all on function public.cancel_purchase_order(uuid) from public, anon;
grant execute on function public.cancel_purchase_order(uuid) to authenticated;

-- 6. Exclude Draft & Cancelled POs from Input GST in get_gst_reconciliation()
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
    where status = 'received'
      and coalesce(received_at, created_at) >= v_from
      and coalesce(received_at, created_at) < v_to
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
