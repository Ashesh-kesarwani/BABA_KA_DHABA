import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { getIndiaTodayDate, isIsoDate } from '@/lib/accounting'
import {
  ATTENDANCE_BADGES,
  ATTENDANCE_LABELS,
  ATTENDANCE_STATUSES,
  SALARY_TYPES,
  STAFF_ROLES,
  STAFF_ROLE_LABELS,
  getIndiaMonthYear,
  isMonthYear,
  type AttendanceStatus,
  type StaffRole,
} from '@/lib/hr'
import { resolveActiveOutlet } from '@/lib/outlet'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { cardClass, ghostButtonClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'
import { markAttendanceAction, saveStaffProfileAction } from './actions'

export const metadata: Metadata = { title: 'Attendance & Staff' }

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const NOTICES: Record<string, string> = {
  'staff-added': 'Staff profile added.',
  'staff-updated': 'Staff profile updated.',
  attendance: 'Attendance saved and logged in audit trail.',
}

type StaffRow = {
  id: string
  profile_id: string | null
  full_name: string
  role: StaffRole
  salary_type: string
  base_salary: number | string
  phone: string
  joining_date: string
  is_active: boolean
}

type AttendanceRow = {
  id: string
  staff_id: string
  date: string
  status: AttendanceStatus
  check_in: string | null
  check_out: string | null
  notes: string
}

export default async function StaffOpsPage({
  searchParams,
}: {
  searchParams: Promise<{
    month?: string
    date?: string
    staff_id?: string
    notice?: string
    error?: string
  }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { supabase, profile } = session
  const isPriv = isAdminOrManagerRole(profile.role)
  const outletCtx = await resolveActiveOutlet(session)
  const query = await searchParams
  const today = getIndiaTodayDate()
  const month = typeof query.month === 'string' && isMonthYear(query.month) ? query.month : getIndiaMonthYear()
  const activeDate = typeof query.date === 'string' && isIsoDate(query.date) ? query.date : today
  const staffFilter = typeof query.staff_id === 'string' ? query.staff_id : ''

  const monthStart = `${month}-01`
  const nextMonthDate = new Date(`${monthStart}T00:00:00Z`)
  nextMonthDate.setUTCMonth(nextMonthDate.getUTCMonth() + 1)
  nextMonthDate.setUTCDate(0)
  const monthEnd = nextMonthDate.toISOString().slice(0, 10)

  let staffQ = supabase
    .from('staff_profiles')
    .select('id, profile_id, full_name, role, salary_type, base_salary, phone, joining_date, is_active')
    .order('full_name')
  let attQ = supabase
    .from('attendance_logs')
    .select('id, staff_id, date, status, check_in, check_out, notes')
    .gte('date', monthStart)
    .lte('date', monthEnd)
    .order('date', { ascending: false })

  if (outletCtx.activeOutletId) {
    staffQ = staffQ.eq('outlet_id', outletCtx.activeOutletId)
    attQ = attQ.eq('outlet_id', outletCtx.activeOutletId)
  }
  if (!isPriv) {
    staffQ = staffQ.eq('profile_id', profile.id)
  } else if (staffFilter) {
    attQ = attQ.eq('staff_id', staffFilter)
  }

  const [staffRes, attRes] = await Promise.all([staffQ, attQ])
  const missingMigration = isMissingSchemaError(staffRes.error) || isMissingSchemaError(attRes.error)
  const staff = missingMigration ? [] : ((staffRes.data ?? []) as StaffRow[])
  const logs = missingMigration ? [] : ((attRes.data ?? []) as AttendanceRow[])

  const todayMap = new Map<string, AttendanceRow>()
  for (const log of logs) {
    if (log.date === activeDate) todayMap.set(log.staff_id, log)
  }

  const countsByStaff = new Map<string, { present: number; absent: number; half_day: number; leave: number }>()
  for (const log of logs) {
    const c = countsByStaff.get(log.staff_id) ?? { present: 0, absent: 0, half_day: 0, leave: 0 }
    c[log.status] += 1
    countsByStaff.set(log.staff_id, c)
  }

  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            HR &amp; Attendance · {outletCtx.activeOutletName}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
            {isPriv ? 'Staff & attendance' : 'My attendance'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/65">
            {isPriv
              ? 'Manage outlet staff profiles, mark daily shifts, and track monthly attendance totals.'
              : 'Read-only view of your attendance records for your assigned outlet.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/staff-ops/payroll?month=${month}`} className={primaryButtonClass}>
            {isPriv ? 'Monthly Payroll →' : 'My Payslips →'}
          </Link>
          <Link href="/tasks" className={ghostButtonClass}>
            Daily Tasks
          </Link>
        </div>
      </header>

      {missingMigration && (
        <div className="mb-6 rounded-2xl border border-ember/30 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          Run <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">supabase/migrations/20261231050000_hr_payroll_tasks.sql</code> in Supabase SQL Editor.
        </div>
      )}
      {notice && (
        <p role="status" className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss">
          {notice}
        </p>
      )}
      {query.error && (
        <p role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          Could not save. Please check inputs and try again.
        </p>
      )}

      {/* Filters */}
      <form method="get" className={`${cardClass} mb-6 flex flex-wrap items-end gap-3`}>
        <div>
          <label htmlFor="att-month" className={labelClass}>Month</label>
          <input id="att-month" name="month" type="month" defaultValue={month} className={`mt-1.5 ${inputClass}`} />
        </div>
        {isPriv && (
          <>
            <div>
              <label htmlFor="att-date" className={labelClass}>Mark Date</label>
              <input id="att-date" name="date" type="date" defaultValue={activeDate} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="att-staff" className={labelClass}>Filter Staff</label>
              <select id="att-staff" name="staff_id" defaultValue={staffFilter} className={`mt-1.5 ${inputClass}`}>
                <option value="">All Staff</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.full_name}</option>
                ))}
              </select>
            </div>
          </>
        )}
        <button type="submit" className={primaryButtonClass}>Apply</button>
      </form>

      {/* Admin/Manager Daily Attendance Marking */}
      {isPriv && (
        <section className={`${cardClass} mb-8`}>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Attendance Sheet — {activeDate}
          </h2>
          {staff.length === 0 ? (
            <p className="mt-4 text-sm text-ink/55">No staff profiles for this outlet yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-ink/10">
              {staff.filter((s) => s.is_active).map((member) => {
                const existing = todayMap.get(member.id)
                const totals = countsByStaff.get(member.id) ?? { present: 0, absent: 0, half_day: 0, leave: 0 }
                return (
                  <div key={member.id} className="py-4">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-ink">
                          {member.full_name}{' '}
                          <span className="ml-1 rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold uppercase text-ember">
                            {STAFF_ROLE_LABELS[member.role] ?? member.role}
                          </span>
                        </p>
                        <p className="text-xs text-ink/55">
                          {member.salary_type} · {money.format(Number(member.base_salary))}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                        <span className="rounded-full bg-moss/12 px-2.5 py-0.5 text-moss">P: {totals.present}</span>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">H: {totals.half_day}</span>
                        <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-red-700">A: {totals.absent}</span>
                        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-800">L: {totals.leave}</span>
                      </div>
                    </div>

                    <form action={markAttendanceAction} className="grid gap-2 sm:grid-cols-[140px_120px_120px_1fr_auto] sm:items-center">
                      <input type="hidden" name="staff_id" value={member.id} />
                      <input type="hidden" name="date" value={activeDate} />
                      <input type="hidden" name="month" value={month} />
                      <select name="status" defaultValue={existing?.status ?? 'present'} className={`${inputClass} py-1.5 text-xs`}>
                        {ATTENDANCE_STATUSES.map((st) => (
                          <option key={st} value={st}>{ATTENDANCE_LABELS[st]}</option>
                        ))}
                      </select>
                      <input name="check_in" type="time" defaultValue={existing?.check_in?.slice(0, 5) ?? '09:00'} className={`${inputClass} py-1.5 text-xs`} />
                      <input name="check_out" type="time" defaultValue={existing?.check_out?.slice(0, 5) ?? '18:00'} className={`${inputClass} py-1.5 text-xs`} />
                      <input name="notes" type="text" maxLength={200} defaultValue={existing?.notes ?? ''} placeholder="Note (optional)" className={`${inputClass} py-1.5 text-xs`} />
                      <button type="submit" className={`${primaryButtonClass} py-1.5 text-xs`}>
                        {existing ? 'Update' : 'Mark'}
                      </button>
                    </form>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* Monthly Attendance History */}
      <section className={`${cardClass} mb-8`}>
        <h2 className="font-serif text-2xl font-semibold text-ink">
          Monthly Logs ({month})
        </h2>
        {logs.length === 0 ? (
          <p className="mt-4 text-sm text-ink/55">No attendance logs marked for this month yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-ink/12 text-left text-[11px] uppercase tracking-wider text-ink/55">
                  <th className="py-2 pr-3 font-bold">Date</th>
                  <th className="py-2 pr-3 font-bold">Staff</th>
                  <th className="py-2 pr-3 font-bold">Status</th>
                  <th className="py-2 pr-3 font-bold">In / Out</th>
                  <th className="py-2 font-bold">Notes</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const member = staff.find((s) => s.id === log.staff_id)
                  return (
                    <tr key={log.id} className="border-b border-dashed border-ink/10 last:border-0">
                      <td className="py-2.5 pr-3 font-mono text-xs">{log.date}</td>
                      <td className="py-2.5 pr-3 text-xs font-semibold text-ink">{member?.full_name ?? 'Staff'}</td>
                      <td className="py-2.5 pr-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${ATTENDANCE_BADGES[log.status]}`}>
                          {ATTENDANCE_LABELS[log.status]}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-ink/65">
                        {log.check_in ? log.check_in.slice(0, 5) : '—'} / {log.check_out ? log.check_out.slice(0, 5) : '—'}
                      </td>
                      <td className="py-2.5 text-xs text-ink/60">{log.notes || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Staff Directory: edit / activate / deactivate existing staff profiles */}
      {isPriv && !missingMigration && staff.length > 0 && (
        <section className={`${cardClass} mb-8`}>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Manage Staff Profiles ({staff.length})
          </h2>
          <p className="mt-1 text-xs text-ink/60">
            Edit salary, role, phone, or deactivate staff who have left.
          </p>
          <div className="mt-4 divide-y divide-ink/10">
            {staff.map((member) => (
              <details key={member.id} className="group py-3">
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <span className={`font-semibold ${member.is_active ? 'text-ink' : 'text-ink/45 line-through'}`}>
                      {member.full_name}
                    </span>
                    <span className="ml-2 rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold uppercase text-ember">
                      {STAFF_ROLE_LABELS[member.role] ?? member.role}
                    </span>
                    {!member.is_active && (
                      <span className="ml-1.5 rounded-full bg-ink/10 px-2 py-0.5 text-[10px] font-bold uppercase text-ink/55">
                        Inactive
                      </span>
                    )}
                    {member.profile_id && (
                      <span className="ml-1.5 rounded-full bg-moss/12 px-2 py-0.5 text-[10px] font-bold uppercase text-moss">
                        POS Login
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-ink/55 group-open:text-ember">
                    {member.salary_type} · {money.format(Number(member.base_salary))} · Edit
                  </span>
                </summary>
                <form action={saveStaffProfileAction} className="mt-3 grid gap-2.5 rounded-xl bg-cream/45 p-3 sm:grid-cols-2 lg:grid-cols-3">
                  <input type="hidden" name="id" value={member.id} />
                  <div>
                    <label className={labelClass}>Full Name</label>
                    <input name="full_name" required maxLength={100} defaultValue={member.full_name} className={`mt-1 ${inputClass} py-1.5 text-xs`} />
                  </div>
                  <div>
                    <label className={labelClass}>Role</label>
                    <select name="role" defaultValue={member.role} className={`mt-1 ${inputClass} py-1.5 text-xs`}>
                      {STAFF_ROLES.map((r) => (
                        <option key={r} value={r}>{STAFF_ROLE_LABELS[r]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Salary Type</label>
                    <select name="salary_type" defaultValue={member.salary_type} className={`mt-1 ${inputClass} py-1.5 text-xs`}>
                      {SALARY_TYPES.map((t) => (
                        <option key={t} value={t}>{t.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Base Salary / Rate (₹)</label>
                    <input name="base_salary" type="number" step="0.01" min="0" required defaultValue={Number(member.base_salary)} className={`mt-1 ${inputClass} py-1.5 text-xs`} />
                  </div>
                  <div>
                    <label className={labelClass}>Phone</label>
                    <input name="phone" maxLength={20} defaultValue={member.phone} className={`mt-1 ${inputClass} py-1.5 text-xs`} />
                  </div>
                  <div>
                    <label className={labelClass}>Status</label>
                    <select name="is_active" defaultValue={member.is_active ? 'true' : 'false'} className={`mt-1 ${inputClass} py-1.5 text-xs`}>
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </select>
                  </div>
                  <button type="submit" className={`sm:col-span-2 lg:col-span-3 ${primaryButtonClass} py-2 text-xs`}>
                    Save Changes
                  </button>
                </form>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* Add non-login / edit staff profile (Admin/Manager) */}
      {isPriv && !missingMigration && (
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Add Staff Profile</h2>
          <p className="mt-1 text-xs text-ink/60">
            Add cooks, waiters, cleaners, or delivery staff (even without a POS login) for attendance and payroll.
          </p>
          <form action={saveStaffProfileAction} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="sp-name" className={labelClass}>Full Name</label>
              <input id="sp-name" name="full_name" required maxLength={100} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="sp-role" className={labelClass}>Role</label>
              <select id="sp-role" name="role" defaultValue="chef" className={`mt-1.5 ${inputClass}`}>
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>{STAFF_ROLE_LABELS[r]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sp-saltype" className={labelClass}>Salary Type</label>
              <select id="sp-saltype" name="salary_type" defaultValue="monthly" className={`mt-1.5 ${inputClass}`}>
                {SALARY_TYPES.map((t) => (
                  <option key={t} value={t}>{t.toUpperCase()}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sp-base" className={labelClass}>Base Salary / Rate (₹)</label>
              <input id="sp-base" name="base_salary" type="number" step="0.01" min="0" required className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="sp-phone" className={labelClass}>Phone</label>
              <input id="sp-phone" name="phone" maxLength={20} className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="sp-join" className={labelClass}>Joining Date</label>
              <input id="sp-join" name="joining_date" type="date" defaultValue={today} className={`mt-1.5 ${inputClass}`} />
            </div>
            <button type="submit" className={`sm:col-span-2 lg:col-span-3 ${primaryButtonClass}`}>
              Save Staff Profile
            </button>
          </form>
        </section>
      )}
    </>
  )
}
