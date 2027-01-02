import Link from 'next/link'
import { isAdminOrManagerRole } from '@/lib/auth'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'

export type DashboardSalesSummary = {
  date: string
  total_bills: number
  total_sales: number | string
  open_quick_orders: number
  order_types: { order_type: string; bill_count: number; total: number | string }[]
}

export type DashboardMetrics = {
  pendingKots: number
  tasksTotal: number
  tasksDone: number
  lowStockCount: number | null
}

export type RecentBillItem = {
  id: string
  bill_number: string
  table_name: string
  order_type?: string | null
  total: number | string
  payment_mode: string
  status?: string | null
  created_at: string
}

export type DailyBar = {
  date: string
  label: string
  total: number
  bills: number
}

export type LowRatingAlert = {
  id: string
  customer_name: string
  phone: string
  rating: number
  comment: string
  created_at: string
}

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const compactMoney = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const ORDER_TYPES = [
  { key: 'dine_in', label: 'Dine-In' },
  { key: 'takeaway', label: 'Takeaway' },
  { key: 'delivery', label: 'Delivery' },
]

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  manager: 'Manager',
  kitchen: 'Kitchen',
  cashier: 'Cashier',
}

export async function Welcome({
  name,
  role,
  outletName,
  summary,
  metrics,
  recentBills = [],
  weeklyBars = [],
  lowRatings = [],
}: {
  name: string
  role: string
  outletName?: string
  summary?: DashboardSalesSummary | null
  metrics?: DashboardMetrics
  recentBills?: RecentBillItem[]
  weeklyBars?: DailyBar[]
  lowRatings?: LowRatingAlert[]
}) {
  const isAdmin = role === 'admin'
  const isPriv = isAdminOrManagerRole(role)
  const roleLabel = ROLE_LABELS[role] ?? 'Cashier'
  const m = MESSAGES[await getServerLang()]
  const typeMap = new Map(
    (summary?.order_types ?? []).map((entry) => [entry.order_type, entry]),
  )

  const totalSales = Number(summary?.total_sales ?? 0)
  const totalBills = Number(summary?.total_bills ?? 0)
  const avgBill = totalBills > 0 ? totalSales / totalBills : 0
  const maxBar = Math.max(1, ...weeklyBars.map((b) => b.total))

  const quickActions = [
    { href: '/tables', label: 'Dine-In Orders', hint: 'Open floor & tables' },
    { href: '/operations', label: 'Takeaway / Delivery', hint: 'Quick counter orders' },
    { href: '/kitchen', label: 'Kitchen Display', hint: `${metrics?.pendingKots ?? 0} pending KOTs` },
    { href: '/billing', label: 'Billing & GST', hint: 'Invoices & split bill' },
    { href: '/shifts', label: 'Shift Z-Report', hint: 'Drawer & day-close' },
    { href: '/reservations', label: 'Reservations', hint: 'Bookings & waitlist' },
    { href: '/tasks', label: 'Daily Tasks', hint: `${metrics?.tasksDone ?? 0}/${metrics?.tasksTotal ?? 0} completed` },
    ...(isPriv
      ? [
          { href: '/accounting', label: 'Add Expense', hint: 'Daybook & cash flow' },
          { href: '/accounting/gst', label: 'GST Report', hint: 'GSTR-1 & slab totals' },
          { href: '/inventory', label: 'Inventory', hint: `${metrics?.lowStockCount ?? 0} low stock` },
          { href: '/audit', label: 'Audit Logs', hint: 'Voids & PIN overrides' },
        ]
      : [
          { href: '/crm', label: 'CRM & Loyalty', hint: 'Customers & feedback' },
          { href: '/staff-ops', label: 'My Attendance', hint: 'Shifts & logs' },
        ]),
  ]

  return (
    <div className="space-y-6">
      {/* Compact Navy Control Tower Header */}
      <section className="pp-hero-gradient rounded-2xl px-6 py-7 text-white sm:px-8 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#213c53] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
                {roleLabel}
              </span>
              {outletName && (
                <span className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#cbd5e1]">
                  {outletName}
                </span>
              )}
            </div>
            <h1 className="mt-3 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
              {m.dashWelcome}, {name}.
            </h1>
            <p className="mt-1 text-xs text-[#9eaab4] sm:text-sm">
              Live operations summary for {outletName || 'your outlet'} (IST).
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/tables"
              className="inline-flex items-center justify-center rounded-lg bg-[#c52031] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#a51b29]"
            >
              + New Dine-In
            </Link>
            <Link
              href="/operations"
              className="inline-flex items-center justify-center rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/20"
            >
              + Takeaway / Delivery
            </Link>
          </div>
        </div>
      </section>

      {/* Low-Rating Feedback Instant Alert Banner (Admin / Manager) */}
      {isPriv && lowRatings.length > 0 && (
        <section
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#f8c6cd] bg-[#fdf5f6] px-5 py-3.5"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#c52031]">
              {lowRatings.length === 1
                ? '1 low-rating guest review (1–2 ★) in the last 7 days'
                : `${lowRatings.length} low-rating guest reviews (1–2 ★) in the last 7 days`}
            </p>
            <p className="mt-0.5 truncate text-xs text-[#64748b]">
              Latest: {lowRatings[0].rating}★ from {lowRatings[0].customer_name || 'Guest'}
              {lowRatings[0].phone ? ` (${lowRatings[0].phone})` : ''}
              {lowRatings[0].comment ? ` — “${lowRatings[0].comment}”` : ''}
            </p>
          </div>
          <Link
            href="/crm#feedback-inbox"
            className="shrink-0 rounded-lg bg-[#c52031] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#a51b29]"
          >
            Review in CRM →
          </Link>
        </section>
      )}

      {/* 4 KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748b]">
            Today&apos;s Sales (IST)
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#09151f]">
            {money.format(totalSales)}
          </p>
          <p className="mt-1 text-xs text-[#64748b]">
            {totalBills} {totalBills === 1 ? 'paid bill' : 'paid bills'}
          </p>
        </article>

        <article className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748b]">
            Avg Bill Value
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#09151f]">
            {money.format(avgBill)}
          </p>
          <p className="mt-1 text-xs text-[#64748b]">
            {summary?.open_quick_orders ?? 0} open takeaway/delivery
          </p>
        </article>

        <Link
          href="/kitchen"
          className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-sm transition hover:border-[#c52031]"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748b]">
            Pending KOTs
          </p>
          <p className={`mt-2 font-serif text-3xl font-semibold ${(metrics?.pendingKots ?? 0) > 0 ? 'text-[#c52031]' : 'text-[#09151f]'}`}>
            {metrics?.pendingKots ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#c52031] font-medium">Open Kitchen Display →</p>
        </Link>

        {isPriv ? (
          <Link
            href="/inventory"
            className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-sm transition hover:border-[#c52031]"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748b]">
              Low Stock Alerts
            </p>
            <p className={`mt-2 font-serif text-3xl font-semibold ${(metrics?.lowStockCount ?? 0) > 0 ? 'text-[#c52031]' : 'text-[#09151f]'}`}>
              {metrics?.lowStockCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#64748b]">
              Tasks: {metrics?.tasksDone ?? 0}/{metrics?.tasksTotal ?? 0} done today
            </p>
          </Link>
        ) : (
          <Link
            href="/tasks"
            className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-sm transition hover:border-[#c52031]"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748b]">
              Today&apos;s Tasks
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold text-[#09151f]">
              {metrics?.tasksDone ?? 0} / {metrics?.tasksTotal ?? 0}
            </p>
            <p className="mt-1 text-xs font-medium text-[#c52031]">Open Checklist →</p>
          </Link>
        )}
      </section>

      {/* Quick Action Tiles */}
      <section className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-[#09151f]">Quick Actions</h2>
          <Link href="/hub" className="text-xs font-semibold text-[#c52031] hover:underline">
            View All Modules →
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {quickActions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="group rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] p-3.5 transition hover:border-[#c52031] hover:bg-[#fdf5f6]"
            >
              <p className="text-sm font-semibold text-[#09151f] group-hover:text-[#c52031]">
                {action.label}
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748b]">{action.hint}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Order-Type Breakdown + 7-Day Sales Trend / Recent Bills */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-[#09151f]">
              Order Type Split (Today)
            </h2>
            {isAdmin && (
              <Link href="/reports" className="text-xs font-semibold text-[#c52031] hover:underline">
                Full Report →
              </Link>
            )}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {ORDER_TYPES.map((type) => {
              const entry = typeMap.get(type.key)
              return (
                <div
                  key={type.key}
                  className="rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] px-4 py-3"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                    {type.label}
                  </p>
                  <p className="mt-1 font-serif text-xl font-semibold text-[#09151f]">
                    {money.format(Number(entry?.total ?? 0))}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748b]">
                    {entry?.bill_count ?? 0} {(entry?.bill_count ?? 0) === 1 ? 'bill' : 'bills'}
                  </p>
                </div>
              )
            })}
          </div>

          {/* Admin 7-Day Mini Bar Chart */}
          {isAdmin && weeklyBars.length > 0 && (
            <div className="mt-6 border-t border-[#e5e7eb] pt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                Last 7 Days Sales (IST)
              </p>
              <div className="mt-4 grid grid-cols-7 items-end gap-2">
                {weeklyBars.map((bar) => {
                  const pct = bar.total > 0 ? Math.max(8, Math.round((bar.total / maxBar) * 100)) : 4
                  return (
                    <div key={bar.date} className="flex flex-col items-center gap-1.5" title={`${bar.date}: ${compactMoney.format(bar.total)} (${bar.bills} bills)`}>
                      <div className="flex h-24 w-full items-end justify-center rounded-md bg-[#f1f5f9] p-1">
                        <div
                          className={`w-full rounded-sm transition-all ${bar.total > 0 ? 'bg-[#c52031]' : 'bg-[#cbd5e1]'}`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-[#64748b]">{bar.label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </section>

        {/* Recent Bills Snapshot */}
        <section className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-[#09151f]">Recent Bills</h2>
            <Link href="/billing" className="text-xs font-semibold text-[#c52031] hover:underline">
              All Bills →
            </Link>
          </div>
          {recentBills.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8f9fa] px-4 py-10 text-center">
              <p className="text-sm font-medium text-[#09151f]">No bills generated yet today</p>
              <p className="mt-1 text-xs text-[#64748b]">
                Open a table or take a quick order to generate your first GST invoice.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[#e5e7eb]">
              {recentBills.map((b) => (
                <Link
                  key={b.id}
                  href={`/bills/${b.id}`}
                  className="flex items-center justify-between gap-3 py-3 transition hover:bg-[#f8f9fa] sm:px-2 sm:rounded-lg"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#09151f]">
                      {b.bill_number}{' '}
                      <span className="font-normal text-[#64748b]">· {b.table_name}</span>
                    </p>
                    <p className="text-[11px] uppercase text-[#64748b]">
                      {(b.order_type ?? 'dine_in').replace('_', ' ')} · {b.payment_mode}
                      {b.status === 'voided' ? ' · VOIDED' : ''}
                    </p>
                  </div>
                  <span className={`shrink-0 font-mono text-sm font-bold ${b.status === 'voided' ? 'line-through text-[#9eaab4]' : 'text-[#09151f]'}`}>
                    {money.format(Number(b.total))}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
