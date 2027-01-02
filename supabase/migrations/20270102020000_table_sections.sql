-- ============================================================================
-- BABA KA DHABA: Petpooja-Parity Upgrade #4 — Table Floor Sections & Seats
-- Run AFTER 20270102010000_shifts_z_report.sql.
-- 100% idempotent & safe to re-run in Supabase SQL Editor.
-- ============================================================================

alter table public.tables
  add column if not exists section text not null default 'Main Hall',
  add column if not exists seats integer not null default 4;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tables_seats_check' and conrelid = 'public.tables'::regclass
  ) then
    alter table public.tables
      add constraint tables_seats_check check (seats between 1 and 30);
  end if;
end
$$;
