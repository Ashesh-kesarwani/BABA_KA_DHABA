import Link from 'next/link'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'

export type DashboardSalesSummary = {
  date: string
  total_bills: number
  total_sales: number | string
  open_quick_orders: number
  order_types: { order_type: string; bill_count: number; total: number | string }[]
}

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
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
}: {
  name: string
  role: string
  outletName?: string
  summary?: DashboardSalesSummary | null
}) {
  const isAdmin = role === 'admin'
  const roleLabel = ROLE_LABELS[role] ?? 'Cashier'
  const m = MESSAGES[await getServerLang()]
  const typeMap = new Map(
    (summary?.order_types ?? []).map((entry) => [entry.order_type, entry]),
  )

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-moss px-7 py-10 text-cream shadow-[0_28px_80px_-40px_rgba(43,30,22,0.75)] sm:px-12 sm:py-14">
        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-ember/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-cream/10 blur-3xl" />
        <div className="relative">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-cream/70">
            {m.dashEyebrow}{outletName ? ` · ${outletName}` : ''}
          </p>
          <h1 className="mt-4 max-w-2xl font-serif text-4xl font-semibold leading-tight sm:text-5xl">
            {m.dashWelcome}, {name}.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-cream/75">
            {m.dashRolePrefix} {roleLabel} {m.dashRoleSuffix}
          </p>
          <div className="mt-8 inline-flex items-center gap-3 rounded-full border border-cream/15 bg-cream/10 px-4 py-2 backdrop-blur-sm">
            <span className="text-xs font-medium text-cream/80">{m.dashYourRole}</span>
            <span className="rounded-full bg-ember px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-white">
              {roleLabel}
            </span>
          </div>
        </div>
      </section>

      {summary && (
        <section className="rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.35)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-ember">
                Today&apos;s Sales (IST){outletName ? ` · ${outletName}` : ''}
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-ink">
                {money.format(Number(summary.total_sales))}
                <span className="ml-2 font-sans text-xs font-semibold text-ink/55">
                  {summary.total_bills} {summary.total_bills === 1 ? 'paid bill' : 'paid bills'}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {summary.open_quick_orders > 0 && (
                <Link
                  href="/operations"
                  className="rounded-full bg-ember/12 px-3 py-1.5 text-xs font-bold text-ember hover:bg-ember hover:text-white"
                >
                  {summary.open_quick_orders} open takeaway/delivery
                </Link>
              )}
              {isAdmin && (
                <Link
                  href="/reports"
                  className="rounded-full border border-ink/15 bg-cream/50 px-3 py-1.5 text-xs font-bold text-ink transition hover:border-ember hover:text-ember"
                >
                  Full Report →
                </Link>
              )}
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {ORDER_TYPES.map((type) => {
              const entry = typeMap.get(type.key)
              return (
                <div
                  key={type.key}
                  className="rounded-2xl border border-ink/10 bg-cream/35 px-4 py-3"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink/60">
                    {type.label}
                  </p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-ink">
                    {money.format(Number(entry?.total ?? 0))}
                  </p>
                  <p className="mt-0.5 text-xs text-ink/55">
                    {entry?.bill_count ?? 0} {(entry?.bill_count ?? 0) === 1 ? 'bill' : 'bills'}
                  </p>
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
