'use client'

import { useState } from 'react'

type TabId = 'billing' | 'kitchen' | 'inventory' | 'reports'

const TABS: {
  id: TabId
  label: string
  title: string
  description: string
  bullets: string[]
  rows: { label: string; value: string; tone?: 'moss' | 'ember' }[]
  footer: string
}[] = [
  {
    id: 'billing',
    label: 'Billing & Tables',
    title: 'Tap dishes, apply discounts, print GST bills.',
    description:
      'Every table holds one clean open order with live price snapshots. Close it in Cash, UPI, or Card with sequential DD-XXXXXX invoices.',
    bullets: [
      'Automatic CGST & SGST breakdown from Admin GST rate',
      'Flat amount or percentage discounts validated on server',
      'Table Shift & Bill Splitter inside Operations Desk',
    ],
    rows: [
      { label: 'Table 04 · 1× Paneer Tikka', value: '₹320.00' },
      { label: 'Table 04 · 2× Butter Naan', value: '₹180.00' },
      { label: 'CGST 2.5% + SGST 2.5%', value: '₹25.00' },
      { label: 'Grand Total (UPI)', value: '₹525.00', tone: 'moss' },
    ],
    footer: 'Bill #DD-001042 · Ready to print',
  },
  {
    id: 'kitchen',
    label: 'Kitchen (KDS)',
    title: 'Fire only new items straight to the live kitchen screen.',
    description:
      'No duplicate cooking. BABA KA DHABA creates KOT batches with only unsent items, updates in real time, and prints price-free slips.',
    bullets: [
      'Realtime kitchen updates via Supabase Realtime',
      'One-click Mark Ready status for chefs & runners',
      'Clean thermal-friendly KOT print layout without prices',
    ],
    rows: [
      { label: 'KOT #048 · Table 04', value: 'Cooking', tone: 'ember' },
      { label: '2× Masala Chai', value: 'Ready', tone: 'moss' },
      { label: '1× Dal Makhani', value: 'In pan' },
      { label: 'KOT #049 · Table 07 (new)', value: 'Queued' },
    ],
    footer: 'Live KDS · Runs in any tablet browser',
  },
  {
    id: 'inventory',
    label: 'Inventory & PO',
    title: 'Track stock units, recipes, purchase orders & wastage.',
    description:
      'Link every dish to raw ingredients once. When a bill is saved, stock deducts automatically — and low-stock items flag before rush hour.',
    bullets: [
      'Supports kg, gm, ltr, ml, and pcs measurements',
      'Vendors & Purchase Orders auto-increment stock',
      'Wastage logs safely deduct spoiled or spilled stock',
    ],
    rows: [
      { label: 'Paneer (Dairy)', value: '8.5 kg', tone: 'moss' },
      { label: 'Basmati Rice', value: 'Low · 2.0 kg', tone: 'ember' },
      { label: 'Cooking Oil', value: '14.0 ltr', tone: 'moss' },
      { label: 'PO #104 · Fresh Dairy Co.', value: '+5.0 kg' },
    ],
    footer: 'Auto-deduct linked to create_bill()',
  },
  {
    id: 'reports',
    label: 'GST & Reports',
    title: 'IST sales clarity, staff tracking & one-click CSV export.',
    description:
      'See paid bills split by Cash, UPI, and Card, inspect hourly peak demand, and download GST-ready CSV sheets for your accountant.',
    bullets: [
      'Accurate Asia/Kolkata day-boundary filters',
      'Top 10 best-selling dishes by qty & revenue',
      'GST tax summary & hourly / staff breakdowns',
    ],
    rows: [
      { label: 'Gross Sales (Today)', value: '₹28,450.00', tone: 'moss' },
      { label: 'UPI / Cash / Card', value: '54% / 29% / 17%' },
      { label: 'Peak Hour (IST)', value: '20:00 – 20:59', tone: 'ember' },
      { label: 'Total GST Collected', value: '₹1,354.76' },
    ],
    footer: 'Admin-only · Export CSV for Excel/Tally',
  },
]

export function ProductWalkthrough() {
  const [active, setActive] = useState<TabId>('billing')
  const current = TABS.find((t) => t.id === active) ?? TABS[0]

  return (
    <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
          Interactive Walkthrough
        </p>
        <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
          Click through every station of the POS.
        </h2>
      </div>

      <div role="tablist" aria-label="Product walkthrough" className="mt-8 flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const selected = tab.id === active
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(tab.id)}
              className={
                selected
                  ? 'rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-cream transition'
                  : 'rounded-full border border-ink/15 bg-white px-5 py-2.5 text-sm font-semibold text-ink/75 transition hover:border-ember hover:text-ember'
              }
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      <div className="mt-6 grid items-center gap-8 rounded-[2rem] border border-ink/10 bg-white p-6 shadow-[0_24px_70px_-42px_rgba(29,26,22,0.45)] sm:p-10 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ember">
            {current.label}
          </p>
          <h3 className="mt-3 font-serif text-2xl font-semibold leading-snug text-ink sm:text-3xl">
            {current.title}
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-ink/70 sm:text-base">
            {current.description}
          </p>
          <ul className="mt-5 space-y-2 text-sm text-ink/80">
            {current.bullets.map((b) => (
              <li key={b} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-moss" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[1.75rem] border border-ink/10 bg-cream p-5 sm:p-6">
          <div className="space-y-2.5">
            {current.rows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-sm shadow-sm"
              >
                <span className="text-ink/80">{row.label}</span>
                <span
                  className={
                    row.tone === 'moss'
                      ? 'font-mono text-xs font-bold text-moss'
                      : row.tone === 'ember'
                        ? 'font-mono text-xs font-bold text-ember'
                        : 'font-mono text-xs font-semibold text-ink'
                  }
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink/50">
            {current.footer}
          </p>
        </div>
      </div>
    </section>
  )
}
