-- ============================================================================
-- BABA KA DHABA: Step 6 — Staff Profiles, Attendance Logs, Payroll Records
-- (with Step 5 Expense Sync), and Daily Operational Tasks / Templates.
-- Run AFTER 20261231040000_accounting_gst.sql (Step 5).
-- Safe & idempotent (re-runnable).
-- ============================================================================

-- ============================================================================
-- 1. Staff Profiles (linked optionally to POS login profiles + non-login staff)
-- ============================================================================
create table if not exists public.staff_profiles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  outlet_id uuid not null references public.outlets (id) on delete restrict,
  full_name text not null check (char_length(full_name) between 1 and 100),
  role text not null default 'helper' check (role in (
    'admin', 'manager', 'cashier', 'kitchen', 'chef', 'waiter', 'cleaner', 'delivery', 'helper'
  )),
  salary_type text not null default 'monthly' check (salary_type in ('monthly', 'daily', 'hourly')),
  base_salary numeric(12, 2) not null default 0 check (base_salary >= 0),
  phone text not null default '' check (char_length(phone) <= 20),
  joining_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists staff_profiles_outlet_id_idx on public.staff_profiles (outlet_id);
create index if not exists staff_profiles_profile_id_idx on public.staff_profiles (profile_id);

-- Backfill existing POS login users into staff_profiles (idempotent)
insert into public.staff_profiles (profile_id, outlet_id, full_name, role, salary_type, base_salary)
select
  p.id,
  coalesce(p.outlet_id, public.default_outlet_id()),
  coalesce(nullif(btrim(p.full_name), ''), 'Staff'),
  case when p.role in ('admin', 'manager', 'cashier', 'kitchen') then p.role else 'helper' end,
  'monthly',
  0
from public.profiles p
where coalesce(p.outlet_id, public.default_outlet_id()) is not null
on conflict (profile_id) do nothing;

alter table public.staff_profiles enable row level security;
revoke all on table public.staff_profiles from anon, authenticated;
grant select, insert, update on table public.staff_profiles to authenticated;

drop policy if exists "staff_profiles_read" on public.staff_profiles;
create policy "staff_profiles_read"
on public.staff_profiles for select to authenticated
using (
  profile_id = (select auth.uid())
  or (
    (select public.is_admin_or_manager())
    and (select public.can_access_outlet(outlet_id))
  )
);

drop policy if exists "staff_profiles_write" on public.staff_profiles;
create policy "staff_profiles_write"
on public.staff_profiles for insert to authenticated
with check (
  (select public.is_admin_or_manager())
  and (select public.can_access_outlet(outlet_id))
);

drop policy if exists "staff_profiles_update" on public.staff_profiles;
create policy "staff_profiles_update"
on public.staff_profiles for update to authenticated
using (
  (select public.is_admin_or_manager())
  and (select public.can_access_outlet(outlet_id))
)
with check (
  (select public.is_admin_or_manager())
  and (select public.can_access_outlet(outlet_id))
);

-- ============================================================================
-- 2. Attendance Logs
-- ============================================================================
create table if not exists public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_profiles (id) on delete cascade,
  outlet_id uuid not null references public.outlets (id) on delete restrict,
  date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  status text not null check (status in ('present', 'absent', 'half_day', 'leave')),
  check_in time,
  check_out time,
  notes text not null default '' check (char_length(notes) <= 200),
  marked_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staff_id, date)
);

create index if not exists attendance_logs_outlet_date_idx
  on public.attendance_logs (outlet_id, date desc);
create index if not exists attendance_logs_staff_date_idx
  on public.attendance_logs (staff_id, date desc);

alter table public.attendance_logs enable row level security;
revoke all on table public.attendance_logs from anon, authenticated;
grant select on table public.attendance_logs to authenticated;

drop policy if exists "attendance_logs_read" on public.attendance_logs;
create policy "attendance_logs_read"
on public.attendance_logs for select to authenticated
using (
  exists (
    select 1 from public.staff_profiles sp
    where sp.id = staff_id and sp.profile_id = (select auth.uid())
  )
  or (
    (select public.is_admin_or_manager())
    and (select public.can_access_outlet(outlet_id))
  )
);
-- Writes go exclusively through mark_attendance() RPC.

-- ============================================================================
-- 3. Payroll Records (linked optionally to expenses on payment)
-- ============================================================================
create table if not exists public.payroll_records (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_profiles (id) on delete cascade,
  outlet_id uuid not null references public.outlets (id) on delete restrict,
  month_year text not null check (month_year ~ '^[0-9]{4}-[0-9]{2}$'),
  working_days integer not null default 30 check (working_days between 1 and 31),
  present_days numeric(6, 2) not null default 0 check (present_days >= 0),
  half_days numeric(6, 2) not null default 0 check (half_days >= 0),
  hours_worked numeric(8, 2) not null default 0 check (hours_worked >= 0),
  gross_pay numeric(12, 2) not null default 0 check (gross_pay >= 0),
  deductions numeric(12, 2) not null default 0 check (deductions >= 0),
  advances numeric(12, 2) not null default 0 check (advances >= 0),
  net_pay numeric(12, 2) not null default 0 check (net_pay >= 0),
  status text not null default 'draft' check (status in ('draft', 'paid')),
  paid_at timestamptz,
  expense_id uuid references public.expenses (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  notes text not null default '' check (char_length(notes) <= 240),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staff_id, month_year)
);

create index if not exists payroll_records_outlet_month_idx
  on public.payroll_records (outlet_id, month_year desc);

alter table public.payroll_records enable row level security;
revoke all on table public.payroll_records from anon, authenticated;
grant select on table public.payroll_records to authenticated;

drop policy if exists "payroll_records_read" on public.payroll_records;
create policy "payroll_records_read"
on public.payroll_records for select to authenticated
using (
  exists (
    select 1 from public.staff_profiles sp
    where sp.id = staff_id and sp.profile_id = (select auth.uid())
  )
  or (
    (select public.is_admin_or_manager())
    and (select public.can_access_outlet(outlet_id))
  )
);
-- Writes go exclusively through payroll RPCs.

-- ============================================================================
-- 4. Stepwise-style Task Templates & Daily Tasks
-- ============================================================================
create table if not exists public.task_templates (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '' check (char_length(description) <= 400),
  category text not null check (category in ('opening', 'kitchen', 'cleaning', 'closing', 'inventory')),
  assigned_to uuid references public.staff_profiles (id) on delete set null,
  assigned_role text not null default '' check (char_length(assigned_role) <= 30),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists task_templates_outlet_idx on public.task_templates (outlet_id);

alter table public.task_templates enable row level security;
revoke all on table public.task_templates from anon, authenticated;
grant select, insert, update, delete on table public.task_templates to authenticated;

drop policy if exists "task_templates_admin_manager" on public.task_templates;
create policy "task_templates_admin_manager"
on public.task_templates for all to authenticated
using (
  (select public.is_admin_or_manager())
  and (select public.can_access_outlet(outlet_id))
)
with check (
  (select public.is_admin_or_manager())
  and (select public.can_access_outlet(outlet_id))
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  template_id uuid references public.task_templates (id) on delete set null,
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '' check (char_length(description) <= 400),
  category text not null check (category in ('opening', 'kitchen', 'cleaning', 'closing', 'inventory')),
  assigned_to uuid references public.staff_profiles (id) on delete set null,
  assigned_role text not null default '' check (char_length(assigned_role) <= 30),
  due_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  completed_by uuid references public.profiles (id) on delete set null,
  completed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists tasks_template_due_unique
  on public.tasks (outlet_id, template_id, due_date)
  where template_id is not null;

create index if not exists tasks_outlet_due_idx on public.tasks (outlet_id, due_date desc);
create index if not exists tasks_assigned_to_idx on public.tasks (assigned_to);

alter table public.tasks enable row level security;
revoke all on table public.tasks from anon, authenticated;
grant select, insert, delete on table public.tasks to authenticated;

drop policy if exists "tasks_read" on public.tasks;
create policy "tasks_read"
on public.tasks for select to authenticated
using (
  (select public.can_access_outlet(outlet_id))
  and (
    (select public.is_admin_or_manager())
    or exists (
      select 1 from public.staff_profiles sp
      where sp.id = assigned_to and sp.profile_id = (select auth.uid())
    )
    or (
      assigned_role <> ''
      and assigned_role = (select role from public.profiles where id = (select auth.uid()))
    )
    or (assigned_to is null and assigned_role = '')
  )
);

drop policy if exists "tasks_admin_manager_insert" on public.tasks;
create policy "tasks_admin_manager_insert"
on public.tasks for insert to authenticated
with check (
  (select public.is_admin_or_manager())
  and (select public.can_access_outlet(outlet_id))
);

drop policy if exists "tasks_admin_manager_delete" on public.tasks;
create policy "tasks_admin_manager_delete"
on public.tasks for delete to authenticated
using (
  (select public.is_admin_or_manager())
  and (select public.can_access_outlet(outlet_id))
);

-- Extend audit_logs CHECK constraints for HR / Payroll / Tasks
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
    'task_completed'
  ));

alter table public.audit_logs drop constraint if exists audit_logs_entity_type_check;
alter table public.audit_logs
  add constraint audit_logs_entity_type_check
  check (entity_type in (
    'order', 'bill', 'kot', 'settings', 'staff', 'inventory', 'recipe', 'expense',
    'hr', 'payroll', 'task'
  ));

-- ============================================================================
-- 5. SECURITY DEFINER RPCs: Attendance, Payroll (+ Expense Sync) & Tasks
-- ============================================================================
create or replace function public.mark_attendance(
  p_staff_id uuid,
  p_date date,
  p_status text,
  p_check_in time default null,
  p_check_out time default null,
  p_notes text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_staff public.staff_profiles;
  v_date date := coalesce(p_date, (now() at time zone 'Asia/Kolkata')::date);
  v_id uuid;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('present', 'absent', 'half_day', 'leave') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;

  select * into v_staff from public.staff_profiles where id = p_staff_id;
  if not found then raise exception 'staff_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_staff.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;

  insert into public.attendance_logs (
    staff_id, outlet_id, date, status, check_in, check_out, notes, marked_by
  ) values (
    p_staff_id, v_staff.outlet_id, v_date, p_status, p_check_in, p_check_out,
    btrim(coalesce(left(p_notes, 200), '')), v_uid
  )
  on conflict (staff_id, date) do update
    set status = excluded.status,
        check_in = excluded.check_in,
        check_out = excluded.check_out,
        notes = excluded.notes,
        marked_by = excluded.marked_by,
        updated_at = now()
  returning id into v_id;

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    'attendance_marked', 'hr', v_staff.outlet_id, v_uid, v_uid,
    v_staff.full_name || ' marked ' || p_status || ' on ' || v_date::text,
    jsonb_build_object('staff_id', p_staff_id, 'date', v_date, 'status', p_status)
  );

  return v_id;
end;
$$;

revoke all on function public.mark_attendance(uuid, date, text, time, time, text) from public, anon;
grant execute on function public.mark_attendance(uuid, date, text, time, time, text) to authenticated;

create or replace function public.generate_monthly_payroll(
  p_outlet_id uuid,
  p_month_year text,
  p_working_days integer default 30
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_working integer := greatest(1, least(31, coalesce(p_working_days, 30)));
  v_start date;
  v_end date;
  v_staff record;
  v_present numeric(6, 2);
  v_half numeric(6, 2);
  v_hours numeric(8, 2);
  v_gross numeric(12, 2);
  v_existing public.payroll_records;
  v_net numeric(12, 2);
  v_count integer := 0;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_outlet_id is null or not public.can_access_outlet(p_outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_month_year is null or p_month_year !~ '^[0-9]{4}-[0-9]{2}$' then
    raise exception 'invalid_month' using errcode = '22023';
  end if;

  v_start := to_date(p_month_year || '-01', 'YYYY-MM-DD');
  v_end := (v_start + interval '1 month' - interval '1 day')::date;

  for v_staff in
    select * from public.staff_profiles
    where outlet_id = p_outlet_id and is_active = true
  loop
    select * into v_existing from public.payroll_records
    where staff_id = v_staff.id and month_year = p_month_year for update;

    -- Do not overwrite already paid payroll records
    if found and v_existing.status = 'paid' then
      continue;
    end if;

    select
      coalesce(sum(case when status = 'present' then 1 else 0 end), 0)::numeric(6, 2),
      coalesce(sum(case when status = 'half_day' then 1 else 0 end), 0)::numeric(6, 2),
      coalesce(sum(
        case
          when status in ('present', 'half_day') and check_in is not null and check_out is not null and check_out > check_in
            then extract(epoch from (check_out - check_in)) / 3600.0
          when status = 'present' then 8
          when status = 'half_day' then 4
          else 0
        end
      ), 0)::numeric(8, 2)
    into v_present, v_half, v_hours
    from public.attendance_logs
    where staff_id = v_staff.id
      and outlet_id = p_outlet_id
      and date >= v_start and date <= v_end;

    if v_staff.salary_type = 'monthly' then
      v_gross := round((v_staff.base_salary / v_working) * (v_present + (v_half * 0.5)), 2);
    elsif v_staff.salary_type = 'daily' then
      v_gross := round(v_staff.base_salary * (v_present + (v_half * 0.5)), 2);
    else
      v_gross := round(v_staff.base_salary * v_hours, 2);
    end if;

    if v_existing.id is not null then
      v_net := greatest(0, round(v_gross - v_existing.deductions - v_existing.advances, 2));
      update public.payroll_records
      set working_days = v_working, present_days = v_present, half_days = v_half,
          hours_worked = v_hours, gross_pay = v_gross, net_pay = v_net, updated_at = now()
      where id = v_existing.id;
    else
      insert into public.payroll_records (
        staff_id, outlet_id, month_year, working_days,
        present_days, half_days, hours_worked, gross_pay, deductions, advances, net_pay, status
      ) values (
        v_staff.id, p_outlet_id, p_month_year, v_working,
        v_present, v_half, v_hours, v_gross, 0, 0, v_gross, 'draft'
      );
    end if;
    v_count := v_count + 1;
  end loop;

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    'payroll_saved', 'payroll', p_outlet_id, v_uid, v_uid,
    'Generated payroll for ' || p_month_year || ' (' || v_count::text || ' staff)',
    jsonb_build_object('month_year', p_month_year, 'working_days', v_working, 'count', v_count)
  );

  return v_count;
end;
$$;

revoke all on function public.generate_monthly_payroll(uuid, text, integer) from public, anon;
grant execute on function public.generate_monthly_payroll(uuid, text, integer) to authenticated;

create or replace function public.update_payroll_adjustments(
  p_payroll_id uuid,
  p_deductions numeric,
  p_advances numeric,
  p_notes text default ''
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_pr public.payroll_records;
  v_ded numeric(12, 2) := round(greatest(0, coalesce(p_deductions, 0)), 2);
  v_adv numeric(12, 2) := round(greatest(0, coalesce(p_advances, 0)), 2);
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into v_pr from public.payroll_records where id = p_payroll_id for update;
  if not found then raise exception 'payroll_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_pr.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_pr.status = 'paid' then raise exception 'already_paid' using errcode = '22023'; end if;

  update public.payroll_records
  set deductions = v_ded,
      advances = v_adv,
      net_pay = greatest(0, round(v_pr.gross_pay - v_ded - v_adv, 2)),
      notes = btrim(coalesce(left(p_notes, 240), '')),
      updated_at = now()
  where id = p_payroll_id;

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    'payroll_saved', 'payroll', v_pr.outlet_id, v_uid, v_uid,
    'Updated payroll deductions/advances for ' || v_pr.month_year,
    jsonb_build_object('payroll_id', p_payroll_id, 'deductions', v_ded, 'advances', v_adv)
  );
end;
$$;

revoke all on function public.update_payroll_adjustments(uuid, numeric, numeric, text) from public, anon;
grant execute on function public.update_payroll_adjustments(uuid, numeric, numeric, text) to authenticated;

create or replace function public.mark_payroll_paid(
  p_payroll_id uuid,
  p_sync_expense boolean default true,
  p_payment_mode text default 'bank_transfer'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_pr public.payroll_records;
  v_staff_name text;
  v_expense_id uuid := null;
  v_mode text := case when p_payment_mode in ('cash', 'upi', 'card', 'bank_transfer') then p_payment_mode else 'bank_transfer' end;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into v_pr from public.payroll_records where id = p_payroll_id for update;
  if not found then raise exception 'payroll_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_pr.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_pr.status = 'paid' then return v_pr.expense_id; end if;

  select full_name into v_staff_name from public.staff_profiles where id = v_pr.staff_id;

  -- Optional idempotent sync directly into Step 5 expenses under 'salary'
  if coalesce(p_sync_expense, true) and v_pr.expense_id is null and v_pr.net_pay > 0 then
    insert into public.expenses (
      outlet_id, category, amount, gst_amount, payment_mode,
      vendor_name, receipt_ref, notes, recorded_by, expense_date
    ) values (
      v_pr.outlet_id, 'salary', v_pr.net_pay, 0, v_mode,
      left(coalesce(v_staff_name, 'Staff'), 100),
      'PAY-' || v_pr.month_year,
      left('Salary paid for ' || v_pr.month_year || coalesce(' · ' || nullif(v_pr.notes, ''), ''), 300),
      v_uid,
      (now() at time zone 'Asia/Kolkata')::date
    ) returning id into v_expense_id;
  end if;

  update public.payroll_records
  set status = 'paid',
      paid_at = now(),
      approved_by = v_uid,
      expense_id = coalesce(v_expense_id, expense_id),
      updated_at = now()
  where id = p_payroll_id;

  insert into public.audit_logs (
    action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
  ) values (
    'payroll_paid', 'payroll', v_pr.outlet_id, v_uid, v_uid,
    'Paid salary to ' || coalesce(v_staff_name, 'Staff') || ' for ' || v_pr.month_year,
    jsonb_build_object('payroll_id', p_payroll_id, 'net_pay', v_pr.net_pay, 'expense_id', v_expense_id, 'payment_mode', v_mode)
  );

  return v_expense_id;
end;
$$;

revoke all on function public.mark_payroll_paid(uuid, boolean, text) from public, anon;
grant execute on function public.mark_payroll_paid(uuid, boolean, text) to authenticated;

create or replace function public.generate_daily_tasks_from_templates(
  p_outlet_id uuid,
  p_due_date date default null
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_due date := coalesce(p_due_date, (now() at time zone 'Asia/Kolkata')::date);
  v_inserted integer := 0;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if not public.is_admin_or_manager() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_outlet_id is null or not public.can_access_outlet(p_outlet_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with ins as (
    insert into public.tasks (
      outlet_id, template_id, title, description, category,
      assigned_to, assigned_role, due_date, priority, status, created_by
    )
    select
      tt.outlet_id, tt.id, tt.title, tt.description, tt.category,
      tt.assigned_to, tt.assigned_role, v_due, tt.priority, 'pending', v_uid
    from public.task_templates tt
    where tt.outlet_id = p_outlet_id and tt.is_active = true
    on conflict (outlet_id, template_id, due_date) where template_id is not null do nothing
    returning id
  )
  select count(*)::integer into v_inserted from ins;

  return v_inserted;
end;
$$;

revoke all on function public.generate_daily_tasks_from_templates(uuid, date) from public, anon;
grant execute on function public.generate_daily_tasks_from_templates(uuid, date) to authenticated;

create or replace function public.update_task_status(
  p_task_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_task public.tasks;
  v_role text;
  v_allowed boolean := false;
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if p_status not in ('pending', 'in_progress', 'completed') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;

  select * into v_task from public.tasks where id = p_task_id for update;
  if not found then raise exception 'task_not_found' using errcode = 'P0002'; end if;
  if not public.can_access_outlet(v_task.outlet_id) then raise exception 'forbidden' using errcode = '42501'; end if;

  select role into v_role from public.profiles where id = v_uid;

  v_allowed := public.is_admin_or_manager()
    or exists (select 1 from public.staff_profiles sp where sp.id = v_task.assigned_to and sp.profile_id = v_uid)
    or (v_task.assigned_role <> '' and v_task.assigned_role = v_role)
    or (v_task.assigned_to is null and v_task.assigned_role = '');

  if not v_allowed then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.tasks
  set status = p_status,
      completed_by = case when p_status = 'completed' then v_uid else null end,
      completed_at = case when p_status = 'completed' then now() else null end,
      updated_at = now()
  where id = p_task_id;

  if p_status = 'completed' then
    insert into public.audit_logs (
      action, entity_type, outlet_id, performed_by, approved_by, reason, metadata
    ) values (
      'task_completed', 'task', v_task.outlet_id, v_uid, v_uid,
      'Completed task: ' || v_task.title,
      jsonb_build_object('task_id', p_task_id, 'category', v_task.category, 'due_date', v_task.due_date)
    );
  end if;
end;
$$;

revoke all on function public.update_task_status(uuid, text) from public, anon;
grant execute on function public.update_task_status(uuid, text) to authenticated;
