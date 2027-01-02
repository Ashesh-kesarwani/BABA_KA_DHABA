'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowRightIcon } from './icons'

type ProductTab = {
  id: string
  label: string
  appTitle: string
  accent: string
  heading: string
  subtitle: string
  href: string
  cta: string
  kpis: { label: string; value: string; tint: string }[]
  tableTitle: string
  rows: { col1: string; col2: string; col3: string; status: string; statusClass: string }[]
}

const PRODUCT_TABS: ProductTab[] = [
  {
    id: 'pos',
    label: 'Billing POS',
    appTitle: 'BABA KA DHABA · POS',
    accent: '#c52031',
    heading: 'Lightning-Fast GST Billing',
    subtitle:
      'Handle Dine-In, Takeaway & Delivery from one unified screen with split bills, UPI QR, thermal receipts, and Manager PIN overrides.',
    href: '/features#billing',
    cta: 'Explore Billing',
    kpis: [
      { label: "Today's Sales", value: '₹48,250', tint: 'bg-[#fdf5f6] text-[#c52031]' },
      { label: 'Paid Bills', value: '142', tint: 'bg-[#eff6ff] text-[#1d4ed8]' },
      { label: 'Open Tables', value: '8', tint: 'bg-[#fef3c7] text-[#b45309]' },
      { label: 'Avg Bill Time', value: '8 sec', tint: 'bg-[#ecfdf5] text-[#047857]' },
      { label: 'Low Stock', value: '3', tint: 'bg-[#fee2e2] text-[#b91c1c]' },
    ],
    tableTitle: 'Live Floor & Counter Summary',
    rows: [
      { col1: 'INV-2041 · Table T1', col2: 'Dine-In · 4 items', col3: '₹1,240', status: 'Paid (UPI)', statusClass: 'bg-[#ecfdf5] text-[#047857]' },
      { col1: 'TW-108 · Counter', col2: 'Takeaway · 2 items', col3: '₹580', status: 'Preparing', statusClass: 'bg-[#fef3c7] text-[#b45309]' },
      { col1: 'DL-109 · Sector 14', col2: 'Delivery · 5 items', col3: '₹1,490', status: 'Ready', statusClass: 'bg-[#eff6ff] text-[#1d4ed8]' },
      { col1: 'INV-2042 · Table T4', col2: 'Dine-In · 6 items', col3: '₹2,110', status: 'KOT Sent', statusClass: 'bg-[#fdf5f6] text-[#c52031]' },
    ],
  },
  {
    id: 'kot',
    label: 'Kitchen KDS',
    appTitle: 'BABA KA DHABA · KDS',
    accent: '#0d2234',
    heading: 'Variant-Level Kitchen Display',
    subtitle:
      'Route mixed orders automatically to Tandoor, Curry, Chinese, Beverage & Dessert stations with live bell chimes and aging alerts.',
    href: '/features#kot',
    cta: 'Explore Kitchen',
    kpis: [
      { label: 'Pending KOTs', value: '7', tint: 'bg-[#fdf5f6] text-[#c52031]' },
      { label: 'Stations Live', value: '5', tint: 'bg-[#eff6ff] text-[#1d4ed8]' },
      { label: 'Ready Today', value: '134', tint: 'bg-[#ecfdf5] text-[#047857]' },
      { label: 'Late (>10m)', value: '1', tint: 'bg-[#fef3c7] text-[#b45309]' },
      { label: 'Bell Alert', value: 'Active', tint: 'bg-[#f3e8ff] text-[#7e22ce]' },
    ],
    tableTitle: 'Station-Routed Tickets',
    rows: [
      { col1: 'KOT-0412 · Tandoor', col2: '2× Butter Naan (Garlic)', col3: 'T4', status: '4 min', statusClass: 'bg-[#ecfdf5] text-[#047857]' },
      { col1: 'KOT-0413 · Curry', col2: '1× Paneer Lababdar (Full)', col3: 'T1', status: '11 min', statusClass: 'bg-[#fef3c7] text-[#b45309]' },
      { col1: 'KOT-0414 · Chinese', col2: '1× Veg Hakka Noodles (Less Spicy)', col3: 'TW', status: 'Ready', statusClass: 'bg-[#eff6ff] text-[#1d4ed8]' },
      { col1: 'KOT-0415 · Beverage', col2: '3× Masala Chai (Less Sugar)', col3: 'T2', status: 'New', statusClass: 'bg-[#fdf5f6] text-[#c52031]' },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory & GST',
    appTitle: 'BABA KA DHABA · Stock',
    accent: '#c52031',
    heading: 'Auto Recipe Deduction & Tax Control',
    subtitle:
      'Link raw materials to every dish & variant. Stock deducts idempotently on billing alongside physical audits, GRN receiving, and GSTR-1 CSVs.',
    href: '/features#inventory',
    cta: 'Explore Inventory',
    kpis: [
      { label: 'Raw Materials', value: '86', tint: 'bg-[#eff6ff] text-[#1d4ed8]' },
      { label: 'Low Stock', value: '3', tint: 'bg-[#fee2e2] text-[#b91c1c]' },
      { label: 'Draft POs', value: '2', tint: 'bg-[#fef3c7] text-[#b45309]' },
      { label: 'Input GST', value: '₹6,420', tint: 'bg-[#ecfdf5] text-[#047857]' },
      { label: 'Variance', value: '-₹340', tint: 'bg-[#fdf5f6] text-[#c52031]' },
    ],
    tableTitle: 'Stock Ledger & GRN Activity',
    rows: [
      { col1: 'Fresh Paneer', col2: 'Auto-deduct · Variant Recipe', col3: '1.8 kg', status: 'Low Stock', statusClass: 'bg-[#fee2e2] text-[#b91c1c]' },
      { col1: 'Basmati Rice', col2: 'GRN #INV-104 · GST 5%', col3: '45.0 kg', status: 'Received', statusClass: 'bg-[#ecfdf5] text-[#047857]' },
      { col1: 'Amul Butter', col2: 'Physical Audit · Matched', col3: '6.2 kg', status: 'Healthy', statusClass: 'bg-[#eff6ff] text-[#1d4ed8]' },
      { col1: 'Cooking Cream', col2: 'Draft PO · Dairy Mart', col3: '10 ltr', status: 'Draft PO', statusClass: 'bg-[#fef3c7] text-[#b45309]' },
    ],
  },
  {
    id: 'outlets',
    label: 'Staff & Outlets',
    appTitle: 'BABA KA DHABA · Ops',
    accent: '#0d2234',
    heading: 'Payroll, Tasks & Multi-Outlet Control',
    subtitle:
      'Switch branches instantly as Admin while locking staff to their assigned outlet. Automate shift attendance, payroll calculation, and checklists.',
    href: '/outlets',
    cta: 'Explore Multi-Outlet',
    kpis: [
      { label: 'Active Outlets', value: '4', tint: 'bg-[#eff6ff] text-[#1d4ed8]' },
      { label: 'Staff Present', value: '24/25', tint: 'bg-[#ecfdf5] text-[#047857]' },
      { label: 'Tasks Done', value: '18/20', tint: 'bg-[#fef3c7] text-[#b45309]' },
      { label: 'PIN Lockouts', value: '0', tint: 'bg-[#fdf5f6] text-[#c52031]' },
      { label: 'RLS Isolated', value: '100%', tint: 'bg-[#f3e8ff] text-[#7e22ce]' },
    ],
    tableTitle: 'Branch Operations Snapshot',
    rows: [
      { col1: 'Civil Lines Flagship', col2: '18 tables · 2 cashiers', col3: '₹28,400', status: 'Online', statusClass: 'bg-[#ecfdf5] text-[#047857]' },
      { col1: 'Station Road QSR', col2: 'Takeaway + Token TV', col3: '₹12,150', status: 'Online', statusClass: 'bg-[#ecfdf5] text-[#047857]' },
      { col1: 'Model Town Cafe', col2: '8 tables · KDS live', col3: '₹7,700', status: 'Online', statusClass: 'bg-[#ecfdf5] text-[#047857]' },
      { col1: 'Monthly Payroll Draft', col2: 'Auto from attendance', col3: '₹1.84L', status: 'Review', statusClass: 'bg-[#fef3c7] text-[#b45309]' },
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
      {/* Dark navy rounded-bottom hero band matching exact proportions */}
      <div className="pp-hero-gradient rounded-b-[24px] px-5 pb-44 pt-16 text-white sm:px-8 sm:pb-64 sm:pt-20 lg:pb-80 lg:pt-[76px]">
        <div className="mx-auto flex max-w-[780px] flex-col items-center text-center">
          <h1 className="font-serif text-[34px] font-normal leading-[1.15] tracking-[-0.02em] text-white sm:text-[48px] lg:text-[68px]">
            {heroTitle}
          </h1>

          <p className="mt-4 max-w-[650px] text-[14px] font-normal leading-[26px] text-[#9eaab4] sm:text-[18px] sm:leading-[28px]">
            {heroSubtitle}
          </p>

          <Link
            href="/book-demo"
            className="mt-7 inline-flex h-[44px] w-[190px] items-center justify-center rounded-lg bg-[#c52031] px-4 text-sm font-medium leading-5 text-white shadow-lg shadow-black/25 transition hover:bg-[#a51b29] active:scale-[0.98]"
          >
            {ctaBookDemo}
          </Link>

          <Link
            href="/login"
            className="mt-3 text-xs font-medium text-[#9eaab4] transition hover:text-white"
          >
            {ctaStaffLogin} →
          </Link>
        </div>
      </div>

      {/* Overlapping sleek tablet/laptop bezel displaying full-bleed app dashboard */}
      <div className="relative z-10 mx-auto -mt-36 w-[92%] max-w-[990px] sm:-mt-56 lg:-mt-[290px]">
        <div className="rounded-[24px] bg-[#111820] p-2.5 shadow-[0_32px_80px_-24px_rgba(9,21,31,0.5)] ring-1 ring-white/15 sm:rounded-[30px] sm:p-3.5">
          {/* Top camera notch bar */}
          <div className="mx-auto mb-2 flex h-3 w-28 items-center justify-center gap-2 rounded-full bg-[#090e14]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2a3947]" />
            <span className="h-1 w-6 rounded-full bg-[#1e293b]" />
          </div>

          {/* Inner 16:9 Full-Bleed App UI */}
          <div
            key={activeTab.id}
            className="animate-page-slide flex aspect-[16/10] w-full flex-col overflow-hidden rounded-[14px] bg-[#f8f9fa] text-[#09151f] sm:aspect-[16/9] sm:rounded-[18px]"
          >
            {/* App Top Bar */}
            <div className="flex h-11 shrink-0 items-center justify-between border-b border-[#e5e7eb] bg-white px-4 sm:h-12 sm:px-5">
              <div className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#c52031] font-serif text-xs font-bold text-white">
                  B
                </span>
                <span className="font-serif text-xs font-semibold text-[#09151f] sm:text-sm">
                  {activeTab.appTitle}
                </span>
                <span className="hidden rounded-md bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-medium text-[#64748b] sm:inline">
                  Main Outlet ▾
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden h-2 w-2 rounded-full bg-[#22c55e] sm:inline-block" />
                <span className="hidden text-[10px] font-medium text-[#64748b] sm:inline">
                  Online · Synced
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#09151f] text-[10px] font-bold text-white">
                  A
                </span>
              </div>
            </div>

            <div className="flex min-h-0 flex-1">
              {/* Mini Left Icon Rail */}
              <div className="hidden w-12 shrink-0 flex-col items-center gap-3 border-r border-[#e5e7eb] bg-white py-4 sm:flex">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <span
                    key={idx}
                    className={`h-7 w-7 rounded-lg ${
                      idx === 0 ? 'bg-[#fdf5f6] ring-1 ring-[#f8c6cd]' : 'bg-[#f1f5f9]'
                    }`}
                  />
                ))}
              </div>

              {/* Dashboard Main Area */}
              <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 sm:gap-4 sm:p-5">
                {/* 5 KPI Cards Row */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
                  {activeTab.kpis.map((kpi, idx) => (
                    <div
                      key={kpi.label}
                      className={`rounded-xl border border-[#e5e7eb] bg-white p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-3 ${
                        idx === 4 ? 'hidden sm:block' : ''
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold ${kpi.tint}`}>
                          •
                        </span>
                        <span className="truncate text-[10px] font-medium text-[#64748b]">
                          {kpi.label}
                        </span>
                      </div>
                      <p className="mt-1.5 font-serif text-sm font-semibold text-[#09151f] sm:text-lg">
                        {kpi.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Live Activity Table */}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#e5e7eb] bg-white">
                  <div className="flex items-center justify-between border-b border-[#e5e7eb] px-4 py-2.5">
                    <p className="font-serif text-xs font-semibold text-[#09151f] sm:text-sm">
                      {activeTab.tableTitle}
                    </p>
                    <span className="rounded-full bg-[#f8f9fa] px-2.5 py-0.5 text-[10px] font-semibold text-[#64748b]">
                      Live Preview
                    </span>
                  </div>
                  <div className="divide-y divide-[#f1f5f9] overflow-hidden">
                    {activeTab.rows.map((row) => (
                      <div
                        key={row.col1}
                        className="flex items-center justify-between gap-2 px-4 py-2 text-[11px] sm:py-2.5 sm:text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#09151f]">{row.col1}</p>
                          <p className="truncate text-[10px] text-[#64748b] sm:text-[11px]">{row.col2}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className={`hidden rounded-full px-2.5 py-0.5 text-[10px] font-semibold sm:inline ${row.statusClass}`}>
                            {row.status}
                          </span>
                          <span className="min-w-[54px] text-right font-mono font-bold text-[#09151f]">
                            {row.col3}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Switcher Pill Tabs + Centered Feature Description */}
      <div className="mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-center gap-2 px-4">
        {PRODUCT_TABS.map((tab) => {
          const active = tab.id === activeId
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveId(tab.id)}
              className={`h-[44px] rounded-full px-4 py-2 text-[15px] font-medium transition duration-200 active:scale-[0.96] sm:text-[16px] ${
                active
                  ? 'bg-[#fdf5f6] text-[#c52031]'
                  : 'bg-transparent text-[#212121] hover:bg-[#f2f4f6]'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      <div key={`${activeTab.id}-desc`} className="animate-page-slide mx-auto mt-7 max-w-[580px] px-5 text-center">
        <h2 className="font-serif text-[22px] font-normal leading-[1.25] text-[#212121] sm:text-[32px]">
          {activeTab.heading}
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-[#4b5964] sm:text-[16px]">
          {activeTab.subtitle}
        </p>
        <Link
          href={activeTab.href}
          className="pp-link-expand mt-5 inline-flex items-center gap-1.5 pb-1 text-sm font-semibold text-[#c52031]"
        >
          <span>{activeTab.cta}</span>
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
    </section>
  )
}

const SOLUTIONS = [
  {
    id: 'billing',
    badge: 'POS & Billing',
    title: 'Speed Up Counter & Table Billing',
    desc: 'Apply item-wise 0%, 5%, 12%, or 18% GST slabs, split bills, print 58mm/80mm thermal receipts, and protect overrides with hashed Manager PINs.',
    href: '/features#billing',
    cta: 'Explore',
    image: '/images/eco-pos.jpg',
    panelBg: 'linear-gradient(269.6deg, #fae8ea 1.52%, rgba(248, 219, 222, 0.25) 99.58%)',
  },
  {
    id: 'payroll',
    badge: 'Staff & Payroll',
    title: 'Automate Attendance & Payroll',
    desc: 'Track daily staff shifts, calculate monthly salaries with advances and deductions automatically, and sync paid payroll straight into expenses.',
    href: '/features#staff',
    cta: 'Explore',
    image: '/images/eco-staff.jpg',
    panelBg: 'linear-gradient(269.6deg, #e8f1fb 1.52%, rgba(240, 246, 255, 0.45) 99.58%)',
  },
  {
    id: 'kitchen',
    badge: 'Kitchen & Tasks',
    title: 'Simplify Kitchen & Task Ops',
    desc: 'Route mixed-variant tickets to Tandoor, Curry, Chinese, Beverage & Dessert stations with live bell chimes, aging alerts, and shift checklists.',
    href: '/features#kot',
    cta: 'Explore',
    image: '/images/eco-kitchen.jpg',
    panelBg: 'linear-gradient(269.6deg, #fef2f2 1.52%, rgba(255, 247, 248, 0.45) 99.58%)',
  },
  {
    id: 'inventory',
    badge: 'Inventory & GST',
    title: 'Control Stock & GST Reconciliation',
    desc: 'Run physical stock audits with live variance in ₹, manage Draft PO to GRN workflows, and export accountant-ready GSTR-1 CSVs in one click.',
    href: '/features#inventory',
    cta: 'Explore',
    image: '/images/eco-inventory.jpg',
    panelBg: 'linear-gradient(269.6deg, #eef2ff 1.52%, rgba(240, 242, 252, 0.45) 99.58%)',
  },
]

export function SolutionsAccordion() {
  const [activeId, setActiveId] = useState(SOLUTIONS[0].id)
  const active = SOLUTIONS.find((s) => s.id === activeId) ?? SOLUTIONS[0]

  return (
    <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <span className="pp-light-badge inline-block rounded-full px-4 py-1.5 text-[12px] font-bold uppercase tracking-[0.4px]">
          Solutions
        </span>
        <h2 className="mt-4 font-serif text-[26px] font-medium leading-[1.2] text-[#212121] md:text-[46px] lg:text-[54px]">
          What our solutions can do for you
        </h2>
        <p className="mt-3 text-sm text-[#4b5964] sm:text-[18px]">
          Tailored workflows for every restaurant format — pick the tools you need today and scale effortlessly.
        </p>
      </div>

      <div className="mt-16 grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <div className="divide-y divide-[#4b59643b] border-b border-[#4b59643b]">
          {SOLUTIONS.map((item) => {
            const isOpen = item.id === activeId
            return (
              <div key={item.id} className="pp-solution-row py-5 pr-2">
                <button
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className="flex w-full items-center justify-between gap-4 text-left"
                >
                  <h3
                    className={`font-serif text-xl font-normal leading-tight transition sm:text-[28px] ${
                      isOpen ? 'text-[#212121]' : 'text-[#212121]/85 hover:text-[#c52031]'
                    }`}
                  >
                    {item.title}
                  </h3>
                  <span className="shrink-0 font-mono text-xl font-bold text-[#c52031]">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
                {isOpen && (
                  <div className="animate-page-slide mt-3 max-w-md">
                    <p className="text-sm leading-relaxed text-[#4b5964] sm:text-[16px]">
                      {item.desc}
                    </p>
                    <Link
                      href={item.href}
                      className="mt-3 inline-flex items-center gap-1 border-b border-[#c52031] pb-0.5 text-sm font-medium text-[#c52031] transition hover:text-[#a51b29]"
                    >
                      <span>{item.cta}</span>
                      <span className="pp-animated-arrow">
                        <ArrowRightIcon className="h-3.5 w-3.5" />
                      </span>
                    </Link>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Right pastel gradient preview panel */}
        <div
          className="relative flex min-h-[360px] flex-col justify-between overflow-hidden rounded-xl p-6 shadow-lg transition-all duration-500 sm:min-h-[440px] sm:p-8"
          style={{ background: active.panelBg }}
        >
          <span className="w-fit rounded-full bg-white px-3.5 py-1 text-xs font-bold uppercase tracking-[0.06em] text-[#c52031] shadow-sm ring-1 ring-[#f8c6cd]">
            {active.badge}
          </span>
          <div key={active.id} className="animate-page-slide mt-6 overflow-hidden rounded-xl border border-white/80 bg-white shadow-md">
            <img
              src={active.image}
              alt={active.title}
              className="aspect-[16/10] w-full object-cover"
            />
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
  const maxIndex = Math.max(0, TESTIMONIALS.length - 2)

  return (
    <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-serif text-[28px] font-medium leading-[1.1] text-[#212121] md:text-[52px]">
          Hear from our partners
        </h2>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0}
            aria-label="Previous testimonial"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d3dce6] text-[#212121] transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => Math.min(maxIndex, i + 1))}
            disabled={index === maxIndex}
            aria-label="Next testimonial"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d3dce6] text-[#212121] transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            →
          </button>
        </div>
      </div>

      {/* Sliding track showing 2 full cards + partial peek of next card */}
      <div className="mt-10 overflow-hidden py-4">
        <div
          className="flex gap-5 transition-transform duration-700 ease-out"
          style={{ transform: `translate3d(-${index * 45}%, 0, 0)` }}
        >
          {TESTIMONIALS.map((item) => (
            <article
              key={item.name}
              className="pp-testimonial-card flex w-[88%] shrink-0 flex-col justify-between rounded-xl p-8 sm:w-[62%] md:w-[45%] sm:p-12"
            >
              <p className="text-[16px] leading-[1.45] text-[#212121] sm:text-[18px]">
                &ldquo;{item.quote}&rdquo;
              </p>
              <div className="mt-8 flex items-center gap-4">
                <span className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-md bg-[#fdf5f6] font-serif text-base font-bold text-[#c52031] ring-1 ring-[#f8c6cd]">
                  {item.initials}
                </span>
                <div>
                  <p className="text-[18px] font-semibold text-[#07131d] sm:text-[20px]">
                    {item.name}
                  </p>
                  <p className="text-[14px] text-[#50504f]">{item.role}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="mt-4 flex justify-center gap-2">
        {TESTIMONIALS.slice(0, maxIndex + 1).map((t, idx) => (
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
