import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_PAYMENT_LABELS,
  EXPENSE_PAYMENT_MODES,
  getIndiaTodayDate,
  isExpenseCategory,
  isIsoDate,
  shiftIsoDate,
  type ExpenseCategory,
  type ExpensePaymentMode,
} from '@/lib/accounting'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import {
  cardClass,
  dangerButtonClass,
  ghostButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from '@/app/menu/styles'
import { archiveExpenseAction, saveExpenseAction } from './actions'

export const metadata: Metadata = { title: 'Accounting & Expenses' }

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const NOTICES: Record<string, string> = {
  saved: 'Expense recorded and logged in audit trail.',
  updated: 'Expense updated and logged in audit trail.',
  archived: 'Expense archived and excluded from daybook & GST totals.',
}

const ERRORS: Record<string, string> = {
  invalid: 'Check amount (> 0), GST amount (≤ amount), category, payment mode, and date.',
  save: 'Could not save expense. Make sure Step 5 SQL migration has been run.',
}

type ExpenseRow = {
  id: string
  category: ExpenseCategory
  amount: number | string
  gst_amount: number | string
  payment_mode: ExpensePaymentMode
  vendor_name: string
  receipt_ref: string
  notes: string
  expense_date: string
}

type ReconciliationSummary = {
  summary: {
    total_bills: number
    total_sales: number
    output_gst: number
    total_expenses: number
    input_gst_total: number
    net_gst_payable: number
    net_cash_profit: number
  }
  expense_categories: { category: ExpenseCategory; count: number; amount: number; gst_amount: number }[]
  daily_ledger: {
    date: string
    sales: number
    output_gst: number
    expenses: number
    input_gst: number
    net_cash: number
  }[]
}

export default async function AccountingPage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string
    to?: string
    category?: string
    notice?: string
    error?: string
  }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (!isAdminOrManagerRole(session.profile.role)) redirect('/dashboard')

  const { supabase } = session
  const outletCtx = await resolveActiveOutlet(session)
  const query = await searchParams
  const today = getIndiaTodayDate()
  const from = typeof query.from === 'string' && isIsoDate(query.from) ? query.from : shiftIsoDate(today, -29)
  const to = typeof query.to === 'string' && isIsoDate(query.to) ? query.to : today
  const catFilter =
    typeof query.category === 'string' && isExpenseCategory(query.category) ? query.category : 'all'

  let expQuery = supabase
    .from('expenses')
    .select('id, category, amount, gst_amount, payment_mode, vendor_name, receipt_ref, notes, expense_date')
    .eq('is_deleted', false)
    .gte('expense_date', from)
    .lte('expense_date', to)
    .order('expense_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (outletCtx.activeOutletId) expQuery = expQuery.eq('outlet_id', outletCtx.activeOutletId)
  if (catFilter !== 'all') expQuery = expQuery.eq('category', catFilter)

  const [expRes, reconRes] = await Promise.all([
    expQuery,
    from <= to
      ? supabase.rpc('get_gst_reconciliation', {
          p_from: from,
          p_to: to,
          p_outlet_id: outletCtx.activeOutletId,
        })
      : Promise.resolve({ data: null, error: null }),
  ])

  const missingMigration = isMissingSchemaError(expRes.error) || isMissingSchemaError(reconRes.error)
  const expenses = missingMigration ? [] : ((expRes.data ?? []) as ExpenseRow[])
  const recon = reconRes.error ? null : ((reconRes.data ?? null) as ReconciliationSummary | null)
  const summary = recon?.summary
  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined
  const errorMsg = typeof query.error === 'string' ? ERRORS[query.error] : undefined

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Accounting · {outletCtx.activeOutletName}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
            Expenses &amp; daybook
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/65">
            Track daily/monthly outlet expenses, cash flow, and net profit excluding voided orders.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/accounting/gst?from=${from}&to=${to}`} className={primaryButtonClass}>
            GST Reconciliation →
          </Link>
          {!missingMigration && from <= to && (
            <a
              href={`/accounting/export?type=ledger&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}
              className={ghostButtonClass}
            >
              Export Ledger CSV
            </a>
          )}
        </div>
      </header>

      {missingMigration && (
        <div className="mb-6 rounded-2xl border border-ember/30 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          Run <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">supabase/migrations/20261231040000_accounting_gst.sql</code> in Supabase SQL Editor to enable Expenses, Daybook, and GST Reconciliation.
        </div>
      )}
      {notice && (
        <p role="status" className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss">
          {notice}
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errorMsg}
        </p>
      )}
      {reconRes.error && !missingMigration && (
        <p role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          Could not load Daybook summary: {reconRes.error.message}. Run the latest QA fix SQL migration.
        </p>
      )}

      {/* Filter bar */}
      <form method="get" className={`${cardClass} mb-6 flex flex-wrap items-end gap-3`}>
        <div>
          <label htmlFor="acc-from" className={labelClass}>From (IST)</label>
          <input id="acc-from" name="from" type="date" defaultValue={from} className={`mt-1.5 ${inputClass}`} />
        </div>
        <div>
          <label htmlFor="acc-to" className={labelClass}>To (IST)</label>
          <input id="acc-to" name="to" type="date" defaultValue={to} className={`mt-1.5 ${inputClass}`} />
        </div>
        <div>
          <label htmlFor="acc-cat" className={labelClass}>Category</label>
          <select id="acc-cat" name="category" defaultValue={catFilter} className={`mt-1.5 ${inputClass}`}>
            <option value="all">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{EXPENSE_CATEGORY_LABELS[c]}</option>
            ))}
          </select>
        </div>
        <button type="submit" className={primaryButtonClass}>Apply</button>
      </form>

      {/* Daybook KPIs */}
      {summary && (
        <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className={cardClass}>
            <p className={labelClass}>Total Sales ({summary.total_bills} bills)</p>
            <p className="mt-2 font-serif text-3xl font-semibold text-moss">
              {money.format(Number(summary.total_sales))}
            </p>
            <p className="mt-1 text-xs text-ink/55">Output GST: {money.format(Number(summary.output_gst))}</p>
          </div>
          <div className={cardClass}>
            <p className={labelClass}>Total Expenses</p>
            <p className="mt-2 font-serif text-3xl font-semibold text-red-700">
              {money.format(Number(summary.total_expenses))}
            </p>
            <p className="mt-1 text-xs text-ink/55">Input GST: {money.format(Number(summary.input_gst_total))}</p>
          </div>
          <div className={cardClass}>
            <p className={labelClass}>Net Cash / Profit</p>
            <p className={`mt-2 font-serif text-3xl font-semibold ${Number(summary.net_cash_profit) >= 0 ? 'text-moss' : 'text-red-700'}`}>
              {money.format(Number(summary.net_cash_profit))}
            </p>
            <p className="mt-1 text-xs text-ink/55">Sales − Expenses</p>
          </div>
          <div className={cardClass}>
            <p className={labelClass}>Net GST Payable</p>
            <p className="mt-2 font-serif text-3xl font-semibold text-ember">
              {money.format(Number(summary.net_gst_payable))}
            </p>
            <p className="mt-1 text-xs text-ink/55">
              {Number(summary.net_gst_payable) < 0 ? 'ITC Credit balance' : 'Output − Input GST'}
            </p>
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr] lg:items-start">
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Log Expense</h2>
          <form action={saveExpenseAction} className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-cat" className={labelClass}>Category</label>
                <select id="exp-cat" name="category" required className={`mt-1.5 ${inputClass}`}>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{EXPENSE_CATEGORY_LABELS[c]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="exp-date" className={labelClass}>Date</label>
                <input id="exp-date" name="expense_date" type="date" defaultValue={today} required className={`mt-1.5 ${inputClass}`} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-amt" className={labelClass}>Total Amount (₹)</label>
                <input id="exp-amt" name="amount" type="number" step="0.01" min="0.01" required className={`mt-1.5 ${inputClass}`} />
              </div>
              <div>
                <label htmlFor="exp-gst" className={labelClass}>GST Paid (₹)</label>
                <input id="exp-gst" name="gst_amount" type="number" step="0.01" min="0" defaultValue="0" className={`mt-1.5 ${inputClass}`} />
              </div>
            </div>
            <div>
              <label htmlFor="exp-mode" className={labelClass}>Payment Mode</label>
              <select id="exp-mode" name="payment_mode" required className={`mt-1.5 ${inputClass}`}>
                {EXPENSE_PAYMENT_MODES.map((mode) => (
                  <option key={mode} value={mode}>{EXPENSE_PAYMENT_LABELS[mode]}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-vendor" className={labelClass}>Vendor</label>
                <input id="exp-vendor" name="vendor_name" maxLength={100} placeholder="Supplier / Landlord" className={`mt-1.5 ${inputClass}`} />
              </div>
              <div>
                <label htmlFor="exp-ref" className={labelClass}>Receipt / Bill #</label>
                <input id="exp-ref" name="receipt_ref" maxLength={60} placeholder="INV-102" className={`mt-1.5 ${inputClass}`} />
              </div>
            </div>
            <div>
              <label htmlFor="exp-notes" className={labelClass}>Notes</label>
              <input id="exp-notes" name="notes" maxLength={300} placeholder="Description" className={`mt-1.5 ${inputClass}`} />
            </div>
            <button type="submit" disabled={missingMigration} className={`w-full ${primaryButtonClass} disabled:opacity-50`}>
              Save Expense
            </button>
          </form>
        </section>

        <div className="space-y-6">
          {/* Expense list with inline edit & archive */}
          <section className={cardClass}>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Recorded Expenses ({expenses.length})
            </h2>
            {expenses.length === 0 ? (
              <p className="mt-4 text-sm text-ink/55">No expenses recorded in this range.</p>
            ) : (
              <div className="mt-4 divide-y divide-ink/10">
                {expenses.map((exp) => (
                  <div key={exp.id} className="py-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-cream px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ember">
                            {EXPENSE_CATEGORY_LABELS[exp.category] ?? exp.category}
                          </span>
                          <span className="text-xs font-semibold text-ink/60">{exp.expense_date}</span>
                          <span className="text-[11px] uppercase text-ink/50">
                            {EXPENSE_PAYMENT_LABELS[exp.payment_mode] ?? exp.payment_mode}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-ink">
                          {exp.vendor_name || exp.notes || EXPENSE_CATEGORY_LABELS[exp.category]}
                        </p>
                        <p className="text-xs text-ink/55">
                          {[exp.receipt_ref ? `Ref: ${exp.receipt_ref}` : '', exp.vendor_name && exp.notes ? exp.notes : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-bold text-red-700">
                          {money.format(Number(exp.amount))}
                        </p>
                        {Number(exp.gst_amount) > 0 && (
                          <p className="text-[11px] text-ink/55">
                            incl. GST {money.format(Number(exp.gst_amount))}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3">
                      <details className="w-full sm:w-auto">
                        <summary className="cursor-pointer text-xs font-bold text-ember hover:underline">
                          Edit
                        </summary>
                        <form action={saveExpenseAction} className="mt-2 grid gap-2 rounded-xl border border-ink/10 bg-cream/35 p-3 sm:grid-cols-3">
                          <input type="hidden" name="expense_id" value={exp.id} />
                          <select name="category" defaultValue={exp.category} className={`${inputClass} py-1.5 text-xs`}>
                            {EXPENSE_CATEGORIES.map((c) => (
                              <option key={c} value={c}>{EXPENSE_CATEGORY_LABELS[c]}</option>
                            ))}
                          </select>
                          <input name="expense_date" type="date" defaultValue={exp.expense_date} className={`${inputClass} py-1.5 text-xs`} />
                          <select name="payment_mode" defaultValue={exp.payment_mode} className={`${inputClass} py-1.5 text-xs`}>
                            {EXPENSE_PAYMENT_MODES.map((m) => (
                              <option key={m} value={m}>{EXPENSE_PAYMENT_LABELS[m]}</option>
                            ))}
                          </select>
                          <input name="amount" type="number" step="0.01" min="0.01" defaultValue={Number(exp.amount)} className={`${inputClass} py-1.5 text-xs`} />
                          <input name="gst_amount" type="number" step="0.01" min="0" defaultValue={Number(exp.gst_amount)} className={`${inputClass} py-1.5 text-xs`} />
                          <input name="vendor_name" defaultValue={exp.vendor_name} placeholder="Vendor" className={`${inputClass} py-1.5 text-xs`} />
                          <input name="receipt_ref" defaultValue={exp.receipt_ref} placeholder="Ref" className={`${inputClass} py-1.5 text-xs`} />
                          <input name="notes" defaultValue={exp.notes} placeholder="Notes" className={`${inputClass} py-1.5 text-xs`} />
                          <button type="submit" className={`${primaryButtonClass} py-1.5 text-xs`}>Update</button>
                        </form>
                      </details>

                      <form action={archiveExpenseAction}>
                        <input type="hidden" name="expense_id" value={exp.id} />
                        <button type="submit" className={dangerButtonClass}>Archive</button>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Daily Daybook */}
          {recon && recon.daily_ledger.length > 0 && (
            <section className={cardClass}>
              <h2 className="font-serif text-2xl font-semibold text-ink">Daily Daybook (Cash Flow)</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-ink/12 text-left text-[11px] uppercase tracking-wider text-ink/55">
                      <th className="py-2 pr-3 font-bold">Date</th>
                      <th className="py-2 pr-3 text-right font-bold">Sales</th>
                      <th className="py-2 pr-3 text-right font-bold">Expenses</th>
                      <th className="py-2 text-right font-bold">Net Cash</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recon.daily_ledger.map((day) => (
                      <tr key={day.date} className="border-b border-dashed border-ink/10 last:border-0">
                        <td className="py-2.5 pr-3 font-mono text-xs">{day.date}</td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs text-moss">
                          {money.format(Number(day.sales))}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs text-red-700">
                          {money.format(Number(day.expenses))}
                        </td>
                        <td className={`py-2.5 text-right font-mono text-xs font-bold ${Number(day.net_cash) >= 0 ? 'text-ink' : 'text-red-700'}`}>
                          {money.format(Number(day.net_cash))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  )
}
