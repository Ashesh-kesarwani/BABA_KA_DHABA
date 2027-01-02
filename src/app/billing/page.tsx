import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { updateGstRate } from './actions'
import { BillsList, type BillingListItem } from './bills-list'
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

type BillRow = {
  id: string
  bill_number: string
  table_name: string
  order_type?: string | null
  status?: string | null
  customer_name?: string | null
  phone?: string | null
  total: number | string
  payment_mode: string
  created_at: string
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
    .select('id, bill_number, table_name, order_type, status, customer_name, phone, total, payment_mode, created_at')
    .order('created_at', { ascending: false })
    .limit(200)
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
  const bills: BillingListItem[] = ((billsResult.data ?? []) as BillRow[]).map((b) => ({
    ...b,
    total: Number(b.total),
  }))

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

          <BillsList bills={bills} />
        </>
      )}
    </>
  )
}
