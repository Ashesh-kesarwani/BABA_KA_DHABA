import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { cardClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'
import { cashDrawerAction, closeShiftAction, openShiftAction } from './actions'

export const metadata: Metadata = { title: 'Shift & Z-Report' }

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const dtFmt = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

const NOTICES: Record<string, string> = {
  opened: 'Shift opened. Cash drawer tracking is now live.',
  drawer: 'Cash drawer entry recorded.',
  closed: 'Shift closed and Z-Report locked.',
}

const ERRORS: Record<string, string> = {
  invalid: 'Please enter a valid positive amount and reason.',
  already: 'A shift is already open for this outlet.',
  save: 'Could not complete shift action. Please try again.',
}

type ShiftRow = {
  id: string
  status: 'open' | 'closed'
  opening_cash: number | string
  cash_sales: number | string
  upi_sales: number | string
  card_sales: number | string
  total_bills: number
  cash_in: number | string
  cash_out: number | string
  expected_cash: number | string
  closing_cash: number | string | null
  variance: number | string | null
  notes: string
  opened_at: string
  closed_at: string | null
}

type DrawerLog = {
  id: string
  entry_type: 'cash_in' | 'cash_out'
  amount: number | string
  reason: string
  created_at: string
}

export default async function ShiftsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  const { supabase } = session
  const outletCtx = await resolveActiveOutlet(session)
  const query = await searchParams

  let shiftsQ = supabase
    .from('shifts')
    .select('*')
    .order('opened_at', { ascending: false })
    .limit(20)
  if (outletCtx.activeOutletId) shiftsQ = shiftsQ.eq('outlet_id', outletCtx.activeOutletId)

  const shiftsRes = await shiftsQ
  const missingMigration = isMissingSchemaError(shiftsRes.error)
  const shifts = missingMigration ? [] : ((shiftsRes.data ?? []) as ShiftRow[])
  const openShift = shifts.find((s) => s.status === 'open') ?? null
  const closedShifts = shifts.filter((s) => s.status === 'closed')

  type LiveTotals = {
    cash_sales: number
    upi_sales: number
    card_sales: number
    total_bills: number
    cash_in: number
    cash_out: number
    expected_cash: number
  }

  let liveTotals: LiveTotals | null = null
  let drawerLogs: DrawerLog[] = []

  if (openShift) {
    const [totalsRes, logsRes] = await Promise.all([
      supabase.rpc('get_live_shift_totals', { p_shift_id: openShift.id }),
      supabase
        .from('cash_drawer_logs')
        .select('id, entry_type, amount, reason, created_at')
        .eq('shift_id', openShift.id)
        .order('created_at', { ascending: false })
        .limit(20),
    ])
    if (!totalsRes.error && totalsRes.data) {
      liveTotals = totalsRes.data as LiveTotals
    }
    if (!logsRes.error && logsRes.data) {
      drawerLogs = logsRes.data as DrawerLog[]
    }
  }
  const totals: LiveTotals | null = liveTotals

  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined
  const errorMsg = typeof query.error === 'string' ? ERRORS[query.error] : undefined

  return (
    <>
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c52031]">
          Cash Drawer · {outletCtx.activeOutletName}
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Shift Day-Close &amp; Z-Report
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#64748b]">
          Track opening cash float, mid-shift Cash In/Out entries, live payment totals, and closing cash variance.
        </p>
      </header>

      {missingMigration && (
        <div className="mb-6 rounded-xl border border-[#c52031]/30 bg-[#fdf5f6] px-5 py-4 text-sm text-[#09151f]">
          Run <code className="rounded bg-white px-1.5 py-0.5 text-xs">supabase/migrations/20270102010000_shifts_z_report.sql</code> in Supabase SQL Editor.
        </div>
      )}
      {notice && (
        <p role="status" className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {notice}
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errorMsg}
        </p>
      )}

      {!openShift ? (
        <section className={`${cardClass} mb-8`}>
          <h2 className="font-serif text-xl font-semibold text-ink">Open New Shift</h2>
          <p className="mt-1 text-xs text-[#64748b]">
            Enter the starting cash float inside the counter drawer to begin tracking sales and cash variance.
          </p>
          <form action={openShiftAction} className="mt-4 grid gap-3 sm:grid-cols-[200px_1fr_auto] sm:items-end">
            <label className="space-y-1.5">
              <span className={labelClass}>Opening Float (₹)</span>
              <input name="opening_cash" type="number" min="0" step="0.01" defaultValue="0" required className={inputClass} />
            </label>
            <label className="space-y-1.5">
              <span className={labelClass}>Notes (optional)</span>
              <input name="notes" type="text" maxLength={300} placeholder="Morning shift" className={inputClass} />
            </label>
            <button type="submit" disabled={missingMigration} className={`${primaryButtonClass} disabled:opacity-50`}>
              Open Shift
            </button>
          </form>
        </section>
      ) : (
        <div className="mb-8 space-y-6">
          <section className="pp-hero-gradient rounded-2xl p-6 text-white sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="rounded-full bg-[#c52031] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                  Shift Open
                </span>
                <p className="mt-2 text-xs text-[#9eaab4]">
                  Opened {dtFmt.format(new Date(openShift.opened_at))} · {totals?.total_bills ?? 0} bills since start
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9eaab4]">
                  Expected Cash in Drawer
                </p>
                <p className="font-serif text-3xl font-semibold text-white">
                  {money.format(Number(totals?.expected_cash ?? openShift.opening_cash))}
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Opening Float', val: Number(openShift.opening_cash) },
                { label: 'Cash Sales', val: Number(totals?.cash_sales ?? 0) },
                { label: 'UPI Sales', val: Number(totals?.upi_sales ?? 0) },
                { label: 'Card Sales', val: Number(totals?.card_sales ?? 0) },
                { label: 'Cash In', val: Number(totals?.cash_in ?? 0) },
                { label: 'Cash Out', val: Number(totals?.cash_out ?? 0) },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-xl border border-white/10 bg-[#122333] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9eaab4]">{kpi.label}</p>
                  <p className="mt-1 font-mono text-sm font-bold text-white">{money.format(kpi.val)}</p>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className={cardClass}>
              <h2 className="font-serif text-xl font-semibold text-ink">Cash Drawer In / Out</h2>
              <form action={cashDrawerAction} className="mt-4 space-y-3">
                <input type="hidden" name="shift_id" value={openShift.id} />
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1.5">
                    <span className={labelClass}>Type</span>
                    <select name="entry_type" defaultValue="cash_out" className={inputClass}>
                      <option value="cash_out">Cash Out (Paid Out)</option>
                      <option value="cash_in">Cash In (Float Added)</option>
                    </select>
                  </label>
                  <label className="space-y-1.5">
                    <span className={labelClass}>Amount (₹)</span>
                    <input name="amount" type="number" min="0.01" step="0.01" required className={inputClass} />
                  </label>
                </div>
                <label className="block space-y-1.5">
                  <span className={labelClass}>Reason</span>
                  <input name="reason" type="text" required maxLength={200} placeholder="e.g. Milk purchase / change float" className={inputClass} />
                </label>
                <button type="submit" className={`w-full ${primaryButtonClass}`}>
                  Record Drawer Entry
                </button>
              </form>

              {drawerLogs.length > 0 && (
                <div className="mt-5 divide-y divide-[#e5e7eb] border-t border-[#e5e7eb] pt-2">
                  {drawerLogs.map((log) => (
                    <div key={log.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                      <div>
                        <p className="font-semibold text-ink">{log.reason}</p>
                        <p className="text-[#64748b]">{dtFmt.format(new Date(log.created_at))}</p>
                      </div>
                      <span className={`font-mono font-bold ${log.entry_type === 'cash_in' ? 'text-emerald-700' : 'text-[#c52031]'}`}>
                        {log.entry_type === 'cash_in' ? '+' : '−'}{money.format(Number(log.amount))}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className={cardClass}>
              <h2 className="font-serif text-xl font-semibold text-ink">Close Shift (Z-Report)</h2>
              <p className="mt-1 text-xs text-[#64748b]">
                Count actual physical cash in the drawer. System automatically records short/excess variance.
              </p>
              <form action={closeShiftAction} className="mt-4 space-y-3">
                <input type="hidden" name="shift_id" value={openShift.id} />
                <label className="block space-y-1.5">
                  <span className={labelClass}>Actual Closing Cash (₹)</span>
                  <input
                    name="closing_cash"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    defaultValue={Number(totals?.expected_cash ?? openShift.opening_cash)}
                    className={inputClass}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className={labelClass}>Closing Note (optional)</span>
                  <input name="notes" type="text" maxLength={300} placeholder="Handed over to night manager" className={inputClass} />
                </label>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center rounded-lg bg-[#09151f] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#c52031]"
                >
                  Close Shift &amp; Generate Z-Report
                </button>
              </form>
            </section>
          </div>
        </div>
      )}

      <section className={cardClass}>
        <h2 className="font-serif text-xl font-semibold text-ink">Past Z-Reports ({closedShifts.length})</h2>
        {closedShifts.length === 0 ? (
          <p className="mt-3 text-sm text-[#64748b]">No closed shifts yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#e5e7eb] text-left text-[11px] uppercase tracking-wider text-[#64748b]">
                  <th className="py-2 pr-3 font-bold">Shift Window</th>
                  <th className="py-2 pr-3 text-right font-bold">Bills</th>
                  <th className="py-2 pr-3 text-right font-bold">Cash Sales</th>
                  <th className="py-2 pr-3 text-right font-bold">UPI + Card</th>
                  <th className="py-2 pr-3 text-right font-bold">Expected</th>
                  <th className="py-2 pr-3 text-right font-bold">Actual</th>
                  <th className="py-2 text-right font-bold">Variance</th>
                </tr>
              </thead>
              <tbody>
                {closedShifts.map((s) => {
                  const v = Number(s.variance ?? 0)
                  return (
                    <tr key={s.id} className="border-b border-dashed border-[#e5e7eb] last:border-0">
                      <td className="py-3 pr-3 text-xs">
                        <p className="font-semibold text-ink">{dtFmt.format(new Date(s.opened_at))}</p>
                        {s.closed_at && <p className="text-[#64748b]">Closed {dtFmt.format(new Date(s.closed_at))}</p>}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono text-xs">{s.total_bills}</td>
                      <td className="py-3 pr-3 text-right font-mono text-xs">{money.format(Number(s.cash_sales))}</td>
                      <td className="py-3 pr-3 text-right font-mono text-xs">{money.format(Number(s.upi_sales) + Number(s.card_sales))}</td>
                      <td className="py-3 pr-3 text-right font-mono text-xs">{money.format(Number(s.expected_cash))}</td>
                      <td className="py-3 pr-3 text-right font-mono text-xs font-bold">{money.format(Number(s.closing_cash ?? 0))}</td>
                      <td className={`py-3 text-right font-mono text-xs font-bold ${v === 0 ? 'text-emerald-700' : v < 0 ? 'text-[#c52031]' : 'text-amber-700'}`}>
                        {v > 0 ? '+' : ''}{money.format(v)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
