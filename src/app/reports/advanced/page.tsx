import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { SetupNotice } from '@/components/setup-notice'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { cardClass, ghostButtonClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'

export const metadata: Metadata = { title: 'GST & Advanced Reports' }

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function indiaToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function shiftDate(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

const orderTypeLabels = [
  { key: 'dine_in', label: 'Dine-In' },
  { key: 'takeaway', label: 'Takeaway' },
  { key: 'delivery', label: 'Delivery' },
]

type AdvancedReport = {
  gst_summary: {
    bill_count: number
    subtotal: number
    discount: number
    taxable: number
    cgst: number
    sgst: number
    total_gst: number
    gross_total: number
  }
  order_types?: { order_type: string; bill_count: number; total: number }[]
  hourly_sales: { hour: number; bill_count: number; total: number }[]
  staff_sales: { staff_name: string; bill_count: number; total: number }[]
}

export default async function AdvancedReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') redirect('/dashboard')

  const outletCtx = await resolveActiveOutlet(session)
  const query = await searchParams
  const today = indiaToday()
  const from = typeof query.from === 'string' && isDate(query.from) ? query.from : shiftDate(today, -6)
  const to = typeof query.to === 'string' && isDate(query.to) ? query.to : today

  let reportRes =
    from <= to
      ? await session.supabase.rpc('get_advanced_reports', {
          p_from: from,
          p_to: to,
          p_outlet_id: outletCtx.activeOutletId,
        })
      : { data: null, error: null }
  if (from <= to && reportRes.error?.code === 'PGRST202') {
    reportRes = await session.supabase.rpc('get_advanced_reports', { p_from: from, p_to: to })
  }
  const { data, error } = reportRes

  const missingSchema = isMissingSchemaError(error)
  const report = (data ?? null) as AdvancedReport | null
  const gst = report?.gst_summary
  const orderTypeMap = new Map(
    (report?.order_types ?? []).map((entry) => [entry.order_type, entry]),
  )

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Analytics · {outletCtx.activeOutletName}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
            GST &amp; advanced reports
          </h1>
          <p className="mt-2 text-sm text-ink/65">
            GST tax summary, hourly sales (IST), staff-wise sales, and Excel/CSV export.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/reports" className={ghostButtonClass}>← Basic Report</Link>
          {!missingSchema && from <= to && (
            <a
              href={`/reports/export?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}
              className={primaryButtonClass}
            >
              Download CSV
            </a>
          )}
        </div>
      </header>

      {missingSchema && <SetupNotice moduleName="GST & Advanced Reports" />}

      {error && !missingSchema && (
        <p role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Could not load report: {error.message}
        </p>
      )}

      <form className={`${cardClass} mb-6 flex flex-wrap items-end gap-4`}>
        <div>
          <label htmlFor="from" className={labelClass}>From (IST)</label>
          <input id="from" name="from" type="date" defaultValue={from} className={`mt-1.5 ${inputClass}`} />
        </div>
        <div>
          <label htmlFor="to" className={labelClass}>To (IST)</label>
          <input id="to" name="to" type="date" defaultValue={to} className={`mt-1.5 ${inputClass}`} />
        </div>
        <button type="submit" className={primaryButtonClass}>Apply Range</button>
      </form>

      {gst && (
        <>
          <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className={cardClass}>
              <p className={labelClass}>Taxable Amount</p>
              <p className="mt-2 font-serif text-3xl font-semibold">{money.format(Number(gst.taxable))}</p>
              <p className="mt-1 text-xs text-ink/55">Discounts: {money.format(Number(gst.discount))}</p>
            </div>
            <div className={cardClass}>
              <p className={labelClass}>CGST Collected</p>
              <p className="mt-2 font-serif text-3xl font-semibold">{money.format(Number(gst.cgst))}</p>
            </div>
            <div className={cardClass}>
              <p className={labelClass}>SGST Collected</p>
              <p className="mt-2 font-serif text-3xl font-semibold">{money.format(Number(gst.sgst))}</p>
            </div>
            <div className={cardClass}>
              <p className={labelClass}>Gross Sales ({gst.bill_count} bills)</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-moss">{money.format(Number(gst.gross_total))}</p>
              <p className="mt-1 text-xs text-ink/55">Total GST: {money.format(Number(gst.total_gst))}</p>
            </div>
          </section>

          <section className={`${cardClass} mb-6`}>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Order type breakdown (Dine-In vs Takeaway / Delivery)
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {orderTypeLabels.map((type) => {
                const entry = orderTypeMap.get(type.key)
                return (
                  <div
                    key={type.key}
                    className="rounded-2xl border border-ink/10 bg-cream/35 px-4 py-3"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-ink/60">
                      {type.label}
                    </p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-ink">
                      {money.format(Number(entry?.total ?? 0))}
                    </p>
                    <p className="mt-0.5 text-xs text-ink/55">
                      {entry?.bill_count ?? 0} {(entry?.bill_count ?? 0) === 1 ? 'bill' : 'bills'}
                    </p>
                  </div>
                )
              })}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className={cardClass}>
              <h2 className="font-serif text-2xl font-semibold text-ink">Hourly Sales (IST)</h2>
              <div className="mt-4 divide-y divide-ink/10">
                {(report?.hourly_sales ?? []).length === 0 ? (
                  <p className="text-sm text-ink/55">No paid bills in this date range.</p>
                ) : (
                  report.hourly_sales.map((h) => (
                    <div key={h.hour} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="font-mono text-ink/70">
                        {String(h.hour).padStart(2, '0')}:00 – {String(h.hour).padStart(2, '0')}:59
                      </span>
                      <span className="text-xs text-ink/55">{h.bill_count} bills</span>
                      <span className="font-mono font-semibold text-ink">{money.format(Number(h.total))}</span>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className={cardClass}>
              <h2 className="font-serif text-2xl font-semibold text-ink">Staff-wise Sales</h2>
              <div className="mt-4 divide-y divide-ink/10">
                {(report?.staff_sales ?? []).length === 0 ? (
                  <p className="text-sm text-ink/55">No paid bills in this date range.</p>
                ) : (
                  report.staff_sales.map((s) => (
                    <div key={s.staff_name} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="font-semibold text-ink">{s.staff_name}</span>
                      <span className="text-xs text-ink/55">{s.bill_count} bills</span>
                      <span className="font-mono font-semibold text-moss">{money.format(Number(s.total))}</span>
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
