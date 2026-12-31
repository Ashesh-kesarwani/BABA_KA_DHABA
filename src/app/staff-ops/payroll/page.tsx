import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { EXPENSE_PAYMENT_LABELS, EXPENSE_PAYMENT_MODES } from '@/lib/accounting'
import { STAFF_ROLE_LABELS, getIndiaMonthYear, isMonthYear, type StaffRole } from '@/lib/hr'
import { resolveActiveOutlet } from '@/lib/outlet'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { cardClass, ghostButtonClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'
import { adjustPayrollAction, generatePayrollAction, payPayrollAction } from '../actions'

export const metadata: Metadata = { title: 'Payroll' }

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const NOTICES: Record<string, string> = {
  generated: 'Monthly payroll calculated from attendance logs.',
  updated: 'Deductions and advances saved.',
  paid: 'Salary marked as paid (and synced to Expenses if selected).',
}

type StaffRef = { id: string; full_name: string; role: StaffRole; salary_type: string; base_salary: number | string }
type PayrollRow = {
  id: string
  staff_id: string
  month_year: string
  working_days: number
  present_days: number | string
  half_days: number | string
  hours_worked: number | string
  gross_pay: number | string
  deductions: number | string
  advances: number | string
  net_pay: number | string
  status: 'draft' | 'paid'
  paid_at: string | null
  expense_id: string | null
  notes: string
}

export default async function PayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; notice?: string; error?: string }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { supabase, profile } = session
  const isPriv = isAdminOrManagerRole(profile.role)
  const outletCtx = await resolveActiveOutlet(session)
  const query = await searchParams
  const month = typeof query.month === 'string' && isMonthYear(query.month) ? query.month : getIndiaMonthYear()

  let staffQ = supabase.from('staff_profiles').select('id, full_name, role, salary_type, base_salary')
  let payQ = supabase.from('payroll_records').select('*').eq('month_year', month).order('created_at')
  if (outletCtx.activeOutletId) {
    staffQ = staffQ.eq('outlet_id', outletCtx.activeOutletId)
    payQ = payQ.eq('outlet_id', outletCtx.activeOutletId)
  }
  if (!isPriv) {
    staffQ = staffQ.eq('profile_id', profile.id)
  }

  const [staffRes, payRes] = await Promise.all([staffQ, payQ])
  const missingMigration = isMissingSchemaError(payRes.error) || isMissingSchemaError(staffRes.error)
  const staffMap = new Map(((staffRes.data ?? []) as StaffRef[]).map((s) => [s.id, s]))
  const records = missingMigration ? [] : ((payRes.data ?? []) as PayrollRow[])
  const totalNet = records.reduce((sum, r) => sum + Number(r.net_pay), 0)
  const paidNet = records.filter((r) => r.status === 'paid').reduce((sum, r) => sum + Number(r.net_pay), 0)

  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Payroll · {outletCtx.activeOutletName}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
            {isPriv ? 'Monthly payroll' : 'My payslips'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/65">
            {isPriv
              ? 'Auto-calculate monthly salaries from attendance logs, manage advances/deductions, and sync paid salaries straight to /accounting.'
              : 'Read-only view of your generated and paid payslips.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/staff-ops?month=${month}`} className={ghostButtonClass}>
            ← Attendance
          </Link>
          {isPriv && (
            <Link href="/accounting" className={ghostButtonClass}>
              Expenses &amp; Daybook →
            </Link>
          )}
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
          Could not update payroll. Please check inputs and try again.
        </p>
      )}

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto]">
        <form method="get" className={`${cardClass} flex flex-wrap items-end gap-3`}>
          <div>
            <label htmlFor="pr-month" className={labelClass}>Month</label>
            <input id="pr-month" name="month" type="month" defaultValue={month} className={`mt-1.5 ${inputClass}`} />
          </div>
          <button type="submit" className={ghostButtonClass}>View Month</button>
        </form>

        {isPriv && !missingMigration && (
          <form action={generatePayrollAction} className={`${cardClass} flex flex-wrap items-end gap-3`}>
            <input type="hidden" name="month_year" value={month} />
            <div>
              <label htmlFor="pr-days" className={labelClass}>Working Days</label>
              <input id="pr-days" name="working_days" type="number" min="1" max="31" defaultValue="30" className={`mt-1.5 w-24 ${inputClass}`} />
            </div>
            <button type="submit" className={primaryButtonClass}>
              Auto-Calculate Payroll
            </button>
          </form>
        )}
      </div>

      {isPriv && (
        <section className="mb-6 grid gap-4 sm:grid-cols-2">
          <div className={cardClass}>
            <p className={labelClass}>Total Net Payroll ({month})</p>
            <p className="mt-2 font-serif text-3xl font-semibold text-ink">{money.format(totalNet)}</p>
          </div>
          <div className={cardClass}>
            <p className={labelClass}>Paid Out</p>
            <p className="mt-2 font-serif text-3xl font-semibold text-moss">{money.format(paidNet)}</p>
          </div>
        </section>
      )}

      <section className={cardClass}>
        <h2 className="font-serif text-2xl font-semibold text-ink">
          Payroll Records ({records.length})
        </h2>
        {records.length === 0 ? (
          <p className="mt-4 text-sm text-ink/55">
            No payroll records for {month} yet.{isPriv ? ' Click Auto-Calculate Payroll above.' : ''}
          </p>
        ) : (
          <div className="mt-4 divide-y divide-ink/10">
            {records.map((rec) => {
              const member = staffMap.get(rec.staff_id)
              const isPaid = rec.status === 'paid'
              return (
                <div key={rec.id} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink">{member?.full_name ?? 'Staff'}</p>
                        <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold uppercase text-ember">
                          {member ? STAFF_ROLE_LABELS[member.role] ?? member.role : 'Staff'}
                        </span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${isPaid ? 'bg-moss/12 text-moss' : 'bg-amber-100 text-amber-800'}`}>
                          {isPaid ? 'Paid' : 'Draft'}
                        </span>
                        {rec.expense_id && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-800">
                            Synced to Expenses
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-ink/60">
                        Present: {rec.present_days} · Half: {rec.half_days} · Hours: {rec.hours_worked} · Gross: {money.format(Number(rec.gross_pay))}
                      </p>
                      <p className="mt-0.5 text-xs text-ink/55">
                        Advances: −{money.format(Number(rec.advances))} · Deductions: −{money.format(Number(rec.deductions))}
                        {rec.notes ? ` · ${rec.notes}` : ''}
                      </p>
                    </div>
                    <p className="font-serif text-2xl font-semibold text-ink">
                      {money.format(Number(rec.net_pay))}
                    </p>
                  </div>

                  {isPriv && !isPaid && (
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <details className="w-full sm:w-auto">
                        <summary className="cursor-pointer text-xs font-bold text-ember hover:underline">
                          Edit advances / deductions
                        </summary>
                        <form action={adjustPayrollAction} className="mt-2 grid gap-2 rounded-xl border border-ink/10 bg-cream/35 p-3 sm:grid-cols-4">
                          <input type="hidden" name="payroll_id" value={rec.id} />
                          <input type="hidden" name="month_year" value={month} />
                          <input name="advances" type="number" step="0.01" min="0" defaultValue={Number(rec.advances)} placeholder="Advances ₹" className={`${inputClass} py-1.5 text-xs`} />
                          <input name="deductions" type="number" step="0.01" min="0" defaultValue={Number(rec.deductions)} placeholder="Deductions ₹" className={`${inputClass} py-1.5 text-xs`} />
                          <input name="notes" type="text" maxLength={240} defaultValue={rec.notes} placeholder="Notes" className={`${inputClass} py-1.5 text-xs`} />
                          <button type="submit" className={`${ghostButtonClass} py-1.5 text-xs`}>Save</button>
                        </form>
                      </details>

                      <form action={payPayrollAction} className="flex flex-wrap items-center gap-2 rounded-xl border border-moss/20 bg-moss/5 px-3 py-2">
                        <input type="hidden" name="payroll_id" value={rec.id} />
                        <input type="hidden" name="month_year" value={month} />
                        <select name="payment_mode" defaultValue="bank_transfer" className="rounded-lg border border-ink/15 bg-white px-2 py-1 text-xs font-semibold">
                          {EXPENSE_PAYMENT_MODES.map((m) => (
                            <option key={m} value={m}>{EXPENSE_PAYMENT_LABELS[m]}</option>
                          ))}
                        </select>
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                          <input type="checkbox" name="sync_expense" defaultChecked className="accent-moss" />
                          Log in Expenses
                        </label>
                        <button type="submit" className={`${primaryButtonClass} px-3 py-1.5 text-xs`}>
                          Mark Paid
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}
