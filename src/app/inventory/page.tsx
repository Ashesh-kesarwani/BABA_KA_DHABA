import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { adjustStockAction, saveStock } from './actions'
import { cardClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'

export const metadata: Metadata = { title: 'Inventory' }

const dtFmt = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

type StockItem = {
  id: string
  name: string
  unit: string
  quantity: number
  low_stock_limit: number
  unit_cost?: number | string | null
}

type InventoryLogRow = {
  id: string
  stock_name: string
  change_type: string
  quantity_delta: number | string
  quantity_after: number | string
  unit: string
  reason: string
  created_at: string
}

const LOG_BADGES: Record<string, string> = {
  manual_adjust: 'bg-amber-100 text-amber-800',
  auto_deduct: 'bg-moss/12 text-moss',
  purchase: 'bg-sky-100 text-sky-800',
  wastage: 'bg-red-100 text-red-700',
  low_stock_alert: 'bg-red-100 text-red-700',
  void_restock: 'bg-emerald-100 text-emerald-800',
}

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session || !isAdminOrManagerRole(session.profile.role)) redirect('/dashboard')
  const isAdmin = session.profile.role === 'admin'
  const m = MESSAGES[lang]
  const query = await searchParams

  const { supabase } = session
  const outletCtx = await resolveActiveOutlet(session)

  let stocksQuery = supabase.from('stock_items').select('*').order('name')
  let logsQuery = supabase
    .from('inventory_logs')
    .select('id, stock_name, change_type, quantity_delta, quantity_after, unit, reason, created_at')
    .order('created_at', { ascending: false })
    .limit(25)

  if (outletCtx.activeOutletId) {
    stocksQuery = stocksQuery.eq('outlet_id', outletCtx.activeOutletId)
    logsQuery = logsQuery.eq('outlet_id', outletCtx.activeOutletId)
  }

  const [{ data: stocksData }, logsRes] = await Promise.all([stocksQuery, logsQuery])
  const stocks = (stocksData ?? []) as StockItem[]
  const lowStocks = stocks.filter((s) => Number(s.quantity) <= Number(s.low_stock_limit))
  const missingStep4 = isMissingSchemaError(logsRes.error)
  const logs = missingStep4 ? [] : ((logsRes.data ?? []) as InventoryLogRow[])

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Inventory · {outletCtx.activeOutletName}
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold">{m.inventoryTitle}</h1>
          <p className="mt-2 text-ink/65">
            Track raw materials, unit cost, manual adjustments, recipe deductions, and low-stock alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/inventory/audit"
            className="rounded-full bg-[#c52031] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#a51b29]"
          >
            Physical Stock Audit →
          </Link>
          <Link
            href="/menu"
            className="rounded-full border border-ink/15 bg-white px-4 py-2 text-xs font-bold text-ink transition hover:border-ember hover:text-ember"
          >
            Manage Dish Recipes →
          </Link>
        </div>
      </header>

      {missingStep4 && (
        <div className="mb-6 rounded-2xl border border-ember/30 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          Run <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">supabase/migrations/20261231030000_recipes_auto_deduct.sql</code> in Supabase SQL Editor to enable unit costs, audited stock adjustments, and inventory logs.
        </div>
      )}

      {query.notice && (
        <p role="status" className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss">
          {query.notice === 'adjusted' ? 'Stock adjusted and logged in audit trail.' : 'Stock item saved.'}
        </p>
      )}
      {query.error && (
        <p role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {query.error === 'invalid' ? 'Enter a valid quantity and adjustment reason.' : 'Could not save stock update.'}
        </p>
      )}

      {lowStocks.length > 0 && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
          <p className="font-bold">Low-Stock Warning ({lowStocks.length} item{lowStocks.length === 1 ? '' : 's'})</p>
          <p className="mt-1 text-xs">
            {lowStocks.map((s) => `${s.name} (${s.quantity} ${s.unit})`).join(' · ')}
          </p>
        </div>
      )}

      {isAdmin && (
        <section className={`${cardClass} mb-8`}>
          <h2 className="mb-4 font-serif text-xl font-semibold">New raw material</h2>
          <form action={saveStock} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input name="name" placeholder="Item name (e.g. Paneer)" className={inputClass} required />
            <select name="unit" className={inputClass} required>
              {['kg', 'gm', 'ltr', 'ml', 'pcs'].map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
            <input name="quantity" type="number" step="0.001" min="0" placeholder="Opening qty" className={inputClass} required />
            <input name="low_stock_limit" type="number" step="0.001" min="0" placeholder="Reorder limit" className={inputClass} required />
            <input name="unit_cost" type="number" step="0.01" min="0" defaultValue="0" placeholder="Cost / unit (₹)" className={inputClass} />
            <button className={`${primaryButtonClass} sm:col-span-2 lg:col-span-5`}>Add Stock Item</button>
          </form>
        </section>
      )}

      {stocks.length === 0 ? (
        <section className={`${cardClass} text-center`}>
          <p className="font-serif text-xl font-semibold text-ink">No raw materials yet</p>
          <p className="mt-1 text-sm text-ink/60">
            Add your first stock item above (e.g., Paneer, Milk, Flour) to enable recipe mapping and auto stock deduction.
          </p>
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {stocks.map((s) => {
          const isLow = Number(s.quantity) <= Number(s.low_stock_limit)
          return (
            <article key={s.id} className={`${cardClass} ${isLow ? 'border-red-300 bg-red-50/60' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-bold text-ink">{s.name}</h3>
                {isLow && (
                  <span className="rounded-full bg-red-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-red-800">
                    Low Stock
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-ink/80">
                <span className="font-mono font-bold">{s.quantity} {s.unit}</span>
                <span className="text-xs text-ink/55"> · Limit: {s.low_stock_limit} {s.unit}</span>
              </p>
              {Number(s.unit_cost ?? 0) > 0 && (
                <p className="mt-0.5 text-xs font-semibold text-moss">
                  Cost: ₹{Number(s.unit_cost).toFixed(2)} / {s.unit}
                </p>
              )}

              {!missingStep4 && (
                <details className="mt-3 border-t border-dashed border-ink/10 pt-3">
                  <summary className="cursor-pointer text-xs font-bold text-ember hover:underline">
                    Adjust stock / cost
                  </summary>
                  <form action={adjustStockAction} className="mt-3 space-y-2">
                    <input type="hidden" name="stock_item_id" value={s.id} />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className={labelClass}>New Qty ({s.unit})</label>
                        <input name="new_quantity" type="number" step="0.001" min="0" defaultValue={s.quantity} required className={`mt-1 ${inputClass} py-1.5 text-xs`} />
                      </div>
                      <div>
                        <label className={labelClass}>Reorder Limit</label>
                        <input name="low_stock_limit" type="number" step="0.001" min="0" defaultValue={s.low_stock_limit} className={`mt-1 ${inputClass} py-1.5 text-xs`} />
                      </div>
                    </div>
                    <div>
                      <label className={labelClass}>Unit Cost (₹/{s.unit})</label>
                      <input name="unit_cost" type="number" step="0.01" min="0" defaultValue={Number(s.unit_cost ?? 0)} className={`mt-1 ${inputClass} py-1.5 text-xs`} />
                    </div>
                    <div>
                      <label className={labelClass}>Reason (audited)</label>
                      <input name="reason" type="text" required maxLength={200} placeholder="e.g. Morning stock count" className={`mt-1 ${inputClass} py-1.5 text-xs`} />
                    </div>
                    <button type="submit" className={`w-full ${primaryButtonClass} py-2 text-xs`}>
                      Save Adjustment
                    </button>
                  </form>
                </details>
              )}

              <Link href={`/inventory/recipe/${s.id}`} className="mt-3 inline-block text-xs font-bold text-moss hover:underline">
                View reverse recipes →
              </Link>
            </article>
          )
        })}
        </section>
      )}

      {logs.length > 0 && (
        <section className={`${cardClass} mt-8`}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Recent Inventory Log</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-ink/12 text-left text-[11px] uppercase tracking-wider text-ink/55">
                  <th className="py-2 pr-3 font-bold">Time (IST)</th>
                  <th className="py-2 pr-3 font-bold">Event</th>
                  <th className="py-2 pr-3 font-bold">Item</th>
                  <th className="py-2 pr-3 text-right font-bold">Delta</th>
                  <th className="py-2 pr-3 text-right font-bold">After</th>
                  <th className="py-2 font-bold">Reason</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-dashed border-ink/10 last:border-0">
                    <td className="py-2.5 pr-3 whitespace-nowrap text-xs text-ink/60">
                      {dtFmt.format(new Date(log.created_at))}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${LOG_BADGES[log.change_type] ?? 'bg-cream text-ink/70'}`}>
                        {log.change_type.replaceAll('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-xs font-semibold text-ink">{log.stock_name}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs">
                      {Number(log.quantity_delta) > 0 ? '+' : ''}
                      {Number(log.quantity_delta)} {log.unit}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs font-bold">
                      {Number(log.quantity_after)} {log.unit}
                    </td>
                    <td className="py-2.5 text-xs text-ink/65">{log.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}
