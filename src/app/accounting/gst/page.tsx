import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import {
  EXPENSE_CATEGORY_LABELS,
  getIndiaTodayDate,
  isIsoDate,
  shiftIsoDate,
  type ExpenseCategory,
} from '@/lib/accounting'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { cardClass, ghostButtonClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'

export const metadata: Metadata = { title: 'GST Reconciliation' }

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const ORDER_LABELS: Record<string, string> = {
  dine_in: 'Dine-In',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
}

const MODE_LABELS: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
}

type GstReport = {
  summary: {
    total_bills: number
    total_sales: number
    taxable_sales: number
    output_cgst: number
    output_sgst: number
    output_igst: number
    output_gst: number
    total_expenses: number
    input_gst_expenses: number
    input_gst_purchases: number
    total_purchases_cost: number
    input_gst_total: number
    net_gst_payable: number
    net_cash_profit: number
  }
  tax_slabs: {
    gst_rate: number
    line_count: number
    taxable: number
    cgst: number
    sgst: number
    igst: number
    total_gst: number
    gross_amount: number
  }[]
  order_types: { order_type: string; bill_count: number; taxable: number; gst: number; total: number }[]
  payment_modes: { payment_mode: string; bill_count: number; total: number }[]
  expense_categories: { category: ExpenseCategory; count: number; amount: number; gst_amount: number }[]
}

export default async function GstReconciliationPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (!isAdminOrManagerRole(session.profile.role)) redirect('/dashboard')

  const outletCtx = await resolveActiveOutlet(session)
  const query = await searchParams
  const today = getIndiaTodayDate()
  const from = typeof query.from === 'string' && isIsoDate(query.from) ? query.from : shiftIsoDate(today, -29)
  const to = typeof query.to === 'string' && isIsoDate(query.to) ? query.to : today

  const { data, error } =
    from <= to
      ? await session.supabase.rpc('get_gst_reconciliation', {
          p_from: from,
          p_to: to,
          p_outlet_id: outletCtx.activeOutletId,
        })
      : { data: null, error: null }

  const missingMigration = isMissingSchemaError(error)
  const report = error ? null : ((data ?? null) as GstReport | null)
  const s = report?.summary

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Tax Compliance · {outletCtx.activeOutletName}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
            GST &amp; tax reconciliation
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/65">
            Output GST collected vs. Input GST paid on expenses &amp; purchases. Voided bills and archived expenses are excluded.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/accounting?from=${from}&to=${to}`} className={ghostButtonClass}>
            ← Expenses &amp; Daybook
          </Link>
          {!missingMigration && from <= to && (
            <>
              <a
                href={`/accounting/export?type=gst&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}
                className={primaryButtonClass}
              >
                Export GSTR-1 CSV
              </a>
              <a
                href={`/accounting/export?type=ledger&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}
                className={ghostButtonClass}
              >
                Export Ledger CSV
              </a>
            </>
          )}
        </div>
      </header>

      {missingMigration && (
        <div className="mb-6 rounded-2xl border border-ember/30 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          Run <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">supabase/migrations/20261231040000_accounting_gst.sql</code> in Supabase SQL Editor.
        </div>
      )}
      {error && !missingMigration && (
        <p role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          Could not load GST reconciliation: {error.message}. Run the latest QA fix SQL migration in Supabase SQL Editor.
        </p>
      )}

      <form method="get" className={`${cardClass} mb-6 flex flex-wrap items-end gap-3`}>
        <div>
          <label htmlFor="gst-from" className={labelClass}>From (IST)</label>
          <input id="gst-from" name="from" type="date" defaultValue={from} className={`mt-1.5 ${inputClass}`} />
        </div>
        <div>
          <label htmlFor="gst-to" className={labelClass}>To (IST)</label>
          <input id="gst-to" name="to" type="date" defaultValue={to} className={`mt-1.5 ${inputClass}`} />
        </div>
        <button type="submit" className={primaryButtonClass}>Apply Range</button>
      </form>

      {s && (
        <>
          <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className={cardClass}>
              <p className={labelClass}>Output GST (Sales)</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-ember">
                {money.format(Number(s.output_gst))}
              </p>
              <p className="mt-1 text-xs text-ink/55">
                CGST {money.format(Number(s.output_cgst))} · SGST {money.format(Number(s.output_sgst))}
                {Number(s.output_igst) > 0 ? ` · IGST ${money.format(Number(s.output_igst))}` : ''}
              </p>
            </div>
            <div className={cardClass}>
              <p className={labelClass}>Input GST (ITC)</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-moss">
                {money.format(Number(s.input_gst_total))}
              </p>
              <p className="mt-1 text-xs text-ink/55">
                Expenses {money.format(Number(s.input_gst_expenses))} · PO {money.format(Number(s.input_gst_purchases))}
              </p>
            </div>
            <div className={cardClass}>
              <p className={labelClass}>Net GST Payable</p>
              <p className={`mt-2 font-serif text-3xl font-semibold ${Number(s.net_gst_payable) >= 0 ? 'text-ink' : 'text-moss'}`}>
                {money.format(Number(s.net_gst_payable))}
              </p>
              <p className="mt-1 text-xs text-ink/55">
                {Number(s.net_gst_payable) < 0 ? 'Net ITC credit available' : 'Payable to government'}
              </p>
            </div>
            <div className={cardClass}>
              <p className={labelClass}>Taxable Sales ({s.total_bills} bills)</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-ink">
                {money.format(Number(s.taxable_sales))}
              </p>
              <p className="mt-1 text-xs text-ink/55">
                Gross: {money.format(Number(s.total_sales))}
              </p>
            </div>
          </section>

          <section className={`${cardClass} mb-6`}>
            <h2 className="font-serif text-2xl font-semibold text-ink">Sales by GST Tax Slab</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-ink/12 text-left text-[11px] uppercase tracking-wider text-ink/55">
                    <th className="py-2 pr-3 font-bold">GST Slab</th>
                    <th className="py-2 pr-3 text-right font-bold">Lines</th>
                    <th className="py-2 pr-3 text-right font-bold">Taxable Value</th>
                    <th className="py-2 pr-3 text-right font-bold">CGST</th>
                    <th className="py-2 pr-3 text-right font-bold">SGST</th>
                    <th className="py-2 pr-3 text-right font-bold">IGST</th>
                    <th className="py-2 pr-3 text-right font-bold">Total Tax</th>
                    <th className="py-2 text-right font-bold">Gross Value</th>
                  </tr>
                </thead>
                <tbody>
                  {report.tax_slabs.map((slab) => (
                    <tr key={String(slab.gst_rate)} className="border-b border-dashed border-ink/10 last:border-0">
                      <td className="py-3 pr-3 font-mono font-bold text-ember">{Number(slab.gst_rate)}%</td>
                      <td className="py-3 pr-3 text-right text-xs text-ink/60">{slab.line_count}</td>
                      <td className="py-3 pr-3 text-right font-mono">{money.format(Number(slab.taxable))}</td>
                      <td className="py-3 pr-3 text-right font-mono">{money.format(Number(slab.cgst))}</td>
                      <td className="py-3 pr-3 text-right font-mono">{money.format(Number(slab.sgst))}</td>
                      <td className="py-3 pr-3 text-right font-mono">{money.format(Number(slab.igst))}</td>
                      <td className="py-3 pr-3 text-right font-mono font-semibold text-ember">{money.format(Number(slab.total_gst))}</td>
                      <td className="py-3 text-right font-mono font-bold">{money.format(Number(slab.gross_amount))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className={cardClass}>
              <h2 className="font-serif text-xl font-semibold text-ink">By Order Type</h2>
              <div className="mt-4 space-y-2.5">
                {report.order_types.map((ot) => (
                  <div key={ot.order_type} className="flex items-center justify-between rounded-xl border border-ink/10 bg-cream/35 px-3.5 py-2.5 text-sm">
                    <div>
                      <p className="font-bold text-ink">{ORDER_LABELS[ot.order_type] ?? ot.order_type}</p>
                      <p className="text-[11px] text-ink/55">
                        {ot.bill_count} bills · GST {money.format(Number(ot.gst))}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-ink">{money.format(Number(ot.total))}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className={cardClass}>
              <h2 className="font-serif text-xl font-semibold text-ink">By Payment Mode</h2>
              <div className="mt-4 space-y-2.5">
                {report.payment_modes.map((pm) => (
                  <div key={pm.payment_mode} className="flex items-center justify-between rounded-xl border border-ink/10 bg-cream/35 px-3.5 py-2.5 text-sm">
                    <div>
                      <p className="font-bold text-ink">{MODE_LABELS[pm.payment_mode] ?? pm.payment_mode}</p>
                      <p className="text-[11px] text-ink/55">{pm.bill_count} bills</p>
                    </div>
                    <span className="font-mono font-bold text-moss">{money.format(Number(pm.total))}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className={cardClass}>
              <h2 className="font-serif text-xl font-semibold text-ink">Expenses by Category</h2>
              <div className="mt-4 space-y-2.5">
                {report.expense_categories.length === 0 ? (
                  <p className="text-sm text-ink/55">No expenses in this period.</p>
                ) : (
                  report.expense_categories.map((ec) => (
                    <div key={ec.category} className="flex items-center justify-between rounded-xl border border-ink/10 bg-cream/35 px-3.5 py-2.5 text-sm">
                      <div>
                        <p className="font-bold text-ink">{EXPENSE_CATEGORY_LABELS[ec.category] ?? ec.category}</p>
                        <p className="text-[11px] text-ink/55">
                          {ec.count} entries · ITC {money.format(Number(ec.gst_amount))}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-red-700">{money.format(Number(ec.amount))}</span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </>
  )
}
