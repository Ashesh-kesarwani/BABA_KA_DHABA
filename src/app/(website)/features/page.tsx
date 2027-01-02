import type { Metadata } from 'next'
import Link from 'next/link'
import { CtaBand } from '@/components/website/cta-band'
import { CurtainReveal } from '@/components/ui/website-motion'
import {
  COMING_NEXT_FEATURES,
  FEATURES,
  LIVE_FEATURES,
  type FeatureId,
} from '@/components/website/feature-data'
import {
  ArrowRightIcon,
  BookOpenIcon,
  BoxIcon,
  ChartIcon,
  CheckIcon,
  FlameIcon,
  ReceiptIcon,
  ShieldIcon,
  TableIcon,
  UsersIcon,
} from '@/components/website/icons'

export const metadata: Metadata = {
  title: 'Features',
  description:
    'Explore BABA KA DHABA restaurant POS features: Admin & Cashier logins, staff management, menu management, tables, live KOT kitchen screen, GST billing, inventory & recipes, and sales reports.',
}

function FeatureIcon({ id }: { id: FeatureId }) {
  switch (id) {
    case 'roles':
      return <ShieldIcon className="h-5 w-5" />
    case 'staff':
      return <UsersIcon className="h-5 w-5" />
    case 'menu':
      return <BookOpenIcon className="h-5 w-5" />
    case 'tables':
      return <TableIcon className="h-5 w-5" />
    case 'kot':
      return <FlameIcon className="h-5 w-5" />
    case 'billing':
      return <ReceiptIcon className="h-5 w-5" />
    case 'reports':
      return <ChartIcon className="h-5 w-5" />
    case 'inventory':
      return <BoxIcon className="h-5 w-5" />
  }
}

function FeatureVisual({ id }: { id: FeatureId }) {
  if (id === 'roles') {
    return (
      <div className="space-y-3 rounded-3xl border border-ink/10 bg-cream p-5">
        <div className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm">
          <div>
            <p className="text-sm font-semibold text-ink">Restaurant Owner</p>
            <p className="text-xs text-ink/55">Full access · Menu, Billing &amp; Reports</p>
          </div>
          <span className="rounded-full bg-moss px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-cream">
            Admin
          </span>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm">
          <div>
            <p className="text-sm font-semibold text-ink">Counter Staff</p>
            <p className="text-xs text-ink/55">Orders, Tables, Kitchen &amp; GST Bills</p>
          </div>
          <span className="rounded-full bg-ember/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-ember">
            Cashier
          </span>
        </div>
      </div>
    )
  }

  if (id === 'staff') {
    const members = [
      { name: 'Ashesh', email: 'owner@babakadhaba.in', role: 'Admin' },
      { name: 'Ravi Sharma', email: 'ravi@babakadhaba.in', role: 'Cashier' },
      { name: 'Priya Verma', email: 'priya@babakadhaba.in', role: 'Cashier' },
    ]
    return (
      <div className="space-y-2.5 rounded-3xl border border-ink/10 bg-cream p-5">
        {members.map((member) => (
          <div
            key={member.email}
            className="flex items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 shadow-sm"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{member.name}</p>
              <p className="truncate text-xs text-ink/55">{member.email}</p>
            </div>
            <span
              className={
                member.role === 'Admin'
                  ? 'rounded-full bg-ember/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ember'
                  : 'rounded-full bg-moss/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-moss'
              }
            >
              {member.role}
            </span>
          </div>
        ))}
      </div>
    )
  }

  if (id === 'menu') {
    const rows = [
      { name: 'Paneer Tikka', category: 'Starters', price: '₹320', available: true },
      { name: 'Dal Makhani', category: 'Mains', price: '₹280', available: true },
      { name: 'Garlic Naan', category: 'Breads', price: '₹70', available: true },
      { name: 'Mango Lassi', category: 'Drinks', price: '₹110', available: false },
    ]
    return (
      <div className="rounded-3xl border border-ink/10 bg-cream p-5">
        <div className="space-y-2.5">
          {rows.map((row) => (
            <div
              key={row.name}
              className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-3 text-sm shadow-sm sm:px-4"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{row.name}</p>
                <p className="text-xs text-ink/50">{row.category}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <span className="font-mono font-semibold text-ink">{row.price}</span>
                <span
                  className={
                    row.available
                      ? 'rounded-full bg-moss/10 px-2.5 py-0.5 text-[11px] font-bold text-moss'
                      : 'rounded-full bg-ink/10 px-2.5 py-0.5 text-[11px] font-bold text-ink/55'
                  }
                >
                  {row.available ? 'In stock' : 'Off'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (id === 'tables') {
    const tables = [
      { code: 'T-01', state: 'Free', meta: '4 seats', active: false },
      { code: 'T-02', state: 'Serving', meta: '₹420', active: true },
      { code: 'T-03', state: 'Free', meta: '6 seats', active: false },
      { code: 'T-04', state: 'Billing', meta: '₹651', active: true },
      { code: 'T-05', state: 'KOT Sent', meta: '₹890', active: true },
      { code: 'T-06', state: 'Free', meta: '2 seats', active: false },
    ]
    return (
      <div className="grid grid-cols-2 gap-2.5 rounded-3xl border border-ink/10 bg-moss p-4 text-cream sm:grid-cols-3 sm:gap-3 sm:p-5">
        {tables.map((t) => (
          <div
            key={t.code}
            className={
              t.active
                ? 'rounded-2xl border border-ember/60 bg-ember/20 p-3 sm:p-3.5'
                : 'rounded-2xl border border-cream/15 bg-cream/8 p-3 sm:p-3.5'
            }
          >
            <p className="font-mono text-xs text-cream/70">{t.code}</p>
            <p className="mt-1 text-sm font-semibold text-white">{t.state}</p>
            <p className="mt-2 font-mono text-[11px] text-cream/80">{t.meta}</p>
          </div>
        ))}
      </div>
    )
  }

  if (id === 'kot') {
    return (
      <div className="grid gap-3 rounded-3xl border border-ink/10 bg-cream p-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-ink/10 bg-white p-4 font-mono text-xs shadow-sm">
          <div className="flex justify-between border-b border-dashed border-ink/20 pb-2 font-bold">
            <span>KOT #048</span>
            <span className="text-ember">Table 04</span>
          </div>
          <p className="mt-2.5 flex justify-between">
            <span>2 × Masala Chai</span>
            <span className="text-moss">Ready</span>
          </p>
          <p className="mt-1.5 flex justify-between">
            <span>1 × Paneer Tikka</span>
            <span className="text-ember">Cooking</span>
          </p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-white p-4 font-mono text-xs shadow-sm">
          <div className="flex justify-between border-b border-dashed border-ink/20 pb-2 font-bold">
            <span>KOT #049</span>
            <span className="text-ember">Table 07</span>
          </div>
          <p className="mt-2.5 flex justify-between">
            <span>1 × Veg Biryani</span>
            <span className="text-ink/55">Queued</span>
          </p>
          <p className="mt-1.5 flex justify-between">
            <span>2 × Butter Naan</span>
            <span className="text-ink/55">Queued</span>
          </p>
        </div>
      </div>
    )
  }

  if (id === 'billing') {
    return (
      <div className="rounded-3xl border border-ink/10 bg-cream p-5">
        <div className="mx-auto max-w-xs rounded-2xl border border-ink/10 bg-white p-5 font-mono text-xs shadow-md">
          <p className="border-b border-dashed border-ink/20 pb-2 text-center font-bold">
            BABA KA DHABA · TAX INVOICE #1042
          </p>
          <div className="mt-3 space-y-1.5 text-ink/75">
            <p className="flex justify-between">
              <span>1 × Paneer Tikka</span>
              <span>₹320.00</span>
            </p>
            <p className="flex justify-between">
              <span>2 × Butter Naan</span>
              <span>₹180.00</span>
            </p>
            <p className="flex justify-between">
              <span>2 × Masala Chai</span>
              <span>₹120.00</span>
            </p>
          </div>
          <div className="mt-3 space-y-1 border-t border-dashed border-ink/20 pt-2 text-ink/70">
            <p className="flex justify-between">
              <span>CGST 2.5%</span>
              <span>₹15.50</span>
            </p>
            <p className="flex justify-between">
              <span>SGST 2.5%</span>
              <span>₹15.50</span>
            </p>
          </div>
          <p className="mt-3 flex justify-between border-t border-dashed border-ink/20 pt-2 text-sm font-bold text-ink">
            <span>TOTAL</span>
            <span>₹651.00</span>
          </p>
          <p className="mt-2 text-center text-[11px] font-semibold text-moss">PAID · UPI</p>
        </div>
      </div>
    )
  }

  if (id === 'reports') {
    return (
      <div className="space-y-4 rounded-3xl border border-ink/10 bg-cream p-5">
        <div className="grid grid-cols-3 gap-2 text-center sm:gap-2.5">
          <div className="rounded-2xl bg-white p-2.5 shadow-sm sm:p-3.5">
            <p className="text-[11px] text-ink/55">UPI</p>
            <p className="mt-1 font-mono text-xs font-bold text-ink sm:text-sm">₹15,400</p>
          </div>
          <div className="rounded-2xl bg-white p-2.5 shadow-sm sm:p-3.5">
            <p className="text-[11px] text-ink/55">Cash</p>
            <p className="mt-1 font-mono text-xs font-bold text-ink sm:text-sm">₹8,250</p>
          </div>
          <div className="rounded-2xl bg-white p-2.5 shadow-sm sm:p-3.5">
            <p className="text-[11px] text-ink/55">Card</p>
            <p className="mt-1 font-mono text-xs font-bold text-ink sm:text-sm">₹4,800</p>
          </div>
        </div>
        <div className="flex items-end gap-2 rounded-2xl bg-white p-4 shadow-sm" aria-hidden="true">
          {[38, 52, 46, 68, 60, 88, 76].map((h, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
              <div
                className={i === 5 ? 'w-full rounded-lg bg-ember' : 'w-full rounded-lg bg-moss/75'}
                style={{ height: `${h}px` }}
              />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-3xl border border-ink/10 bg-cream p-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-moss">Live Stock</p>
        <span className="rounded-full bg-moss/10 px-2.5 py-0.5 text-[11px] font-bold text-moss">
          Auto-deduct on bill
        </span>
      </div>
      <div className="space-y-2.5 text-sm">
        <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-sm">
          <span>Paneer (Dairy)</span>
          <span className="font-mono text-xs font-bold text-moss">8.5 kg</span>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-sm">
          <span>Basmati Rice</span>
          <span className="font-mono text-xs font-bold text-ember">Low · 2.0 kg</span>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-sm">
          <span>Cooking Oil</span>
          <span className="font-mono text-xs font-bold text-moss">14.0 ltr</span>
        </div>
      </div>
    </div>
  )
}

export default function FeaturesPage() {
  return (
    <>
      <section className="pp-hero-gradient mb-10 rounded-b-[24px] px-5 pb-12 pt-12 text-white sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-3xl">
            <span className="pp-dark-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
              Features
            </span>
            <h1 className="mt-4 font-serif text-[32px] font-medium leading-[1.15] tracking-tight sm:text-5xl">
              Every workflow your shift relies on — kept simple.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#9eaab4] sm:text-lg">
              No bloated enterprise screens. BABA KA DHABA focuses on the core steps that move an order
              from table to kitchen to GST bill to daily sales report.
            </p>
          </div>

          <nav aria-label="Feature sections" className="mt-8 flex flex-wrap gap-2">
            {FEATURES.map((feature) => (
              <a
                key={feature.id}
                href={`#${feature.id}`}
                className={
                  feature.status === 'soon'
                    ? 'rounded-full border border-dashed border-white/30 bg-white/5 px-4 py-1.5 text-xs font-semibold text-white/80 transition hover:border-white'
                    : 'rounded-full border border-white/20 bg-[#122333] px-4 py-1.5 text-xs font-semibold text-white transition hover:border-[#c52031] hover:bg-[#c52031]'
                }
              >
                {feature.title}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-8 px-5 sm:px-8">
        {LIVE_FEATURES.map((feature, index) => {
          const reversed = index % 2 === 1
          return (
            <CurtainReveal key={feature.id}>
            <article
              id={feature.id}
              className="scroll-mt-24 relative isolate grid items-center gap-8 overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm sm:p-9 lg:grid-cols-2 lg:gap-12"
            >
              <div className={reversed ? 'lg:order-2' : undefined}>
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cream text-ember">
                    <FeatureIcon id={feature.id} />
                  </span>
                  <span className="text-xs font-bold uppercase tracking-[0.18em] text-ember">
                    {feature.eyebrow}
                  </span>
                </div>
                <h2 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-ink">
                  {feature.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-ink/70 sm:text-base">
                  {feature.summary}
                </p>
                <ul className="mt-5 space-y-2.5 text-sm text-ink/80">
                  {feature.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-center gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-moss/10 text-moss">
                        <CheckIcon className="h-3.5 w-3.5" />
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={reversed ? 'lg:order-1' : undefined}>
                <FeatureVisual id={feature.id} />
              </div>
            </article>
            </CurtainReveal>
          )
        })}

        {COMING_NEXT_FEATURES.map((feature) => (
          <article
            key={feature.id}
            id={feature.id}
            className="scroll-mt-24 grid items-center gap-8 rounded-[2rem] border border-dashed border-moss/35 bg-moss/5 p-6 sm:p-9 lg:grid-cols-2 lg:gap-12"
          >
            <div>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-moss/12 text-moss">
                  <FeatureIcon id={feature.id} />
                </span>
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-moss">
                  {feature.eyebrow}
                </span>
              </div>
              <h2 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-ink">
                {feature.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink/70 sm:text-base">
                {feature.summary}
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-ink/80">
                {feature.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-moss/12 text-moss">
                      <CheckIcon className="h-3.5 w-3.5" />
                    </span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/book-demo"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-moss hover:text-ember"
              >
                Ask about roadmap timing
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </div>
            <FeatureVisual id={feature.id} />
          </article>
        ))}
      </section>

      <CtaBand />
    </>
  )
}
