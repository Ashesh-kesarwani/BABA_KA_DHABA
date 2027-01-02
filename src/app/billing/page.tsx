import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { updateGstRate } from './actions'
import { cardClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'

export const metadata: Metadata = { title: 'Billing' }

const notices: Record<string, string> = {
  gst_updated: 'GST rate updated.',
}

const errors: Record<string, string> = {
  forbidden: 'Only Admins can change the GST rate.',
  gst_rate: 'GST rate must be between 0 and 100.',
  already_billed: 'This order has already been billed.',
  order_missing: 'Order not found or not open.',
  failed: 'Something went wrong. Please try again.',
}

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

type BillRow = {
  id: string
  bill_number: string
  table_name: string
  order_type?: string | null
  status?: string | null
  total: number | string
  payment_mode: string
  created_at: string
}

const orderTypeLabels: Record<string, string> = {
  dine_in: 'Dine-In',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
}

const paymentLabels: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')
  const m = MESSAGES[lang]

  const { supabase, profile } = session
  const isAdmin = profile.role === 'admin'
  const outletCtx = await resolveActiveOutlet(session)

  let billsQuery = supabase
    .from('bills')
    .select('id, bill_number, table_name, order_type, status, total, payment_mode, created_at')
    .order('created_at', { ascending: false })
    .limit(100)
  if (outletCtx.activeOutletId) {
    billsQuery = billsQuery.eq('outlet_id', outletCtx.activeOutletId)
  }

  const [settingsWithUpiResult, billsWithTypeResult] = await Promise.all([
    supabase.from('settings').select('gst_rate, upi_id').eq('id', 1).maybeSingle(),
    billsQuery,
  ])

  let settingsResult = settingsWithUpiResult
  if (settingsWithUpiResult.error?.code === '42703') {
    const fb = await supabase.from('settings').select('gst_rate').eq('id', 1).maybeSingle()
    settingsResult = fb as typeof settingsWithUpiResult
  }

  let billsResult = billsWithTypeResult
  if (billsWithTypeResult.error?.code === '42703') {
    const fallback = await supabase
      .from('bills')
      .select('id, bill_number, table_name, total, payment_mode, created_at')
      .order('created_at', { ascending: false })
      .limit(100)
    billsResult = fallback as typeof billsWithTypeResult
  }

  const query = await searchParams
  const notice = query.notice ? notices[query.notice] ?? null : null
  const error = query.error
    ? errors[query.error] ?? 'Something went wrong. Please try again.'
    : null
  const loadError = Boolean(settingsResult.error || billsResult.error)
  const gstRate = Number(settingsResult.data?.gst_rate ?? 5)
  const upiId = String((settingsResult.data as { upi_id?: string } | null)?.upi_id ?? '')
  const bills = (billsResult.data ?? []) as BillRow[]

  const successClass =
    'mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900'
  const errorClass =
    'mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700'

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Billing</p>
          <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            {m.billingTitle}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/65">
            Open a table from the Tables page to create a bill from an open order.
          </p>
        </div>
        <span
          className={
            isAdmin
              ? 'rounded-full bg-moss px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-cream'
              : 'rounded-full border border-ink/15 bg-white/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink/65'
          }
        >
          {isAdmin ? 'Admin access' : 'Billing access'}
        </span>
      </header>

      {loadError ? (
        <p role="alert" className={errorClass}>
          Could not load billing data. Run the billing SQL migration in Supabase and refresh the page.
        </p>
      ) : (
        <>
          {notice && <p role="status" className={successClass}>{notice}</p>}
          {error && <p role="alert" className={errorClass}>{error}</p>}

          <section className={`${cardClass} mb-8`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold">GST rate</h2>
                <p className="mt-1 text-xs leading-relaxed text-ink/65">
                  CGST {Number((gstRate / 2).toFixed(2))}% + SGST {Number((gstRate / 2).toFixed(2))}% (total {gstRate}%).
                </p>
              </div>
              {!isAdmin && (
                <span className="rounded-full bg-cream px-3 py-1.5 text-sm font-bold text-ink">
                  {gstRate}%
                </span>
              )}
            </div>
            {isAdmin && (
              <form action={updateGstRate} className="mt-5 grid gap-3 sm:grid-cols-[160px_1fr_auto] sm:items-end">
                <label className="space-y-2">
                  <span className={labelClass}>GST rate (%)</span>
                  <input
                    name="gst_rate"
                    type="number"
                    required
                    min="0"
                    max="100"
                    step="0.01"
                    defaultValue={gstRate}
                    className={inputClass}
                  />
                </label>
                <label className="space-y-2">
                  <span className={labelClass}>UPI ID (for invoice QR, optional)</span>
                  <input
                    name="upi_id"
                    type="text"
                    maxLength={100}
                    defaultValue={upiId}
                    placeholder="e.g. babakadhaba@upi"
                    className={inputClass}
                  />
                </label>
                <button type="submit" className={`${primaryButtonClass} sm:shrink-0`}>
                  Save settings
                </button>
              </form>
            )}
          </section>

          <section>
            <h2 className="mb-4 font-serif text-2xl font-semibold">Saved bills</h2>
            {bills.length === 0 ? (
              <div className="rounded-[1.75rem] border border-dashed border-ink/15 bg-white/60 px-6 py-12 text-center">
                <p className="font-serif text-2xl font-semibold">No bills saved yet.</p>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink/65">
                  Open a table, save an order, then click Create bill.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {bills.map((bill) => (
                  <article
                    key={bill.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-white px-5 py-4 shadow-[0_12px_35px_-25px_rgba(29,26,22,0.35)]"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={`font-mono text-sm font-bold ${bill.status === 'voided' ? 'line-through text-ink/45' : 'text-ink'}`}>
                          {bill.bill_number}
                        </p>
                        <span className="rounded-full bg-ember/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ember">
                          {orderTypeLabels[bill.order_type ?? 'dine_in'] ?? 'Dine-In'}
                        </span>
                        {bill.status === 'voided' && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-700">
                            Voided
                          </span>
                        )}
                        {bill.status === 'void_requested' && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                            Void Requested
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-ink/60">
                        {bill.table_name} · {dateFormatter.format(new Date(bill.created_at))}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-ink/65">
                        {paymentLabels[bill.payment_mode] ?? bill.payment_mode}
                      </span>
                      <span className="text-sm font-bold text-ink">
                        {priceFormatter.format(Number(bill.total))}
                      </span>
                      <Link
                        href={`/bills/${bill.id}`}
                        className="rounded-xl border border-ink/15 bg-white px-3.5 py-2 text-xs font-bold text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
                      >
                        Print view
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </>
  )
}
