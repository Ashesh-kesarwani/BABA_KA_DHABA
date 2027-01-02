import type { Metadata } from 'next'
import Link from 'next/link'
import { DemoForm } from '@/components/website/demo-form'
import {
  ArrowRightIcon,
  ChartIcon,
  ShieldIcon,
  TableIcon,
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
    badge: 'POS & Billing',
    title: 'Fast GST Counter & Table Billing',
    desc: 'Dine-In, Takeaway & Delivery in one flow with itemized splits, UPI QR, thermal receipts, and Manager PIN overrides.',
    href: '/features#billing',
    hoverTint: 'hover:bg-[#f3f8fc]',
    image: '/images/eco-pos.jpg',
  },
  {
    badge: 'Kitchen Display',
    title: 'Station-Routed KOT & Live Bell',
    desc: 'Automatic routing across Tandoor, Curry, Chinese, Beverage & Dessert stations with live chime alerts and aging timers.',
    href: '/features#kot',
    hoverTint: 'hover:bg-[#fefbfc]',
    image: '/images/eco-kitchen.jpg',
  },
  {
    badge: 'Inventory & PO',
    title: 'Recipes, Audits & GRN Lifecycle',
    desc: 'Map raw materials per variant, auto-deduct on billing, run physical stock variance audits, and manage Draft PO → GRN.',
    href: '/features#inventory',
    hoverTint: 'hover:bg-[#f0f2fc]',
    image: '/images/eco-inventory.jpg',
  },
  {
    badge: 'Staff & Accounting',
    title: 'Attendance, Payroll & GSTR-1',
    desc: 'Daily staff sheets, auto payroll with expense sync, shift checklists, daybook cash flow, and accountant-ready CSV exports.',
    href: '/features#reports',
    hoverTint: 'hover:bg-[#f3f7fe]',
    image: '/images/eco-staff.jpg',
  },
]

const METRICS = [
  { value: '15+', label: 'Integrated POS & ops modules', tint: 'bg-[#fdf5f6] text-[#c52031]', icon: ChartIcon },
  { value: '100%', label: 'Server-verified GST & RLS security', tint: 'bg-[#f3f8fc] text-[#0d2234]', icon: ShieldIcon },
  { value: '0%', label: 'Hidden fees or legacy clutter', tint: 'bg-[#f0f2fc] text-[#c52031]', icon: TableIcon },
]

export default async function HomePage() {
  const lang = await getServerLang()
  const m = MESSAGES[lang]

  return (
    <div className="bg-white text-[#212121]">
      {/* 1. Dark Navy Hero + Overlapping Device Bezel + Pill Switcher */}
      <HeroProductShowcase
        heroTitle={
          lang === 'hi'
            ? m.heroTitle
            : 'All-in-One Software Powering Restaurant Growth At Every Step'
        }
        heroSubtitle={
          lang === 'hi'
            ? m.heroSubtitle
            : 'Run billing, kitchen KOTs, inventory audits, GST reports, and multi-outlet staff shifts from one clean POS built for Indian dining.'
        }
        ctaBookDemo="Get Started"
        ctaStaffLogin={m.ctaStaffLogin}
      />

      {/* 2. Blush Marquee Band with flanking rules */}
      <section className="rounded-t-[30px] border-t border-[#fbe7ea] bg-[#fcf6f7] py-11">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 sm:gap-6">
          <span className="h-px flex-1 bg-[#fbe7ea]" />
          <p className="shrink-0 text-center text-xs font-semibold uppercase tracking-[0.14em] text-[#4b5964]">
            Built for <span className="font-bold text-[#c52031]">every format</span> across Indian dining
          </p>
          <span className="h-px flex-1 bg-[#fbe7ea]" />
        </div>
        <div className="mt-7 overflow-hidden">
          <div className="pp-marquee-track items-center gap-5">
            {[...OUTLET_BADGES, ...OUTLET_BADGES].map((name, idx) => (
              <div
                key={`${name}-${idx}`}
                className="flex h-[72px] w-[176px] shrink-0 items-center justify-center rounded-xl border border-[#fbe7ea] bg-white px-5 text-center text-sm font-semibold text-[#212121] shadow-sm transition duration-300 hover:scale-105 hover:border-[#f8c6cd] hover:text-[#c52031]"
              >
                {name}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Dark Bento Grid (Asymmetric 6-col with real illustrations) */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-8 sm:py-20">
        <div className="pp-hero-gradient rounded-[30px] px-6 py-16 text-white sm:px-10 sm:py-24 lg:px-14">
          <div className="mx-auto max-w-2xl text-center">
            <span className="pp-dark-badge inline-block rounded-full px-4 py-1.5 text-[12px] font-semibold uppercase tracking-[0.0625em]">
              Why Us
            </span>
            <h2 className="mt-4 font-serif text-[26px] font-medium leading-[1.2] text-white md:text-[42px] lg:text-[54px]">
              Simplicity meets excellence
            </h2>
            <p className="mt-3 text-sm text-[#9eaab4] sm:text-[18px]">
              Simple screens your staff learns in minutes — backed by strict GST math, RBAC, and outlet isolation.
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-6">
            {/* Row 1: col-span-4 horizontal split */}
            <article className="grid overflow-hidden rounded-3xl border border-white/5 bg-[#122333] md:col-span-4 md:min-h-[350px] md:grid-cols-2">
              <div className="flex flex-col justify-center p-8 sm:p-10">
                <h3 className="font-serif text-2xl font-medium leading-[1.15] text-white sm:text-[28px]">
                  Unified Dine-In, Takeaway &amp; Delivery
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#9cabb7] sm:text-[16px]">
                  Every order flows through one database schema — linking variants, KOTs, stock deductions, and GST invoices automatically.
                </p>
                <Link
                  href="/features"
                  className="mt-6 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#ff6b7a] hover:text-white"
                >
                  <span>Explore features</span>
                  <span className="pp-animated-arrow">
                    <ArrowRightIcon className="h-4 w-4" />
                  </span>
                </Link>
              </div>
              <div className="flex items-end justify-end p-4 md:p-0">
                <img
                  src="/images/bento-billing.jpg"
                  alt="Unified billing and restaurant order cards illustration"
                  className="h-full max-h-[310px] w-full object-cover md:rounded-tl-2xl"
                />
              </div>
            </article>

            {/* Row 1: col-span-2 vertical stack */}
            <article className="flex flex-col justify-between overflow-hidden rounded-3xl border border-white/5 bg-[#1b2d3e] md:col-span-2 md:min-h-[350px]">
              <div className="p-8 pb-4">
                <h3 className="font-serif text-2xl font-medium leading-[1.15] text-white sm:text-[26px]">
                  Strict RBAC &amp; Audit
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#9cabb7]">
                  Hashed Manager PIN overrides, 5-try lockout, soft-delete voids, and immutable audit logs.
                </p>
              </div>
              <img
                src="/images/bento-security.jpg"
                alt="Security shield protecting restaurant invoices"
                className="aspect-[4/3] w-full object-cover"
              />
            </article>

            {/* Row 2: col-span-2 vertical stack */}
            <article className="flex flex-col justify-between overflow-hidden rounded-3xl border border-white/5 bg-[#1b2d3e] md:col-span-2 md:min-h-[360px]">
              <div className="p-8 pb-4">
                <h3 className="font-serif text-2xl font-medium leading-[1.15] text-white sm:text-[26px]">
                  Station KOT Routing
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#9cabb7]">
                  Split mixed orders across Tandoor, Curry, Chinese, Beverage &amp; Dessert stations seamlessly.
                </p>
              </div>
              <img
                src="/images/bento-routing.jpg"
                alt="Smart kitchen station routing tracks illustration"
                className="aspect-[4/3] w-full object-cover"
              />
            </article>

            {/* Row 2: col-span-4 horizontal split */}
            <article className="grid overflow-hidden rounded-3xl border border-white/5 bg-[#122333] md:col-span-4 md:min-h-[360px] md:grid-cols-2">
              <div className="flex flex-col justify-center p-8 sm:p-10">
                <h3 className="font-serif text-2xl font-medium leading-[1.15] text-white sm:text-[28px]">
                  Automated GST &amp; Daybook Analytics
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#9cabb7] sm:text-[16px]">
                  Track expenses, reconcile Output vs. Input GST across 0%, 5%, 12%, and 18% slabs, and export accountant-ready GSTR-1 CSVs.
                </p>
                <Link
                  href="/pricing"
                  className="mt-6 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#ff6b7a] hover:text-white"
                >
                  <span>See pricing</span>
                  <span className="pp-animated-arrow">
                    <ArrowRightIcon className="h-4 w-4" />
                  </span>
                </Link>
              </div>
              <div className="flex items-end justify-end p-4 md:p-0">
                <img
                  src="/images/bento-analytics.jpg"
                  alt="GST accounting and analytics chart illustration"
                  className="h-full max-h-[320px] w-full object-cover md:rounded-tl-2xl"
                />
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 4. Ecosystem 2x2 Grid with generated UI/product previews */}
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <span className="pp-light-badge inline-block rounded-full px-4 py-1.5 text-[12px] font-bold uppercase tracking-[0.4px]">
            Ecosystem
          </span>
          <h2 className="mt-4 font-serif text-[26px] font-medium leading-[1.2] text-[#212121] md:text-[46px] lg:text-[52px]">
            Everything your restaurant needs
          </h2>
          <p className="mt-3 text-sm text-[#4b5964] sm:text-[18px]">
            Start with fast GST billing, then switch on kitchen displays, stock audits, accounting, and payroll as you grow.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-2">
          {ECOSYSTEM_CARDS.map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className={`pp-eco-card group flex flex-col justify-between overflow-hidden rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] px-8 pt-10 text-center shadow-sm sm:px-12 sm:pt-12 ${card.hoverTint}`}
            >
              <div className="pp-eco-card-inner mx-auto max-w-md pb-8">
                <span className="inline-block rounded-full border border-[#f8c6cd] bg-[#fff7f8] px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#c52031]">
                  {card.badge}
                </span>
                <h3 className="mt-4 font-serif text-2xl font-medium text-[#212121] sm:text-[28px]">
                  {card.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4b5964] sm:text-[15px]">
                  {card.desc}
                </p>
              </div>
              <div className="overflow-hidden rounded-t-xl border border-b-0 border-[#e5e7eb] bg-white shadow-sm">
                <img
                  src={card.image}
                  alt={card.title}
                  className="aspect-[16/9] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. Full-Bleed Key Metrics Dark Band */}
      <section className="px-4 sm:px-0">
        <div className="pp-metrics-gradient mx-auto max-w-full rounded-[18px] px-6 py-14 text-white sm:px-10 sm:py-20 md:rounded-none">
          <div className="mx-auto grid max-w-7xl items-center gap-10 md:grid-cols-5">
            <div className="md:col-span-2">
              <span className="pp-dark-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
                Built For Reliability
              </span>
              <h2 className="mt-4 font-serif text-[28px] font-medium leading-[1.2] text-white lg:text-[46px]">
                Engineered for every rush hour.
              </h2>
            </div>

            <div className="grid gap-8 sm:grid-cols-3 md:col-span-3 md:gap-0">
              {METRICS.map((metric) => {
                const Icon = metric.icon
                return (
                  <div
                    key={metric.label}
                    className="group py-4 md:border-l md:border-dotted md:border-[#e3e5f1]/50 md:pl-8 md:pr-4"
                  >
                    <div
                      className={`flex h-[76px] w-[76px] items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110 lg:h-[92px] lg:w-[92px] ${metric.tint}`}
                    >
                      <Icon className="h-8 w-8 lg:h-10 lg:w-10" />
                    </div>
                    <p className="mt-5 font-serif text-4xl font-medium leading-none text-white lg:text-[48px]">
                      {metric.value}
                    </p>
                    <p className="mt-2 text-sm text-[#9eaab4] lg:text-[16px]">{metric.label}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Solutions Accordion + Pastel Preview Panel */}
      <SolutionsAccordion />

      {/* 7. Testimonials Carousel (2 full + peek) */}
      <TestimonialsCarousel />

      {/* 8. Overlapping Demo Lead Form Card */}
      <section className="relative z-[2] mx-auto -mb-44 max-w-6xl px-5 pt-4 sm:px-8 lg:-mb-56">
        <div className="pp-demo-card rounded-[14px] bg-[#f2f4f6] p-7 shadow-xl shadow-[#413817]/15 sm:p-12 lg:p-16">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <h2 className="font-serif text-3xl font-medium leading-[1.1] text-[#212121] lg:text-[52px]">
                Book a Free Demo
              </h2>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#64748b] sm:text-[16px]">
                See how fast your staff can punch orders, fire station KOTs, reconcile GST, and track stock across every branch.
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
