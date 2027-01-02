import type { Metadata } from 'next'
import Link from 'next/link'
import { DemoForm } from '@/components/website/demo-form'
import {
  ArrowRightIcon,
  BoxIcon,
  ChartIcon,
  FlameIcon,
  ReceiptIcon,
  ShieldIcon,
  TableIcon,
  UsersIcon,
} from '@/components/website/icons'
import {
  HeroProductShowcase,
  SolutionsAccordion,
  TestimonialsCarousel,
} from '@/components/website/pp-showcase'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'

export const metadata: Metadata = {
  title: { absolute: 'BABA KA DHABA · Simple Restaurant POS & GST Billing' },
  description:
    'Run your tables, orders, kitchen screen (KOT), GST billing, inventory, staff payroll, and sales reports from one crisp restaurant POS.',
}

const OUTLET_BADGES = [
  'Fine Dining',
  'Family Dhabas',
  'Quick Service (QSR)',
  'Cloud Kitchens',
  'Cafes & Bakeries',
  'Sweet Shops',
  'Food Courts',
  'Multi-Outlet Chains',
]

const ECOSYSTEM_CARDS = [
  {
    title: 'POS & Billing',
    desc: 'Dine-In, Takeaway & Delivery in one flow with itemized split bills, CGST/SGST/IGST slabs, and Manager Override PIN security.',
    href: '/features#billing',
    hoverTint: 'hover:bg-[#f3f8fc]',
    tag: 'Core POS',
    icon: ReceiptIcon,
  },
  {
    title: 'Kitchen Display & KOT',
    desc: 'Live real-time station routing (Tandoor, Curry, Chinese, Beverage, Dessert) with variant overrides and clear cooking notes.',
    href: '/features#kot',
    hoverTint: 'hover:bg-[#f0f2fc]',
    tag: 'Kitchen',
    icon: FlameIcon,
  },
  {
    title: 'Recipes & Inventory',
    desc: 'Map ingredients per dish and variant. Auto stock deduction on billing with idempotent protection and low-stock alerts.',
    href: '/features#inventory',
    hoverTint: 'hover:bg-[#fefbfc]',
    tag: 'Stock',
    icon: BoxIcon,
  },
  {
    title: 'Accounting & Staff Ops',
    desc: 'Expense daybook, GSTR-1 reconciliation exports, daily staff attendance, auto payroll calculation, and shift checklists.',
    href: '/features#reports',
    hoverTint: 'hover:bg-[#f3f8fc]',
    tag: 'Growth',
    icon: UsersIcon,
  },
]

const METRICS = [
  { value: '15+', label: 'Integrated POS & operations modules', tint: 'bg-[#fdf5f6] text-[#c52031]', icon: ChartIcon },
  { value: '100%', label: 'Server-calculated GST & RLS security', tint: 'bg-[#f3f8fc] text-[#0d2234]', icon: ShieldIcon },
  { value: '0%', label: 'Hidden fees or bloated legacy menus', tint: 'bg-[#f0f2fc] text-[#c52031]', icon: TableIcon },
]

export default async function HomePage() {
  const lang = await getServerLang()
  const m = MESSAGES[lang]

  return (
    <div className="bg-white text-[#212121]">
      {/* 1. Dark Navy Hero + Overlapping Mockup + Pill Tabs */}
      <HeroProductShowcase
        heroTitle={
          lang === 'hi' ? m.heroTitle : 'Restaurant POS software made simple for every shift.'
        }
        heroSubtitle={m.heroSubtitle}
        ctaBookDemo="Get Started"
        ctaStaffLogin={m.ctaStaffLogin}
      />

      {/* 2. Trusted-By Blush Marquee Strip */}
      <section className="rounded-t-[30px] border-t border-[#fbe7ea] bg-[#fcf6f7] py-10 sm:py-12">
        <p className="px-4 text-center text-xs font-semibold uppercase tracking-[0.14em] text-[#4b5964]">
          Built for <span className="font-bold text-[#c52031]">every format</span> across Indian dining
        </p>
        <div className="mt-6 overflow-hidden">
          <div className="pp-marquee-track items-center gap-5">
            {[...OUTLET_BADGES, ...OUTLET_BADGES].map((name, idx) => (
              <div
                key={`${name}-${idx}`}
                className="flex h-16 shrink-0 items-center justify-center rounded-xl border border-[#fbe7ea] bg-white px-7 text-sm font-semibold text-[#212121] shadow-sm transition hover:scale-105 hover:border-[#f8c6cd] hover:text-[#c52031]"
              >
                {name}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Why Us Dark Bento Grid (Asymmetric 6-col) */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-16">
        <div className="pp-hero-gradient rounded-[30px] px-6 py-16 text-white sm:px-10 sm:py-20 lg:px-14">
          <div className="mx-auto max-w-2xl text-center">
            <span className="pp-dark-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
              Why Us
            </span>
            <h2 className="mt-4 font-serif text-[28px] font-medium leading-[1.2] text-white md:text-[44px]">
              Simplicity meets excellence
            </h2>
            <p className="mt-3 text-sm text-[#9eaab4] sm:text-base">
              Clean screens your counter learns in minutes — backed by strict server-side GST, RBAC, and outlet isolation.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-6">
            {/* Row 1: 4-col wide + 2-col narrow */}
            <article className="flex min-h-[260px] flex-col justify-between rounded-3xl border border-white/5 bg-[#122333] p-8 transition hover:border-white/15 md:col-span-4">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#213c53] text-[#ff6b7a]">
                  <ReceiptIcon className="h-6 w-6" />
                </div>
                <h3 className="mt-6 font-serif text-2xl font-medium text-white">
                  Unified Dine-In, Takeaway &amp; Delivery
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#9cabb7] sm:text-[15px]">
                  Every order flows through one database schema — linking menu variants, kitchen KOTs, stock deductions, and GST invoices automatically.
                </p>
              </div>
              <Link
                href="/features"
                className="mt-6 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#ff6b7a] hover:text-white"
              >
                <span>See all features</span>
                <span className="pp-animated-arrow">
                  <ArrowRightIcon className="h-4 w-4" />
                </span>
              </Link>
            </article>

            <article className="flex min-h-[260px] flex-col justify-between rounded-3xl border border-white/5 bg-[#1b2d3e] p-8 transition hover:border-white/15 md:col-span-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#c52031]/20 text-[#ff6b7a]">
                <ShieldIcon className="h-6 w-6" />
              </div>
              <div>
                <h3 className="mt-6 font-serif text-2xl font-medium text-white">
                  Strict RBAC &amp; Audit
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#9cabb7]">
                  Hashed Manager PIN overrides, 5-try brute-force lockout, soft-delete voids, and immutable audit logs.
                </p>
              </div>
            </article>

            {/* Row 2: 2-col narrow + 4-col wide */}
            <article className="flex min-h-[260px] flex-col justify-between rounded-3xl border border-white/5 bg-[#1b2d3e] p-8 transition hover:border-white/15 md:col-span-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#213c53] text-[#ff6b7a]">
                <FlameIcon className="h-6 w-6" />
              </div>
              <div>
                <h3 className="mt-6 font-serif text-2xl font-medium text-white">
                  Station KOT Routing
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#9cabb7]">
                  Split mixed orders across Tandoor, Curry, Chinese, Beverage, and Dessert stations without dropping variants.
                </p>
              </div>
            </article>

            <article className="flex min-h-[260px] flex-col justify-between rounded-3xl border border-white/5 bg-[#122333] p-8 transition hover:border-white/15 md:col-span-4">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#c52031]/20 text-[#ff6b7a]">
                  <ChartIcon className="h-6 w-6" />
                </div>
                <h3 className="mt-6 font-serif text-2xl font-medium text-white">
                  Automated GST Reconciliation &amp; Daybook
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#9cabb7] sm:text-[15px]">
                  Track daily expenses, compare Output GST vs. Input Tax Credit across 0%, 5%, 12%, and 18% slabs, and download accountant-ready GSTR-1 CSVs.
                </p>
              </div>
              <Link
                href="/pricing"
                className="mt-6 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#ff6b7a] hover:text-white"
              >
                <span>View transparent pricing</span>
                <span className="pp-animated-arrow">
                  <ArrowRightIcon className="h-4 w-4" />
                </span>
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* 4. Ecosystem 2x2 Grid */}
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <span className="pp-light-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
            Ecosystem
          </span>
          <h2 className="mt-4 font-serif text-[28px] font-medium leading-[1.2] text-[#212121] md:text-[42px]">
            Everything your restaurant needs
          </h2>
          <p className="mt-3 text-sm text-[#4b5964] sm:text-base">
            Start with fast GST billing, then switch on kitchen displays, inventory, accounting, and HR payroll as you grow.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
          {ECOSYSTEM_CARDS.map((card) => {
            const Icon = card.icon
            return (
              <Link
                key={card.title}
                href={card.href}
                className={`pp-eco-card group block rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] p-8 shadow-sm sm:p-10 ${card.hoverTint}`}
              >
                <div className="pp-eco-card-inner">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full border border-[#f8c6cd] bg-[#fff7f8] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#c52031]">
                      {card.tag}
                    </span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#c52031] shadow-sm ring-1 ring-[#e5e7eb]">
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                  <h3 className="mt-6 font-serif text-2xl font-medium text-[#212121]">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4b5964] sm:text-[15px]">
                    {card.desc}
                  </p>
                  <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#c52031]">
                    <span>Explore</span>
                    <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* 5. Key Metrics Dark Band */}
      <section className="px-4 sm:px-0">
        <div className="pp-metrics-gradient mx-auto max-w-full rounded-[18px] px-6 py-14 text-white md:rounded-none sm:px-10 sm:py-20">
          <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <span className="pp-dark-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
                Built For Reliability
              </span>
              <h2 className="mt-4 font-serif text-[28px] font-medium leading-[1.2] text-white sm:text-[38px]">
                Engineered for busy lunch &amp; dinner rushes.
              </h2>
            </div>

            <div className="grid gap-8 sm:grid-cols-3 lg:col-span-3">
              {METRICS.map((metric) => {
                const Icon = metric.icon
                return (
                  <div
                    key={metric.label}
                    className="group border-l border-dotted border-[#e3e5f1]/40 pl-6"
                  >
                    <div className={`flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110 ${metric.tint}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <p className="mt-4 font-serif text-4xl font-medium text-white sm:text-5xl">
                      {metric.value}
                    </p>
                    <p className="mt-1.5 text-sm text-[#9eaab4]">{metric.label}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Solutions Accordion + Blush Visual Panel */}
      <SolutionsAccordion />

      {/* 7. Testimonials Carousel */}
      <TestimonialsCarousel />

      {/* 8. Overlapping Demo Lead Form Card */}
      <section className="relative z-20 mx-auto -mb-14 max-w-6xl px-5 pt-4 sm:px-8">
        <div className="pp-demo-card rounded-[14px] p-7 sm:p-12 lg:p-14">
          <div className="grid items-center gap-10 lg:grid-cols-[0.85fr_1.15fr]">
            <div>
              <span className="pp-light-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
                Free Walkthrough
              </span>
              <h2 className="mt-4 font-serif text-3xl font-medium leading-[1.2] text-[#212121] sm:text-[42px]">
                Book a Free Demo
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#4b5964] sm:text-base">
                See how fast your staff can take orders, fire station KOTs, reconcile GST, and track stock across every branch.
              </p>
            </div>
            <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-[#e5e7eb] sm:p-8">
              <DemoForm submitLabel="Submit Request" />
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
