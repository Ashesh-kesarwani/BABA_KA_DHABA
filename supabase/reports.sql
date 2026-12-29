-- DineDesk sales reports. Run after 20261229040000_kot.sql.
-- Admin-only report; only paid bills are counted.
-- Date range is inclusive and uses Asia/Kolkata day boundaries.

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

  with paid_bills as (
    select b.id, b.total, b.payment_mode, b.created_at
    from public.bills b
    join public.orders o on o.id = b.order_id
    where o.status = 'paid'
      and b.created_at >= v_from
      and b.created_at < v_to
  ),
  daily as (
    select
      to_char((b.created_at at time zone 'Asia/Kolkata')::date, 'YYYY-MM-DD') as sale_date,
      count(*)::integer as bill_count,
      round(coalesce(sum(b.total), 0), 2) as total
    from paid_bills b
    group by 1
  ),
  modes as (
    select
      m.payment_mode,
      count(b.id)::integer as bill_count,
      round(coalesce(sum(b.total), 0), 2) as total,
      m.sort_order
    from (
      values ('cash', 1), ('upi', 2), ('card', 3)
    ) as m(payment_mode, sort_order)
    left join paid_bills b on b.payment_mode = m.payment_mode
    group by m.payment_mode, m.sort_order
  ),
  top_items as (
    select
      bi.item_name,
      sum(bi.quantity)::integer as quantity,
      round(sum(bi.line_total), 2) as revenue
    from public.bill_items bi
    join paid_bills b on b.id = bi.bill_id
    group by bi.item_name
    order by quantity desc, revenue desc, bi.item_name
    limit 10
  )
  select jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'total_bills', (select count(*)::integer from paid_bills),
    'total_sales', (select round(coalesce(sum(total), 0), 2) from paid_bills),
    'daily_sales', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'date', sale_date,
          'bill_count', bill_count,
          'total', total
        )
        order by sale_date
      )
      from daily
    ), '[]'::jsonb),
    'payment_modes', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'payment_mode', payment_mode,
          'bill_count', bill_count,
          'total', total
        )
        order by sort_order
      )
      from modes
    ), '[]'::jsonb),
    'top_items', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'item_name', item_name,
          'quantity', quantity,
          'revenue', revenue
        )
        order by quantity desc, revenue desc, item_name
      )
      from top_items
    ), '[]'::jsonb)
  ) into v_report;

  return v_report;
end;
$$;

revoke all on function public.get_sales_report(date, date) from public, anon;
grant execute on function public.get_sales_report(date, date) to authenticated;
