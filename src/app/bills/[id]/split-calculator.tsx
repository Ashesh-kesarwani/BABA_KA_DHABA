'use client'

import { useState } from 'react'

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const QUICK_SPLITS = [2, 3, 4, 5, 6]

export function SplitCalculator({
  billNumber,
  tableName,
  total,
  phone,
}: {
  billNumber: string
  tableName: string
  total: number
  phone?: string | null
}) {
  const [guests, setGuests] = useState(2)
  const [copied, setCopied] = useState(false)

  const totalPaise = Math.round(total * 100)
  const basePaise = Math.floor(totalPaise / guests)
  const remainderPaise = totalPaise - basePaise * guests
  const baseShare = basePaise / 100
  const higherShare = (basePaise + 1) / 100
  const higherCount = remainderPaise
  const baseCount = guests - higherCount

  const summaryText = [
    `*BABA KA DHABA — Split Bill*`,
    `Bill: ${billNumber} (${tableName})`,
    `Total: ${inr.format(total)} ÷ ${guests} guests`,
    higherCount > 0
      ? `${higherCount} ${higherCount === 1 ? 'person pays' : 'people pay'} ${inr.format(higherShare)}, ${baseCount} ${baseCount === 1 ? 'person pays' : 'people pay'} ${inr.format(baseShare)}`
      : `Each person pays: *${inr.format(baseShare)}*`,
  ].join('\n')

  const rawDigits = String(phone ?? '').replace(/[^0-9]/g, '')
  const waPhone = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits.length >= 11 ? rawDigits : ''
  const waHref = `https://wa.me/${waPhone}?text=${encodeURIComponent(summaryText)}`

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(summaryText.replace(/\*/g, ''))
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="mt-6 rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-sm print:hidden">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-xl font-semibold text-ink">Equal Split Calculator</h2>
          <p className="mt-1 text-xs text-ink/60">
            Split {inr.format(total)} equally across guests (exact to the paisa).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGuests((n) => Math.max(2, n - 1))}
            disabled={guests <= 2}
            aria-label="Decrease guests"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e5e7eb] bg-[#f8f9fa] text-base font-bold text-[#09151f] transition hover:border-[#c52031] disabled:opacity-40"
          >
            −
          </button>
          <span className="min-w-[68px] text-center font-mono text-sm font-bold text-[#09151f]">
            {guests} guests
          </span>
          <button
            type="button"
            onClick={() => setGuests((n) => Math.min(20, n + 1))}
            disabled={guests >= 20}
            aria-label="Increase guests"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e5e7eb] bg-[#f8f9fa] text-base font-bold text-[#09151f] transition hover:border-[#c52031] disabled:opacity-40"
          >
            +
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {QUICK_SPLITS.map((count) => (
          <button
            key={count}
            type="button"
            onClick={() => setGuests(count)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              guests === count
                ? 'bg-[#c52031] text-white'
                : 'border border-[#e5e7eb] bg-[#f8f9fa] text-[#09151f] hover:border-[#c52031]'
            }`}
          >
            ÷ {count}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#f8c6cd] bg-[#fdf5f6] px-4 py-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748b]">
            Per Person Share
          </p>
          <p className="mt-0.5 font-serif text-2xl font-semibold text-[#c52031]">
            {inr.format(baseShare)}
          </p>
          {higherCount > 0 && (
            <p className="mt-0.5 text-[11px] text-[#64748b]">
              To match {inr.format(total)} exactly: {higherCount}{' '}
              {higherCount === 1 ? 'person pays' : 'people pay'} {inr.format(higherShare)},{' '}
              {baseCount} {baseCount === 1 ? 'person pays' : 'people pay'} {inr.format(baseShare)}.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-lg border border-[#e5e7eb] bg-white px-3.5 py-2 text-xs font-semibold text-[#09151f] transition hover:border-[#c52031]"
          >
            {copied ? 'Copied!' : 'Copy Split'}
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-[#22c55e]/40 bg-[#f0fdf4] px-3.5 py-2 text-xs font-semibold text-[#15803d] transition hover:bg-[#22c55e] hover:text-white"
          >
            WhatsApp Split ↗
          </a>
        </div>
      </div>
    </section>
  )
}
