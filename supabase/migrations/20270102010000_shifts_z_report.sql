-- ============================================================================
-- BABA KA DHABA: Petpooja-Parity Upgrade #2 — Shift Day-Close (Z-Report)
-- & Cash Drawer In/Out Tracking (Outlet-Scoped + RLS Secured)
-- Run AFTER 20270102000000_billing_upgrades.sql.
-- 100% idempotent & safe to re-run in Supabase SQL Editor.
-- ============================================================================

create table if not exists public.shifts (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  opened_by uuid references public.profiles (id) on delete set null,
  closed_by uuid references public.profiles (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'closed')),
  opening_cash numeric(14, 2) not null default 0 check (opening_cash >= 0),
  cash_sales numeric(14, 2) not null default 0,
  upi_sales numeric(14, 2) not null default 0,
  card_sales numeric(14, 2) not null default 0,
  total_bills integer not null default 0,
  cash_in numeric(14, 2) not null default 0,
  cash_out numeric(14, 2) not null default 0,
  expected_cash numeric(14, 2) not null default 0,
  closing_cash numeric(14, 2),
  variance numeric(14, 2),
  notes text not null default '' check (char_length(notes) <= 300),
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

create unique index if not exists shifts_one_open_per_outlet
  on public.shifts (outlet_id)
  where status = 'open';

create index if not exists shifts_outlet_opened_idx
  on public.shifts (outlet_id, opened_at desc);

create table if not exists public.cash_drawer_logs (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.shifts (id) on delete cascade,
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  entry_type text not null check (entry_type in ('cash_in', 'cash_out')),
  amount numeric(14, 2) not null check (amount > 0),
  reason text not null check (char_length(reason) between 1 and 200),
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists cash_drawer_logs_shift_idx
  on public.cash_drawer_logs (shift_id, created_at desc);

alter table public.shifts enable row level security;
alter table public.cash_drawer_logs enable row level security;

revoke all on table public.shifts from anon, authenticated;
grant select on table public.shifts to authenticated;

drop policy if exists "shifts_outlet_read" on public.shifts;
create policy "shifts_outlet_read"
on public.shifts for select to authenticated
using ((select public.can_access_outlet(outlet_id)));

revoke all on table public.cash_drawer_logs from anon, authenticated;
grant select on table public.cash_drawer_logs to authenticated;

drop policy if exists "cash_drawer_outlet_read" on public.cash_drawer_logs;
create policy "cash_drawer_outlet_read"
on public.cash_drawer_logs for select to authenticated
using ((select public.can_access_outlet(outlet_id)));

-- Open Shift RPC (only 1 open shift allowed per outlet)
create or replace function public.open_shift(
  p_outlet_id uuid,
  p_opening_cash numeric,
  p_notes text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_opening numeric(14, 2) := round(greatest(coalesce(p_opening_cash, 0), 0), 2);
  v_id uuid;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if p_outlet_id is null or not public.can_access_outlet(p_outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if exists (select 1 from public.shifts where outlet_id = p_outlet_id and status = 'open') then
    raise exception 'shift_already_open' using errcode = '23505';
  end if;

  insert into public.shifts (outlet_id, opened_by, status, opening_cash, expected_cash, notes)
  values (p_outlet_id, v_uid, 'open', v_opening, v_opening, btrim(coalesce(left(p_notes, 300), '')))
  returning id into v_id;

  return v_id;
end;
$$;

-- Cash In / Cash Out Drawer Log RPC
create or replace function public.record_cash_drawer_entry(
  p_shift_id uuid,
  p_entry_type text,
  p_amount numeric,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_shift public.shifts;
  v_reason text := btrim(coalesce(left(p_reason, 200), ''));
  v_amount numeric(14, 2) := round(coalesce(p_amount, 0), 2);
  v_id uuid;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if p_entry_type not in ('cash_in', 'cash_out') then
    raise exception 'invalid_entry_type' using errcode = '22023';
  end if;
  if v_amount <= 0 or v_reason = '' then
    raise exception 'invalid_entry' using errcode = '22023';
  end if;

  select * into v_shift from public.shifts where id = p_shift_id for update;
  if not found or v_shift.status <> 'open' then
    raise exception 'shift_not_open' using errcode = 'P0002';
  end if;
  if not public.can_access_outlet(v_shift.outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.cash_drawer_logs (shift_id, outlet_id, entry_type, amount, reason, recorded_by)
  values (p_shift_id, v_shift.outlet_id, p_entry_type, v_amount, v_reason, v_uid)
  returning id into v_id;

  return v_id;
end;
$$;

-- Live totals helper for open shift
create or replace function public.get_live_shift_totals(p_shift_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_shift public.shifts;
  v_end timestamptz;
  v_cash numeric(14, 2) := 0;
  v_upi numeric(14, 2) := 0;
  v_card numeric(14, 2) := 0;
  v_bills integer := 0;
  v_in numeric(14, 2) := 0;
  v_out numeric(14, 2) := 0;
  v_expected numeric(14, 2) := 0;
begin
  if (select auth.uid()) is null then raise exception 'login_required' using errcode = '42501'; end if;

  select * into v_shift from public.shifts where id = p_shift_id;
  if not found then return null; end if;
  if not public.can_access_outlet(v_shift.outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  v_end := coalesce(v_shift.closed_at, now());

  select
    round(coalesce(sum(case when payment_mode = 'cash' then total else 0 end), 0), 2),
    round(coalesce(sum(case when payment_mode = 'upi' then total else 0 end), 0), 2),
    round(coalesce(sum(case when payment_mode = 'card' then total else 0 end), 0), 2),
    count(*)::integer
  into v_cash, v_upi, v_card, v_bills
  from public.bills
  where outlet_id = v_shift.outlet_id
    and is_deleted = false
    and status <> 'voided'
    and created_at >= v_shift.opened_at
    and created_at <= v_end;

  select
    round(coalesce(sum(case when entry_type = 'cash_in' then amount else 0 end), 0), 2),
    round(coalesce(sum(case when entry_type = 'cash_out' then amount else 0 end), 0), 2)
  into v_in, v_out
  from public.cash_drawer_logs
  where shift_id = p_shift_id;

  v_expected := round(v_shift.opening_cash + v_cash + v_in - v_out, 2);

  return jsonb_build_object(
    'cash_sales', v_cash,
    'upi_sales', v_upi,
    'card_sales', v_card,
    'total_bills', v_bills,
    'cash_in', v_in,
    'cash_out', v_out,
    'expected_cash', v_expected
  );
end;
$$;

-- Close Shift & Lock Z-Report RPC
create or replace function public.close_shift(
  p_shift_id uuid,
  p_closing_cash numeric,
  p_notes text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_shift public.shifts;
  v_totals jsonb;
  v_closing numeric(14, 2) := round(greatest(coalesce(p_closing_cash, 0), 0), 2);
  v_expected numeric(14, 2);
  v_variance numeric(14, 2);
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;

  select * into v_shift from public.shifts where id = p_shift_id for update;
  if not found or v_shift.status <> 'open' then
    raise exception 'shift_not_open' using errcode = 'P0002';
  end if;
  if not public.can_access_outlet(v_shift.outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  v_totals := public.get_live_shift_totals(p_shift_id);
  v_expected := coalesce((v_totals ->> 'expected_cash')::numeric, 0);
  v_variance := round(v_closing - v_expected, 2);

  update public.shifts
  set
    status = 'closed',
    closed_by = v_uid,
    closed_at = now(),
    cash_sales = coalesce((v_totals ->> 'cash_sales')::numeric, 0),
    upi_sales = coalesce((v_totals ->> 'upi_sales')::numeric, 0),
    card_sales = coalesce((v_totals ->> 'card_sales')::numeric, 0),
    total_bills = coalesce((v_totals ->> 'total_bills')::integer, 0),
    cash_in = coalesce((v_totals ->> 'cash_in')::numeric, 0),
    cash_out = coalesce((v_totals ->> 'cash_out')::numeric, 0),
    expected_cash = v_expected,
    closing_cash = v_closing,
    variance = v_variance,
    notes = btrim(coalesce(left(nullif(p_notes, ''), 300), v_shift.notes))
  where id = p_shift_id;

  return p_shift_id;
end;
$$;

revoke all on function public.open_shift(uuid, numeric, text) from public, anon;
grant execute on function public.open_shift(uuid, numeric, text) to authenticated;
revoke all on function public.record_cash_drawer_entry(uuid, text, numeric, text) from public, anon;
grant execute on function public.record_cash_drawer_entry(uuid, text, numeric, text) to authenticated;
revoke all on function public.get_live_shift_totals(uuid) from public, anon;
grant execute on function public.get_live_shift_totals(uuid) to authenticated;
revoke all on function public.close_shift(uuid, numeric, text) from public, anon;
grant execute on function public.close_shift(uuid, numeric, text) to authenticated;
