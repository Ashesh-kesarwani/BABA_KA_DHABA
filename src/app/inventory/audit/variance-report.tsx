'use client'

import { useMemo, useState } from 'react'
import { cardClass } from '@/app/menu/styles'

export type VarianceLogEntry = {
  id: string
  stock_name: string
  change_type: string
  quantity_delta: number
  quantity_after: number
  unit: string
  reason: string
  created_at: string
  estimated_value: number
  is_audit: boolean
}

const dtFmt = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function csvCell(value: string | number) {
  const s = String(value ?? '')
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return `"${safe.replace(/"/g, '""')}"`
}

export function VarianceReport({
  rows,
  outletName,
}: {
  rows: VarianceLogEntry[]
  outletName: string
}) {
  const [filter, setFilter] = useState<'all' | 'audit' | 'manual' | 'wastage'>('all')

  const visible = useMemo(() => {
    if (filter === 'audit') return rows.filter((r) => r.is_audit)
    if (filter === 'manual') return rows.filter((r) => r.change_type === 'manual_adjust' && !r.is_audit)
    if (filter === 'wastage') return rows.filter((r) => r.change_type === 'wastage')
    return rows
  }, [filter, rows])

  const totals = useMemo(() => {
    let shortageVal = 0
    let surplusVal = 0
    for (const r of visible) {
      if (r.estimated_value < 0) shortageVal += Math.abs(r.estimated_value)
      else if (r.estimated_value > 0) surplusVal += r.estimated_value
    }
    return { shortageVal, surplusVal, netVal: surplusVal - shortageVal }
  }, [visible])

  function exportCsv() {
    const header = [
      'Timestamp (IST)',
      'Type',
      'Raw Material',
      'Delta',
      'Unit',
      'Qty After',
      'Est. Value (INR)',
      'Reason',
    ]
    const body = visible.map((r) => [
      dtFmt.format(new Date(r.created_at)),
      r.is_audit ? 'Physical Audit' : r.change_type.replaceAll('_', ' '),
      r.stock_name,
      r.quantity_delta,
      r.unit,
      r.quantity_after,
      r.estimated_value.toFixed(2),
      r.reason,
    ])
    const csv = '\uFEFF' + [header, ...body].map((line) => line.map(csvCell).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `stock-variance-${outletName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'outlet'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className={`${cardClass} mt-6`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Variance &amp; Shrinkage Report (Last 30 Days)
          </h2>
          <p className="mt-0.5 text-xs text-ink/60">
            Estimated ₹ values use each item&apos;s current unit cost.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['all', 'All'],
              ['audit', 'Physical Audit'],
              ['manual', 'Manual Adjust'],
              ['wastage', 'Wastage'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                filter === key
                  ? 'bg-[#c52031] text-white'
                  : 'border border-[#e5e7eb] bg-[#f8f9fa] text-[#09151f] hover:border-[#c52031]'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={exportCsv}
            disabled={visible.length === 0}
            className="rounded-lg border border-[#09151f]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#09151f] transition hover:border-[#c52031] disabled:opacity-40"
          >
            Export CSV ↓
          </button>
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#f8c6cd] bg-[#fdf5f6] px-4 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#c52031]">
            Total Shortage / Wastage Value
          </p>
          <p className="mt-0.5 font-mono text-lg font-bold text-[#c52031]">
            −{inr.format(totals.shortageVal)}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
            Total Surplus Value
          </p>
          <p className="mt-0.5 font-mono text-lg font-bold text-emerald-700">
            +{inr.format(totals.surplusVal)}
          </p>
        </div>
        <div className="rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] px-4 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
            Net Variance Impact
          </p>
          <p
            className={`mt-0.5 font-mono text-lg font-bold ${
              totals.netVal < -0.005
                ? 'text-[#c52031]'
                : totals.netVal > 0.005
                  ? 'text-emerald-700'
                  : 'text-[#09151f]'
            }`}
          >
            {totals.netVal > 0 ? '+' : ''}
            {inr.format(totals.netVal)}
          </p>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-ink/15 bg-cream/40 px-4 py-8 text-center text-sm text-ink/55">
          No variance or wastage logs found in this filter for the last 30 days.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-ink/12 text-left text-[11px] uppercase tracking-wider text-ink/55">
                <th className="py-2 pr-3 font-bold">Time (IST)</th>
                <th className="py-2 pr-3 font-bold">Type</th>
                <th className="py-2 pr-3 font-bold">Item</th>
                <th className="py-2 pr-3 text-right font-bold">Delta</th>
                <th className="py-2 pr-3 text-right font-bold">After</th>
                <th className="py-2 pr-3 text-right font-bold">Est. ₹</th>
                <th className="py-2 font-bold">Reason</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id} className="border-b border-dashed border-ink/10 last:border-0">
                  <td className="py-2.5 pr-3 whitespace-nowrap text-xs text-ink/60">
                    {dtFmt.format(new Date(r.created_at))}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        r.is_audit
                          ? 'bg-[#c52031]/12 text-[#c52031]'
                          : r.change_type === 'wastage'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {r.is_audit ? 'Physical Audit' : r.change_type.replaceAll('_', ' ')}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-xs font-semibold text-ink">{r.stock_name}</td>
                  <td
                    className={`py-2.5 pr-3 text-right font-mono text-xs font-bold ${
                      r.quantity_delta < 0 ? 'text-[#c52031]' : 'text-emerald-700'
                    }`}
                  >
                    {r.quantity_delta > 0 ? '+' : ''}
                    {r.quantity_delta} {r.unit}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono text-xs">
                    {r.quantity_after} {r.unit}
                  </td>
                  <td
                    className={`py-2.5 pr-3 text-right font-mono text-xs font-semibold ${
                      r.estimated_value < 0
                        ? 'text-[#c52031]'
                        : r.estimated_value > 0
                          ? 'text-emerald-700'
                          : 'text-ink/40'
                    }`}
                  >
                    {Math.abs(r.estimated_value) < 0.005
                      ? '—'
                      : `${r.estimated_value > 0 ? '+' : ''}${inr.format(r.estimated_value)}`}
                  </td>
                  <td className="py-2.5 text-xs text-ink/65">{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
