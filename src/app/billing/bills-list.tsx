'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { inputClass } from '@/app/menu/styles'

export type BillingListItem = {
  id: string
  bill_number: string
  table_name: string
  order_type?: string | null
  status?: string | null
  customer_name?: string | null
  phone?: string | null
  total: number
  payment_mode: string
  created_at: string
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

export function BillsList({ bills }: { bills: BillingListItem[] }) {
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | 'dine_in' | 'takeaway' | 'delivery'>('all')
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'cash' | 'upi' | 'card'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'voided'>('all')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return bills.filter((bill) => {
      const ot = bill.order_type ?? 'dine_in'
      if (typeFilter !== 'all' && ot !== typeFilter) return false
      if (paymentFilter !== 'all' && bill.payment_mode !== paymentFilter) return false
      if (statusFilter === 'active' && bill.status === 'voided') return false
      if (statusFilter === 'voided' && bill.status !== 'voided') return false
      if (!q) return true
      return (
        bill.bill_number.toLowerCase().includes(q) ||
        bill.table_name.toLowerCase().includes(q) ||
        (bill.customer_name ?? '').toLowerCase().includes(q) ||
        (bill.phone ?? '').toLowerCase().includes(q)
      )
    })
  }, [bills, search, typeFilter, paymentFilter, statusFilter])

  const summary = useMemo(() => {
    let activeTotal = 0
    let activeCount = 0
    for (const b of filtered) {
      if (b.status !== 'voided') {
        activeTotal += b.total
        activeCount += 1
      }
    }
    return { activeTotal, activeCount }
  }, [filtered])

  const hasFilters =
    search.trim() !== '' ||
    typeFilter !== 'all' ||
    paymentFilter !== 'all' ||
    statusFilter !== 'all'

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold">Saved bills</h2>
          <p className="mt-0.5 text-xs text-ink/55">
            Showing {filtered.length} of {bills.length} recent bills · Active total:{' '}
            <span className="font-mono font-bold text-ink">
              {priceFormatter.format(summary.activeTotal)}
            </span>{' '}
            ({summary.activeCount})
          </p>
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearch('')
              setTypeFilter('all')
              setPaymentFilter('all')
              setStatusFilter('all')
            }}
            className="rounded-lg border border-[#e5e7eb] bg-white px-3 py-1.5 text-xs font-semibold text-[#c52031] transition hover:border-[#c52031]"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Search & Filters */}
      <div className="mb-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1fr_150px_140px_140px]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search bill #, table, guest name or phone..."
          className={`${inputClass} py-2 text-xs`}
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
          aria-label="Filter by order type"
          className={`${inputClass} py-2 text-xs`}
        >
          <option value="all">All Order Types</option>
          <option value="dine_in">Dine-In</option>
          <option value="takeaway">Takeaway</option>
          <option value="delivery">Delivery</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value as typeof paymentFilter)}
          aria-label="Filter by payment mode"
          className={`${inputClass} py-2 text-xs`}
        >
          <option value="all">All Payments</option>
          <option value="cash">Cash</option>
          <option value="upi">UPI</option>
          <option value="card">Card</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          aria-label="Filter by bill status"
          className={`${inputClass} py-2 text-xs`}
        >
          <option value="all">All Status</option>
          <option value="active">Active / Paid</option>
          <option value="voided">Voided Only</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[1.75rem] border border-dashed border-ink/15 bg-white/60 px-6 py-12 text-center">
          <p className="font-serif text-2xl font-semibold">
            {bills.length === 0 ? 'No bills saved yet.' : 'No matching bills found.'}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink/65">
            {bills.length === 0
              ? 'Open a table, save an order, then click Create bill.'
              : 'Try a different bill number, phone, or clear the filters above.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((bill) => (
            <article
              key={bill.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-white px-5 py-4 shadow-[0_12px_35px_-25px_rgba(29,26,22,0.35)]"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p
                    className={`font-mono text-sm font-bold ${
                      bill.status === 'voided' ? 'line-through text-ink/45' : 'text-ink'
                    }`}
                  >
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
                  {bill.table_name}
                  {bill.customer_name && bill.customer_name !== bill.table_name
                    ? ` · ${bill.customer_name}`
                    : ''}
                  {bill.phone ? ` · ${bill.phone}` : ''} ·{' '}
                  {dateFormatter.format(new Date(bill.created_at))}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-ink/65">
                  {paymentLabels[bill.payment_mode] ?? bill.payment_mode}
                </span>
                <span className="text-sm font-bold text-ink">
                  {priceFormatter.format(bill.total)}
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
  )
}
