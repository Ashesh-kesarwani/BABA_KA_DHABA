import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { cardClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'

export const metadata: Metadata = { title: 'Reports' }

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const dayFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeZone: 'Asia/Kolkata',
})

const paymentModes = [
  { key: 'cash', label: 'Cash' },
  { key: 'upi', label: 'UPI' },
  { key: 'card', label: 'Card' },
]

type DailySale = {
  date: string
  bill_count: number
  total: number | string
}

type PaymentModeTotal = {
  payment_mode: string
  bill_count: number
  total: number | string
}

type TopItem = {
  item_name: string
  quantity: number
  revenue: number | string
}

const orderTypesMeta = [
  { key: 'dine_in', label: 'Dine-In' },
  { key: 'takeaway', label: 'Takeaway' },
  { key: 'delivery', label: 'Delivery' },
]

type OrderTypeTotal = {
  order_type: string
  bill_count: number
  total: number | string
}

type SalesReport = {
  total_bills: number
  total_sales: number | string
  daily_sales: DailySale[]
  payment_modes: PaymentModeTotal[]
  order_types?: OrderTypeTotal[]
  top_items: TopItem[]
}

function getIndiaToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function shiftDate(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function formatDay(date: string) {
  return dayFormatter.format(new Date(`${date}T00:00:00+05:30`))
}

const errorClass =
  'mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700'

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') redirect('/dashboard')
  const m = MESSAGES[lang]

  const { supabase } = session
  const outletCtx = await resolveActiveOutlet(session)
  const query = await searchParams
  const today = getIndiaToday()
  const defaultFrom = shiftDate(today, -6)
  const fromInput = typeof query.from === 'string' ? query.from : ''
  const toInput = typeof query.to === 'string' ? query.to : ''

  let from = fromInput || defaultFrom
  let to = toInput || today
  let rangeError: string | null = null

  if (!isValidDate(from) || !isValidDate(to) || from > to) {
    rangeError = 'Invalid date range. The From date must be on or before the To date.'
    from = fromInput || defaultFrom
    to = toInput || today
  }

  let reportRes = rangeError
    ? { data: null, error: null }
    : await supabase.rpc('get_sales_report', {
        p_from: from,
        p_to: to,
        p_outlet_id: outletCtx.activeOutletId,
      })
  if (!rangeError && reportRes.error?.code === 'PGRST202') {
    reportRes = await supabase.rpc('get_sales_report', { p_from: from, p_to: to })
  }
  const { data, error } = reportRes

  const loadError = Boolean(error)
  const report = (data ?? null) as SalesReport | null
  const modeTotals = new Map(
    (report?.payment_modes ?? []).map((mode) => [mode.payment_mode, mode]),
  )
  const orderTypeTotals = new Map(
    (report?.order_types ?? []).map((entry) => [entry.order_type, entry]),
  )

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Reports · {outletCtx.activeOutletName}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            {m.reportsTitle}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/65">
            Paid bills only. Filter by date range to view the report.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/reports/advanced"
            className="rounded-full border border-ink/15 bg-white px-4 py-1.5 text-xs font-bold text-ink transition hover:border-ember hover:text-ember"
          >
            GST &amp; CSV Export →
          </Link>
          <span className="rounded-full bg-moss px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink">
            Admin access
          </span>
        </div>
      </header>

      <section className={`${cardClass} mb-8`}>
        <form method="get" className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <label className="flex-1 space-y-2 sm:min-w-44">
            <span className={labelClass}>From date</span>
            <input
              name="from"
              type="date"
              required
              defaultValue={fromInput || defaultFrom}
              className={inputClass}
            />
          </label>
          <label className="flex-1 space-y-2 sm:min-w-44">
            <span className={labelClass}>To date</span>
            <input
              name="to"
              type="date"
              required
              defaultValue={toInput || today}
              className={inputClass}
            />
          </label>
          <button type="submit" className={`${primaryButtonClass} sm:shrink-0`}>
            View report
          </button>
        </form>
      </section>

      {rangeError && (
        <p role="alert" className={errorClass}>
          {rangeError}
        </p>
      )}

      {loadError && (
        <p role="alert" className={errorClass}>
          Could not load report. Run the reports SQL migration in Supabase and refresh the page.
        </p>
      )}

      {report && (
        <>
          <section className="mb-8 grid gap-5 sm:grid-cols-2">
            <div className={cardClass}>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink/60">
                Total sales
              </p>
              <p className="mt-2 font-serif text-4xl font-semibold">
                {priceFormatter.format(Number(report.total_sales))}
              </p>
              <p className="mt-2 text-xs text-ink/60">
                {formatDay(from)} – {formatDay(to)}
              </p>
            </div>
            <div className={cardClass}>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink/60">
                Total bills
              </p>
              <p className="mt-2 font-serif text-4xl font-semibold">{report.total_bills}</p>
              <p className="mt-2 text-xs text-ink/60">Dine-In, Takeaway &amp; Delivery paid bills</p>
            </div>
          </section>

          <section className={`${cardClass} mb-8`}>
            <h2 className="font-serif text-2xl font-semibold">Order type breakdown</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {orderTypesMeta.map((type) => {
                const entry = orderTypeTotals.get(type.key)
                return (
                  <div
                    key={type.key}
                    className="rounded-2xl border border-ink/10 bg-cream/35 px-4 py-3"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-ink/60">
                      {type.label}
                    </p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-ink">
                      {priceFormatter.format(Number(entry?.total ?? 0))}
                    </p>
                    <p className="mt-0.5 text-xs text-ink/55">
                      {entry?.bill_count ?? 0} {(entry?.bill_count ?? 0) === 1 ? 'bill' : 'bills'}
                    </p>
                  </div>
                )
              })}
            </div>
          </section>

          <div className="mb-8 grid gap-6 lg:grid-cols-2">
            <section className={cardClass}>
              <h2 className="font-serif text-2xl font-semibold">Daily sales</h2>
              {report.daily_sales.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-ink/15 bg-cream/40 px-4 py-6 text-sm text-ink/60">
                  No paid bills in this date range.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-ink/10 text-left text-[11px] uppercase tracking-wider text-ink/55">
                        <th className="py-2 pr-3 font-bold">Date</th>
                        <th className="py-2 pr-3 text-right font-bold">Bills</th>
                        <th className="py-2 text-right font-bold">Sales</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.daily_sales.map((day) => (
                        <tr key={day.date} className="border-b border-dashed border-ink/10 last:border-0">
                          <td className="py-3 pr-3 font-medium">{formatDay(day.date)}</td>
                          <td className="py-3 pr-3 text-right">{day.bill_count}</td>
                          <td className="py-3 text-right font-bold">
                            {priceFormatter.format(Number(day.total))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className={cardClass}>
              <h2 className="font-serif text-2xl font-semibold">Payment mode wise total</h2>
              <div className="mt-4 grid gap-3">
                {paymentModes.map((mode) => {
                  const entry = modeTotals.get(mode.key)
                  return (
                    <div
                      key={mode.key}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-cream/35 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-bold">{mode.label}</p>
                        <p className="mt-0.5 text-xs text-ink/60">
                          {entry?.bill_count ?? 0} {(entry?.bill_count ?? 0) === 1 ? 'bill' : 'bills'}
                        </p>
                      </div>
                      <p className="text-sm font-bold">
                        {priceFormatter.format(Number(entry?.total ?? 0))}
                      </p>
                    </div>
                  )
                })}
              </div>
            </section>
          </div>

          <section className={cardClass}>
            <h2 className="font-serif text-2xl font-semibold">Top selling items</h2>
            {report.top_items.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-ink/15 bg-cream/40 px-4 py-6 text-sm text-ink/60">
                No items sold in this date range.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-ink/10 text-left text-[11px] uppercase tracking-wider text-ink/55">
                      <th className="py-2 pr-3 font-bold">#</th>
                      <th className="py-2 pr-3 font-bold">Item</th>
                      <th className="py-2 pr-3 text-right font-bold">Qty sold</th>
                      <th className="py-2 text-right font-bold">Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.top_items.map((item, index) => (
                      <tr
                        key={item.item_name}
                        className="border-b border-dashed border-ink/10 last:border-0"
                      >
                        <td className="py-3 pr-3 text-ink/55">{index + 1}</td>
                        <td className="py-3 pr-3 font-medium">{item.item_name}</td>
                        <td className="py-3 pr-3 text-right font-bold">{item.quantity}</td>
                        <td className="py-3 text-right">
                          {priceFormatter.format(Number(item.revenue))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  )
}
