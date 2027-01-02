'use client'

import { useMemo, useState } from 'react'
import { cardClass, ghostButtonClass, inputClass } from '@/app/menu/styles'
import { adjustLoyalty } from './actions'

export type CustomerDirectoryRow = {
  id: string
  name: string
  phone: string
  email: string
  loyalty_points: number
  notes: string
}

function csvCell(value: string | number) {
  const s = String(value ?? '')
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return `"${safe.replace(/"/g, '""')}"`
}

function buildLoyaltyWaHref(c: CustomerDirectoryRow) {
  const digits = String(c.phone ?? '').replace(/[^0-9]/g, '')
  const waPhone = digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : ''
  if (!waPhone) return ''
  const msg = `Hi ${c.name}, you currently have *${c.loyalty_points} loyalty points* (= ₹${c.loyalty_points} off) at BABA KA DHABA! Visit us soon and redeem them on your next bill.`
  return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
}

export function CustomersDirectory({ customers }: { customers: CustomerDirectoryRow[] }) {
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'recent' | 'points' | 'name'>('recent')
  const [tier, setTier] = useState<'all' | 'has_points' | 'vip'>('all')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = customers.filter((c) => {
      if (tier === 'has_points' && c.loyalty_points <= 0) return false
      if (tier === 'vip' && c.loyalty_points < 50) return false
      if (!q) return true
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q)
      )
    })

    if (sortBy === 'points') {
      return [...list].sort((a, b) => b.loyalty_points - a.loyalty_points)
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name))
    }
    return list
  }, [customers, search, sortBy, tier])

  const totalPoints = useMemo(
    () => filtered.reduce((sum, c) => sum + Math.max(0, c.loyalty_points), 0),
    [filtered],
  )

  function exportCsv() {
    const header = ['Name', 'Phone', 'Email', 'Loyalty Points', 'Preference Notes']
    const body = filtered.map((c) => [c.name, c.phone, c.email, c.loyalty_points, c.notes])
    const csv = '\uFEFF' + [header, ...body].map((row) => row.map(csvCell).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'baba-ka-dhaba-customers.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className={cardClass}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">Customers &amp; Loyalty</h2>
          <p className="mt-0.5 text-xs text-ink/55">
            Showing {filtered.length} of {customers.length} · Total balance:{' '}
            <span className="font-mono font-bold text-moss">{totalPoints} pts (₹{totalPoints})</span>
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={filtered.length === 0}
          className="rounded-lg border border-ink/15 bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-[#c52031] disabled:opacity-40"
        >
          Export CSV ↓
        </button>
      </div>

      {customers.length > 0 && (
        <div className="mb-4 grid gap-2.5 sm:grid-cols-[1fr_145px_145px]">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email or notes..."
            className={`${inputClass} py-2 text-xs`}
          />
          <select
            value={tier}
            onChange={(e) => setTier(e.target.value as typeof tier)}
            aria-label="Filter by loyalty tier"
            className={`${inputClass} py-2 text-xs`}
          >
            <option value="all">All Guests</option>
            <option value="has_points">Has Points (&gt;0)</option>
            <option value="vip">VIP (50+ pts)</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort customers"
            className={`${inputClass} py-2 text-xs`}
          >
            <option value="recent">Newest First</option>
            <option value="points">Highest Points</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="text-sm text-ink/55">
          {customers.length === 0 ? 'No customers saved yet.' : 'No customers match your filter.'}
        </p>
      ) : (
        <div className="divide-y divide-ink/10">
          {filtered.map((c) => {
            const waHref = buildLoyaltyWaHref(c)
            return (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink">{c.name}</p>
                    {c.loyalty_points >= 50 && (
                      <span className="rounded-full bg-[#fdf5f6] border border-[#f8c6cd] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#c52031]">
                        VIP
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink/65">
                    {c.phone} {c.email ? `· ${c.email}` : ''}
                  </p>
                  {c.notes && <p className="text-[11px] italic text-ink/45">{c.notes}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-moss/10 px-3 py-1 font-mono text-xs font-bold text-moss">
                    {c.loyalty_points} pts
                  </span>
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-[#22c55e]/40 bg-[#f0fdf4] px-2.5 py-1 text-[11px] font-semibold text-[#15803d] transition hover:bg-[#22c55e] hover:text-white"
                    >
                      WhatsApp ↗
                    </a>
                  )}
                  <form action={adjustLoyalty}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="current_points" value={c.loyalty_points} />
                    <input type="hidden" name="delta" value="10" />
                    <button type="submit" className={ghostButtonClass}>+10</button>
                  </form>
                  <form action={adjustLoyalty}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="current_points" value={c.loyalty_points} />
                    <input type="hidden" name="delta" value="-10" />
                    <button type="submit" className={ghostButtonClass}>-10</button>
                  </form>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
