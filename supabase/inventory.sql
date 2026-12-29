-- DineDesk inventory and recipes. Run after 20261229040000_kot.sql.
-- Admin-only: stock items, menu item recipes.
-- Automatic stock deduction on bill payment.

create table if not exists public.stock_items (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name = btrim(name) and char_length(name) between 1 and 100),
  unit text not null check (unit in ('kg', 'gm', 'ltr', 'ml', 'pcs')),
  quantity numeric(14, 3) not null default 0 check (quantity >= 0),
  low_stock_limit numeric(14, 3) not null default 0 check (low_stock_limit >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items (id) on delete cascade,
  stock_item_id uuid not null references public.stock_items (id) on delete cascade,
  quantity numeric(14, 3) not null check (quantity > 0),
  unique (menu_item_id, stock_item_id)
);

create index if not exists recipes_menu_item_id_idx on public.recipes (menu_item_id);

alter table public.stock_items enable row level security;
alter table public.recipes enable row level security;

-- Stock: Readable by all; Admin writes.
revoke all on table public.stock_items from anon, authenticated;
grant select on table public.stock_items to authenticated;
grant insert, update, delete on table public.stock_items to authenticated;

drop policy if exists "stock_items_read" on public.stock_items;
create policy "stock_items_read" on public.stock_items for select to authenticated using (true);

drop policy if exists "stock_items_admin" on public.stock_items;
create policy "stock_items_admin" on public.stock_items for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Recipes: Readable by all; Admin writes.
revoke all on table public.recipes from anon, authenticated;
grant select on table public.recipes to authenticated;
grant insert, update, delete on table public.recipes to authenticated;

drop policy if exists "recipes_read" on public.recipes;
create policy "recipes_read" on public.recipes for select to authenticated using (true);

drop policy if exists "recipes_admin" on public.recipes;
create policy "recipes_admin" on public.recipes for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Update create_bill to deduct stock.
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
  v_oi record;
  v_recipe record;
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

  -- Stock deduction
  for v_oi in select * from public.order_items where order_id = p_order_id loop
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
  end loop;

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

  update public.orders set status = 'paid', updated_at = now() where id = p_order_id;

  return v_bill_id;
end;
$$;

revoke all on function public.create_bill(uuid, text, numeric, text) from public;
grant execute on function public.create_bill(uuid, text, numeric, text) to authenticated;
