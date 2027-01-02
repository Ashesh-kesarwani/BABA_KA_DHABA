'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowRightIcon } from './icons'

type ProductTab = {
  id: string
  label: string
  title: string
  subtitle: string
  href: string
  cta: string
  kpis: { label: string; value: string; tone?: string }[]
  rows: { name: string; meta: string; status: string; amount: string }[]
}

const PRODUCT_TABS: ProductTab[] = [
  {
    id: 'pos',
    label: 'Billing POS',
    title: 'Fast GST Billing & Table Orders',
    subtitle: 'Handle Dine-In, Takeaway & Delivery in one screen with automatic CGST/SGST slabs, split bills, and Manager PIN overrides.',
    href: '/features#billing',
    cta: 'Explore Billing POS',
    kpis: [
      { label: "Today's Sales", value: '₹48,250' },
      { label: 'Paid Bills', value: '142' },
      { label: 'Avg Bill Time', value: '8 sec', tone: 'text-[#c52031]' },
    ],
    rows: [
      { name: 'Table T1 · Family', meta: '4 items · Dine-In', status: 'Billed', amount: '₹1,240' },
      { name: 'Takeaway #108', meta: '2 items · UPI', status: 'Paid', amount: '₹580' },
      { name: 'Delivery #109', meta: '5 items · Card', status: 'Ready', amount: '₹1,490' },
    ],
  },
  {
    id: 'kot',
    label: 'Kitchen KOT',
    title: 'Variant-Level Kitchen Routing',
    subtitle: 'Automatically split mixed orders to Tandoor, Curry, Chinese & Beverage stations with clear variant labels and chef notes.',
    href: '/features#kot',
    cta: 'Explore Kitchen KOT',
    kpis: [
      { label: 'Pending KOTs', value: '7' },
      { label: 'Stations Live', value: '5' },
      { label: 'Sync Delay', value: '< 1 sec', tone: 'text-[#c52031]' },
    ],
    rows: [
      { name: 'KOT-0412 · Tandoor', meta: '2× Butter Naan (Garlic)', status: 'Preparing', amount: 'T4' },
      { name: 'KOT-0413 · Curry', meta: '1× Paneer Lababdar (Full)', status: 'Ready', amount: 'T1' },
      { name: 'KOT-0414 · Beverage', meta: '3× Masala Chai (Less Sugar)', status: 'Pending', amount: 'TW' },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory & Recipes',
    title: 'Auto Recipe Deduction & GST Reports',
    subtitle: 'Link raw materials to every dish and variant. Stock deducts idempotently on billing with instant low-stock alerts and GSTR-1 exports.',
    href: '/features#inventory',
    cta: 'Explore Inventory',
    kpis: [
      { label: 'Tracked Items', value: '86' },
      { label: 'Low Stock Alerts', value: '3', tone: 'text-[#c52031]' },
      { label: 'ITC Claimable', value: '₹6,420' },
    ],
    rows: [
      { name: 'Fresh Paneer', meta: 'Auto-deducted · Recipe', status: 'Low Stock', amount: '1.8 kg' },
      { name: 'Basmati Rice', meta: 'PO #INV-104 · GST 5%', status: 'Restocked', amount: '45.0 kg' },
      { name: 'Amul Butter', meta: 'Used across 14 recipes', status: 'Healthy', amount: '6.2 kg' },
    ],
  },
  {
    id: 'outlets',
    label: 'Multi-Outlet',
    title: 'Control Every Branch From One Login',
    subtitle: 'Switch outlets instantly as Admin while locking Cashiers & Kitchen staff to their assigned branch with strict database RLS.',
    href: '/outlets',
    cta: 'Explore Multi-Outlet',
    kpis: [
      { label: 'Active Branches', value: '4' },
      { label: 'Staff Attendance', value: '96%' },
      { label: 'Outlet Data Leak', value: '0%', tone: 'text-[#c52031]' },
    ],
    rows: [
      { name: 'Civil Lines Flagship', meta: '18 tables · 2 cashiers', status: 'Online', amount: '₹28,400' },
      { name: 'Station Road QSR', meta: 'Takeaway counter', status: 'Online', amount: '₹12,150' },
      { name: 'Model Town Cafe', meta: '8 tables · KDS active', status: 'Online', amount: '₹7,700' },
    ],
  },
]

export function HeroProductShowcase({
  heroTitle,
  heroSubtitle,
  ctaBookDemo,
  ctaStaffLogin,
}: {
  heroTitle: string
  heroSubtitle: string
  ctaBookDemo: string
  ctaStaffLogin: string
}) {
  const [activeId, setActiveId] = useState(PRODUCT_TABS[0].id)
  const activeTab = PRODUCT_TABS.find((t) => t.id === activeId) ?? PRODUCT_TABS[0]

  return (
    <section className="relative bg-white pb-16 sm:pb-24">
      {/* Dark navy rounded-bottom hero band */}
      <div className="pp-hero-gradient rounded-b-[24px] px-5 pb-36 pt-14 text-white sm:px-8 sm:pb-52 sm:pt-20 lg:pb-64 lg:pt-24">
        <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
          <span className="pp-dark-badge inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em]">
            <span className="h-2 w-2 rounded-full bg-[#c52031]" />
            Restaurant POS &amp; Management Suite
          </span>

          <h1 className="mt-6 max-w-[760px] font-serif text-[32px] font-medium leading-[1.15] tracking-tight text-white md:text-[48px] lg:text-[62px]">
            {heroTitle}
          </h1>

          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-[#9eaab4] sm:text-lg">
            {heroSubtitle}
          </p>

          <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <Link
              href="/book-demo"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#c52031] px-6 py-3 text-sm font-medium text-white shadow-lg shadow-black/25 transition hover:bg-[#a51b29] active:scale-[0.98] sm:w-[190px]"
            >
              {ctaBookDemo}
            </Link>
            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/5 px-6 py-3 text-sm font-medium text-white transition hover:bg-white/10 sm:w-auto"
            >
              {ctaStaffLogin}
            </Link>
          </div>
        </div>
      </div>

      {/* Overlapping 16:9 POS Mockup Frame */}
      <div className="relative z-10 mx-auto -mt-28 w-[92%] max-w-5xl sm:-mt-40 lg:-mt-52">
        <div className="pp-float overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_24px_70px_-20px_rgba(9,21,31,0.35)]">
          {/* Mockup top window bar */}
          <div className="flex items-center justify-between border-b border-[#e5e7eb] bg-[#09151f] px-4 py-2.5 text-xs text-[#9eaab4]">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ef4444]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#22c55e]" />
            </div>
            <span className="font-medium text-white/90">BABA KA DHABA · {activeTab.label}</span>
            <span className="hidden rounded-full bg-[#213c53] px-2.5 py-0.5 text-[10px] font-semibold text-white sm:inline">
              LIVE PREVIEW
            </span>
          </div>

          <div className="grid gap-5 p-5 sm:p-7 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="flex flex-col justify-center">
              <span className="pp-light-badge w-fit rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
                {activeTab.label}
              </span>
              <h2 className="mt-3 font-serif text-2xl font-medium leading-[1.2] text-[#212121] sm:text-3xl">
                {activeTab.title}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4b5964] sm:text-[15px]">
                {activeTab.subtitle}
              </p>
              <Link
                href={activeTab.href}
                className="mt-5 inline-flex w-fit items-center gap-2 border-b-2 border-[#c52031] pb-0.5 text-sm font-semibold text-[#c52031] transition hover:text-[#a51b29]"
              >
                <span>{activeTab.cta}</span>
                <span className="pp-animated-arrow">
                  <ArrowRightIcon className="h-4 w-4" />
                </span>
              </Link>
            </div>

            <div className="space-y-3 rounded-xl bg-[#f8f9fa] p-4 ring-1 ring-[#e5e7eb]">
              <div className="grid grid-cols-3 gap-2.5">
                {activeTab.kpis.map((kpi) => (
                  <div key={kpi.label} className="rounded-lg border border-[#e5e7eb] bg-white p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
                      {kpi.label}
                    </p>
                    <p className={`mt-1 font-serif text-base font-semibold sm:text-lg ${kpi.tone ?? 'text-[#09151f]'}`}>
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="divide-y divide-[#e5e7eb] rounded-lg border border-[#e5e7eb] bg-white">
                {activeTab.rows.map((row) => (
                  <div key={row.name} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#09151f]">{row.name}</p>
                      <p className="truncate text-[11px] text-[#64748b]">{row.meta}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden rounded-full bg-[#fdf5f6] px-2 py-0.5 text-[10px] font-semibold text-[#c52031] sm:inline">
                        {row.status}
                      </span>
                      <span className="font-mono font-bold text-[#09151f]">{row.amount}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Switcher Pill Tabs */}
      <div className="mx-auto mt-8 flex max-w-4xl flex-wrap items-center justify-center gap-2 px-4">
        {PRODUCT_TABS.map((tab) => {
          const active = tab.id === activeId
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveId(tab.id)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition duration-200 active:scale-[0.97] ${
                active
                  ? 'border border-[#f8c6cd] bg-[#fdf5f6] text-[#c52031]'
                  : 'border border-transparent bg-transparent text-[#212121] hover:bg-[#f2f4f6]'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>
    </section>
  )
}

const SOLUTIONS = [
  {
    id: 'billing',
    title: 'Zero-error GST billing & overrides',
    desc: 'Apply item-wise 0%, 5%, 12%, or 18% GST slabs, split bills cleanly by item, and enforce hashed Manager Override PIN locks with full audit trails.',
    href: '/features#billing',
    cta: 'Explore Billing',
    stat: '100%',
    statLabel: 'Server-verified GST math',
  },
  {
    id: 'kitchen',
    title: 'Live kitchen station routing',
    desc: 'Separate Tandoor, Curry, Chinese, Beverage & Dessert tickets automatically — including variant-level station overrides and dietary notes.',
    href: '/features#kot',
    cta: 'Explore Kitchen Display',
    stat: '5',
    statLabel: 'Independent kitchen stations',
  },
  {
    id: 'accounting',
    title: 'Daybook, expenses & GSTR-1 reconciliation',
    desc: 'Compare Output GST collected on sales vs. Input GST paid on purchases and expenses. Export accountant-ready CSVs in one click.',
    href: '/features#reports',
    cta: 'Explore Accounting',
    stat: '1-Click',
    statLabel: 'GSTR-1 & Ledger CSV exports',
  },
  {
    id: 'staff',
    title: 'Attendance, payroll & daily task checklists',
    desc: 'Mark daily staff shifts, auto-calculate monthly salaries with advances/deductions, sync paid payroll to expenses, and run opening/closing checklists.',
    href: '/features#staff',
    cta: 'Explore Staff Ops',
    stat: '24/7',
    statLabel: 'Role-scoped access control',
  },
]

export function SolutionsAccordion() {
  const [activeId, setActiveId] = useState(SOLUTIONS[0].id)
  const active = SOLUTIONS.find((s) => s.id === activeId) ?? SOLUTIONS[0]

  return (
    <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <span className="pp-light-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
          Built For Speed
        </span>
        <h2 className="mt-4 font-serif text-[28px] font-medium leading-[1.2] text-[#212121] md:text-[42px]">
          What our solutions can do for you
        </h2>
      </div>

      <div className="mt-14 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="divide-y divide-[#4b59643b] border-y border-[#4b59643b]">
          {SOLUTIONS.map((item) => {
            const isOpen = item.id === activeId
            return (
              <div key={item.id} className="pp-solution-row py-5">
                <button
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className="flex w-full items-center justify-between gap-4 text-left"
                >
                  <h3
                    className={`font-serif text-lg font-medium transition sm:text-2xl ${
                      isOpen ? 'text-[#c52031]' : 'text-[#212121] hover:text-[#c52031]'
                    }`}
                  >
                    {item.title}
                  </h3>
                  <span className="shrink-0 font-mono text-xl font-bold text-[#c52031]">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
                {isOpen && (
                  <div className="mt-3 pr-6">
                    <p className="text-sm leading-relaxed text-[#4b5964] sm:text-[15px]">
                      {item.desc}
                    </p>
                    <Link
                      href={item.href}
                      className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#c52031] hover:text-[#a51b29]"
                    >
                      <span>{item.cta}</span>
                      <span className="pp-animated-arrow">
                        <ArrowRightIcon className="h-4 w-4" />
                      </span>
                    </Link>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <div className="pp-blush-panel rounded-2xl p-6 shadow-lg sm:p-10">
          <div
            key={active.id}
            className="animate-page-slide rounded-xl border border-white/80 bg-white p-6 shadow-md sm:p-8"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#c52031]">
              Highlight
            </p>
            <p className="mt-3 font-serif text-4xl font-semibold text-[#09151f] sm:text-5xl">
              {active.stat}
            </p>
            <p className="mt-1 text-sm font-medium text-[#4b5964]">{active.statLabel}</p>
            <div className="mt-6 rounded-lg bg-[#fcf6f7] p-4 ring-1 ring-[#fbe7ea]">
              <p className="font-serif text-lg font-medium text-[#212121]">{active.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4b5964]">{active.desc}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

const TESTIMONIALS = [
  {
    quote:
      'Switching our billing, kitchen KOT, and recipe stock tracking onto one screen cut peak-hour confusion almost immediately.',
    name: 'Rajesh Verma',
    role: 'Owner · North Indian Family Dining',
    initials: 'RV',
  },
  {
    quote:
      'Cashier discount PIN limits and daily void audit logs finally gave me complete peace of mind even when I am away from the counter.',
    name: 'Priya Nair',
    role: 'Founder · Urban Tadka Kitchen',
    initials: 'PN',
  },
  {
    quote:
      'The GST slab summary and one-click GSTR-1 CSV export save our accountant hours at the end of every single month.',
    name: 'Vikram Singh',
    role: 'Partner · Highway Dhaba Chain',
    initials: 'VS',
  },
  {
    quote:
      'Our cooks pick up the station KOT view in five minutes flat — variant names like Half/Full and spicy notes are always crystal clear.',
    name: 'Ananya Gupta',
    role: 'Manager · Chai & Snacks Cafe',
    initials: 'AG',
  },
]

export function TestimonialsCarousel() {
  const [index, setIndex] = useState(0)
  const maxIndex = TESTIMONIALS.length - 1

  function prev() {
    setIndex((i) => Math.max(0, i - 1))
  }
  function next() {
    setIndex((i) => Math.min(maxIndex, i + 1))
  }

  return (
    <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="pp-light-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
            Stories
          </span>
          <h2 className="mt-3 font-serif text-[28px] font-medium leading-[1.2] text-[#212121] md:text-[42px]">
            Hear from our partners
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={prev}
            disabled={index === 0}
            aria-label="Previous testimonial"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#c52031] text-[#c52031] transition hover:bg-[#c52031] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            ←
          </button>
          <button
            type="button"
            onClick={next}
            disabled={index === maxIndex}
            aria-label="Next testimonial"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#c52031] text-[#c52031] transition hover:bg-[#c52031] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            →
          </button>
        </div>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {[TESTIMONIALS[index], TESTIMONIALS[(index + 1) % TESTIMONIALS.length]].map((item) => (
          <article
            key={item.name}
            className="pp-testimonial-card flex flex-col justify-between rounded-xl p-8 sm:p-10"
          >
            <p className="text-[15px] leading-relaxed text-[#212121] sm:text-[17px]">
              &ldquo;{item.quote}&rdquo;
            </p>
            <div className="mt-8 flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[#fdf5f6] font-serif text-sm font-bold text-[#c52031] ring-1 ring-[#f8c6cd]">
                {item.initials}
              </span>
              <div>
                <p className="font-semibold text-[#07131d]">{item.name}</p>
                <p className="text-xs text-[#50504f]">{item.role}</p>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-6 flex justify-center gap-2">
        {TESTIMONIALS.map((t, idx) => (
          <button
            key={t.name}
            type="button"
            onClick={() => setIndex(idx)}
            aria-label={`Show testimonial ${idx + 1}`}
            className={`h-2.5 rounded-full transition-all duration-300 ${
              idx === index ? 'w-7 bg-[#c52031]' : 'w-2.5 bg-[#d3dce6] hover:bg-[#9eaab4]'
            }`}
          />
        ))}
      </div>
    </section>
  )
}
