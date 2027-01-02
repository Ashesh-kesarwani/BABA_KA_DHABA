'use client'

import { useMemo, useState } from 'react'
import { cardClass, inputClass, primaryButtonClass } from '@/app/menu/styles'
import { applyStockAuditAction } from './actions'

export type AuditStockRow = {
  id: string
  name: string
  unit: string
  quantity: number
  low_stock_limit: number
  unit_cost: number
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function fmtQty(n: number) {
  return Number(n.toFixed(3)).toString()
}

export function StockAuditForm({ items }: { items: AuditStockRow[] }) {
  const [counts, setCounts] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [note, setNote] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) => item.name.toLowerCase().includes(q))
  }, [items, search])

  const stats = useMemo(() => {
    let counted = 0
    let matched = 0
    let shortages = 0
    let surplus = 0
    let netValue = 0
    const changed: { stock_item_id: string; physical_qty: number }[] = []

    for (const item of items) {
      const raw = (counts[item.id] ?? '').trim()
      if (raw === '') continue
      const phys = Number(raw)
      if (!Number.isFinite(phys) || phys < 0) continue

      counted += 1
      const delta = Math.round((phys - item.quantity) * 1000) / 1000
      if (Math.abs(delta) < 0.0005) {
        matched += 1
      } else {
        if (delta < 0) shortages += 1
        else surplus += 1
        netValue += delta * item.unit_cost
        changed.push({ stock_item_id: item.id, physical_qty: Math.round(phys * 1000) / 1000 })
      }
    }

    return { counted, matched, shortages, surplus, netValue, changed }
  }, [counts, items])

  function matchAllUncounted() {
    setCounts((prev) => {
      const next = { ...prev }
      for (const item of items) {
        if ((next[item.id] ?? '').trim() === '') {
          next[item.id] = fmtQty(item.quantity)
        }
      }
      return next
    })
  }

  return (
    <section className={cardClass}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">New Physical Count</h2>
          <p className="mt-1 text-xs text-ink/60">
            Leave uncounted items blank — only filled items with variance will be adjusted &amp; logged.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search raw material..."
            className={`${inputClass} w-48 py-2 text-xs`}
          />
          <button
            type="button"
            onClick={matchAllUncounted}
            className="rounded-lg border border-[#e5e7eb] bg-[#f8f9fa] px-3 py-2 text-xs font-semibold text-[#09151f] transition hover:border-[#c52031]"
          >
            Match Uncounted
          </button>
          <button
            type="button"
            onClick={() => setCounts({})}
            className="rounded-lg border border-[#e5e7eb] bg-white px-3 py-2 text-xs font-semibold text-[#64748b] transition hover:border-[#c52031] hover:text-[#c52031]"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Live Summary KPIs */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Counted</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-[#09151f]">
            {stats.counted} / {items.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Matched</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-[#09151f]">{stats.matched}</p>
        </div>
        <div className="rounded-xl border border-[#f8c6cd] bg-[#fdf5f6] px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#c52031]">Shortages</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-[#c52031]">{stats.shortages}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Surplus</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-emerald-700">{stats.surplus}</p>
        </div>
        <div className="rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] px-3.5 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Net Impact</p>
          <p
            className={`mt-0.5 font-mono text-lg font-bold ${
              stats.netValue < -0.005
                ? 'text-[#c52031]'
                : stats.netValue > 0.005
                  ? 'text-emerald-700'
                  : 'text-[#09151f]'
            }`}
          >
            {stats.netValue > 0 ? '+' : ''}
            {inr.format(stats.netValue)}
          </p>
        </div>
      </div>

      <form action={applyStockAuditAction}>
        <input type="hidden" name="entries_json" value={JSON.stringify(stats.changed)} />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-ink/15 text-left text-[11px] uppercase tracking-wider text-ink/55">
                <th className="py-2 pr-3 font-bold">Raw Material</th>
                <th className="py-2 pr-3 text-right font-bold">System Qty</th>
                <th className="py-2 pr-3 text-right font-bold">Unit Cost</th>
                <th className="py-2 pr-3 font-bold">Physical Count</th>
                <th className="py-2 pr-3 text-right font-bold">Variance</th>
                <th className="py-2 text-right font-bold">Value Impact</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const raw = (counts[item.id] ?? '').trim()
                const parsed = raw === '' ? null : Number(raw)
                const valid = parsed !== null && Number.isFinite(parsed) && parsed >= 0
                const delta = valid ? Math.round((parsed - item.quantity) * 1000) / 1000 : null
                const valImpact = delta !== null ? delta * item.unit_cost : null

                return (
                  <tr key={item.id} className="border-b border-dashed border-ink/10 last:border-0">
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-ink">{item.name}</p>
                      <p className="text-[11px] text-ink/50">
                        Unit: {item.unit} · Limit: {fmtQty(item.low_stock_limit)}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs font-semibold text-ink/80">
                      {fmtQty(item.quantity)} {item.unit}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs text-ink/60">
                      {item.unit_cost > 0 ? inr.format(item.unit_cost) : '—'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          value={counts[item.id] ?? ''}
                          onChange={(e) =>
                            setCounts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder={fmtQty(item.quantity)}
                          aria-label={`Physical count for ${item.name}`}
                          className={`${inputClass} w-28 py-1.5 text-right font-mono text-xs`}
                        />
                        <span className="text-[11px] text-ink/50">{item.unit}</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs font-bold">
                      {delta === null ? (
                        <span className="text-ink/30">—</span>
                      ) : Math.abs(delta) < 0.0005 ? (
                        <span className="text-ink/50">0 {item.unit}</span>
                      ) : (
                        <span className={delta < 0 ? 'text-[#c52031]' : 'text-emerald-700'}>
                          {delta > 0 ? '+' : ''}
                          {fmtQty(delta)} {item.unit}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs font-semibold">
                      {valImpact === null || item.unit_cost <= 0 ? (
                        <span className="text-ink/30">—</span>
                      ) : Math.abs(valImpact) < 0.005 ? (
                        <span className="text-ink/50">{inr.format(0)}</span>
                      ) : (
                        <span className={valImpact < 0 ? 'text-[#c52031]' : 'text-emerald-700'}>
                          {valImpact > 0 ? '+' : ''}
                          {inr.format(valImpact)}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4">
          <input
            type="text"
            name="audit_note"
            maxLength={120}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Audit note (e.g. Sunday closing count)"
            className={`${inputClass} max-w-sm py-2 text-xs`}
          />
          <button
            type="submit"
            disabled={stats.counted === 0}
            className={`${primaryButtonClass} px-5 py-2.5 text-xs disabled:opacity-45`}
          >
            Apply Audit &amp; Reconcile ({stats.changed.length})
          </button>
        </div>
      </form>
    </section>
  )
}
