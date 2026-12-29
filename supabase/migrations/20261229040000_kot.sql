-- DineDesk KOT and kitchen screen. Run after 20261229030000_billing.sql.
-- Send only new/unsent items to kitchen; Admin + Cashier can send and mark ready.
-- KOT never stores price.

alter table public.order_items
  add column if not exists sent_quantity integer not null default 0 check (sent_quantity >= 0);

create sequence if not exists public.kot_number_seq;

create table if not exists public.kots (
  id uuid primary key default gen_random_uuid(),
  kot_number text not null unique,
  order_id uuid not null references public.orders (id) on delete cascade,
  table_id uuid not null references public.tables (id) on delete restrict,
  table_name text not null check (char_length(table_name) between 1 and 60),
  status text not null default 'pending' check (status in ('pending', 'ready')),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.kot_items (
  id uuid primary key default gen_random_uuid(),
  kot_id uuid not null references public.kots (id) on delete cascade,
  item_name text not null check (char_length(item_name) between 1 and 100),
  quantity integer not null check (quantity between 1 and 999),
  created_at timestamptz not null default now()
);

create index if not exists kots_order_id_idx on public.kots (order_id);
create index if not exists kots_created_at_idx on public.kots (created_at desc);
create index if not exists kot_items_kot_id_idx on public.kot_items (kot_id);

alter table public.kots enable row level security;
alter table public.kot_items enable row level security;

-- KOTs: readable by all logged-in staff; writes only via functions below.
revoke all on table public.kots from anon, authenticated;
revoke all on table public.kot_items from anon, authenticated;
grant select on table public.kots to authenticated;
grant select on table public.kot_items to authenticated;

revoke all on sequence public.kot_number_seq from public, anon, authenticated;

drop policy if exists "kots_read" on public.kots;
create policy "kots_read"
on public.kots for select
to authenticated
using (true);

drop policy if exists "kot_items_read" on public.kot_items;
create policy "kot_items_read"
on public.kot_items for select
to authenticated
using (true);

create or replace function public.create_kot(p_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders;
  v_table_name text;
  v_kot_id uuid;
  v_kot_number text;
  v_pending integer;
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;

  if p_order_id is null then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;

  -- Lock order so two Send to Kitchen clicks cannot duplicate the same items.
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;

  if v_order.status <> 'open' then
    raise exception 'order_not_open' using errcode = '22023';
  end if;

  select count(*) into v_pending
  from public.order_items
  where order_id = p_order_id
    and quantity > sent_quantity;
  if v_pending = 0 then
    raise exception 'nothing_to_send' using errcode = '22023';
  end if;

  select name into v_table_name from public.tables where id = v_order.table_id;
  if not found then
    raise exception 'table_not_found' using errcode = 'P0002';
  end if;

  v_kot_number := 'KOT-' || lpad(nextval('public.kot_number_seq')::text, 6, '0');

  insert into public.kots (kot_number, order_id, table_id, table_name, created_by)
  values (v_kot_number, p_order_id, v_order.table_id, v_table_name, (select auth.uid()))
  returning id into v_kot_id;

  insert into public.kot_items (kot_id, item_name, quantity)
  select v_kot_id, item_name, quantity - sent_quantity
  from public.order_items
  where order_id = p_order_id
    and quantity > sent_quantity
  order by created_at, id;

  update public.order_items
  set sent_quantity = quantity
  where order_id = p_order_id
    and quantity > sent_quantity;

  update public.orders set updated_at = now() where id = p_order_id;

  return v_kot_id;
end;
$$;

create or replace function public.mark_kot_ready(p_kot_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'login_required' using errcode = '42501';
  end if;

  if p_kot_id is null then
    raise exception 'kot_not_found' using errcode = 'P0002';
  end if;

  perform 1 from public.kots where id = p_kot_id for update;
  if not found then
    raise exception 'kot_not_found' using errcode = 'P0002';
  end if;

  update public.kots
  set status = 'ready'
  where id = p_kot_id
    and status <> 'ready';

  return p_kot_id;
end;
$$;

revoke all on function public.create_kot(uuid) from public;
revoke all on function public.mark_kot_ready(uuid) from public;
grant execute on function public.create_kot(uuid) to authenticated;
grant execute on function public.mark_kot_ready(uuid) to authenticated;

-- Realtime: kitchen screen listens to kots changes.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'kots'
     ) then
    alter publication supabase_realtime add table public.kots;
  end if;
end
$$;
