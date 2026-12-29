import type { Metadata } from 'next'
import Link from 'next/link'
import { HELP_FAQS, PLATFORM_STATS, SHIFT_STORIES } from '@/components/website/catalog-data'
import { CtaBand } from '@/components/website/cta-band'
import { DemoForm } from '@/components/website/demo-form'
import { LIVE_FEATURES, type FeatureId } from '@/components/website/feature-data'
import { MarketplaceSection } from '@/components/website/marketplace-section'
import { OutletTypesSection } from '@/components/website/outlet-types-section'
import { ProductWalkthrough } from '@/components/website/product-walkthrough'
import {
  ArrowRightIcon,
  BookOpenIcon,
  BoxIcon,
  ChartIcon,
  CheckIcon,
  FlameIcon,
  LoginIcon,
  ReceiptIcon,
  ShieldIcon,
  TableIcon,
  UsersIcon,
} from '@/components/website/icons'
import { PosPreview } from '@/components/website/pos-preview'
import { MagneticButton } from '@/components/ui/motion-kit'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'

export const metadata: Metadata = {
  title: { absolute: 'BABA KA DHABA · Simple Restaurant POS & GST Billing' },
  description:
    'Run your tables, orders, kitchen screen (KOT), GST billing, and sales reports from one calm restaurant POS.',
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

const FLOW_STEPS = [
  {
    step: '01',
    title: 'Take the table order',
    body: 'Pick a table, tap dishes from your organized menu, and see live running totals immediately.',
  },
  {
    step: '02',
    title: 'Fire the KOT live',
    body: 'Send kitchen tickets straight to the kitchen display in real time or print clean paper slips.',
  },
  {
    step: '03',
    title: 'Close with GST billing',
    body: 'Generate itemized CGST/SGST bills, record Cash, UPI, or Card payment, and review daily sales.',
  },
]

const TRUST_POINTS = [
  'GST-ready CGST & SGST breakdown',
  'Cash, UPI & Card payment tracking',
  'Admin & Cashier role separation',
  'Print-friendly KOT & tax bills',
]

export default async function HomePage() {
  const m = MESSAGES[await getServerLang()]
  const trustPoints = [m.trustGst, m.trustPayments, m.trustRoles, m.trustPrint]

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-ember/15 blur-3xl" />
        <div className="pointer-events-none absolute right-0 top-32 h-96 w-96 rounded-full bg-moss/12 blur-3xl" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-12 sm:px-8 sm:pb-24 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pt-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-ink/12 bg-white/80 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-ember">
              <span className="h-1.5 w-1.5 rounded-full bg-ember" />
              {m.heroBadge}
            </span>

            <h1 className="mt-6 font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-6xl">
              {m.heroTitle}
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink/70 sm:text-lg">
              {m.heroSubtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <MagneticButton>
                <Link
                  href="/book-demo"
                  className="inline-flex items-center gap-2 rounded-full bg-ember px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-ember/25 transition hover:bg-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25"
                >
                  {m.ctaBookDemo}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </MagneticButton>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-white/85 px-6 py-3.5 text-sm font-semibold text-ink transition hover:border-moss hover:text-moss focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
              >
                <LoginIcon className="h-4 w-4" />
                {m.ctaStaffLogin}
              </Link>
            </div>

            <ul className="mt-8 grid gap-2.5 text-sm text-ink/75 sm:grid-cols-2">
              {trustPoints.map((point) => (
                <li key={point} className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-moss/10 text-moss">
                    <CheckIcon className="h-3.5 w-3.5" />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <PosPreview />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <div className="grid grid-cols-2 gap-4 rounded-[2rem] bg-moss px-6 py-7 text-cream shadow-[0_24px_70px_-42px_rgba(31,68,56,0.75)] sm:grid-cols-4 sm:px-10">
          {PLATFORM_STATS.map((stat) => (
            <div key={stat.label} className="text-center sm:text-left">
              <p className="font-serif text-3xl font-semibold text-white sm:text-4xl">
                {stat.value}
              </p>
              <p className="mt-1 text-xs font-medium text-cream/70 sm:text-sm">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-6 sm:px-8">
        <div className="grid gap-4 rounded-[2rem] border border-ink/10 bg-white/80 p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.4)] sm:p-8 lg:grid-cols-3 lg:gap-8">
          {FLOW_STEPS.map((item, idx) => (
            <div
              key={item.step}
              className={
                idx > 0 ? 'border-t border-ink/10 pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0' : ''
              }
            >
              <span className="font-mono text-xs font-bold tracking-[0.2em] text-ember">
                {item.step}
              </span>
              <h2 className="mt-2 font-serif text-xl font-semibold text-ink">{item.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink/65">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-16 sm:px-8 sm:pt-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
              {m.featuresEyebrow}
            </p>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              {m.featuresTitle}
            </h2>
          </div>
          <Link
            href="/features"
            className="inline-flex w-fit items-center gap-1.5 rounded-full border border-ink/15 bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-ember hover:text-ember"
          >
            {m.exploreAllFeatures}
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {LIVE_FEATURES.map((feature) => (
            <article
              key={feature.id}
              className="group flex flex-col rounded-[1.75rem] border border-ink/10 bg-white p-6 transition hover:-translate-y-0.5 hover:border-ember/35 hover:shadow-[0_24px_60px_-38px_rgba(29,26,22,0.45)]"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cream text-ember transition group-hover:bg-ember group-hover:text-white">
                <FeatureIcon id={feature.id} />
              </div>
              <h3 className="mt-5 font-serif text-xl font-semibold text-ink">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{feature.summary}</p>
            </article>
          ))}
        </div>
      </section>

      <ProductWalkthrough />

      <OutletTypesSection compact />

      <MarketplaceSection compact />

      <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24">
        <div className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            {m.storiesEyebrow}
          </p>
          <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
            {m.storiesTitle}
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {SHIFT_STORIES.map((story) => (
            <article
              key={story.title}
              className="rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.35)]"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ember">
                {story.tag}
              </p>
              <h3 className="mt-3 font-serif text-xl font-semibold text-ink">{story.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{story.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24">
        <div className="grid items-center gap-8 rounded-[2rem] border border-ink/10 bg-white p-7 shadow-[0_24px_70px_-42px_rgba(29,26,22,0.45)] sm:p-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
              {m.pricingEyebrow}
            </p>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              {m.pricingTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/65 sm:text-base">
              {m.pricingSubtitle}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-cream transition hover:bg-ember"
              >
                {m.comparePlans}
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link
                href="/book-demo"
                className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-ink/75 transition hover:text-ember"
              >
                {m.customQuote}
              </Link>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-3xl border border-ink/10 bg-cream/65 p-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink/55">Starter</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-ink">₹799</p>
              <p className="text-xs text-ink/55">per month, billed yearly</p>
              <p className="mt-3 text-xs leading-relaxed text-ink/70">
                Menu, tables, orders, GST billing &amp; staff logins.
              </p>
            </div>
            <div className="rounded-3xl bg-moss p-5 text-cream">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-ember">Growth</p>
              <p className="mt-2 font-serif text-3xl font-semibold">₹1,599</p>
              <p className="text-xs text-cream/60">per month, billed yearly</p>
              <p className="mt-3 text-xs leading-relaxed text-cream/80">
                Adds live KOT kitchen screen &amp; admin sales reports.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24">
        <div className="grid items-start gap-8 rounded-[2rem] border border-ink/10 bg-white p-7 shadow-[0_24px_70px_-42px_rgba(29,26,22,0.45)] sm:p-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
              {m.demoEyebrow}
            </p>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              {m.demoTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/65 sm:text-base">
              {m.demoSubtitle}
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-ink/75">
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-moss" />
                Saved securely in Supabase
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-moss" />
                20-minute guided walkthrough
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-moss" />
                No hardware purchase required
              </li>
            </ul>
          </div>
          <DemoForm />
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 pt-20 sm:px-8 sm:pt-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">{m.faqsEyebrow}</p>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              {m.faqsTitle}
            </h2>
          </div>
          <Link
            href="/help"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-moss hover:text-ember"
          >
            {m.seeAllFaqs}
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 space-y-3">
          {HELP_FAQS.slice(0, 5).map((item) => (
            <details
              key={item.q}
              className="group rounded-[1.5rem] border border-ink/10 bg-white px-6 py-4 shadow-[0_14px_40px_-34px_rgba(29,26,22,0.35)]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-serif text-lg font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                <span>{item.q}</span>
                <span className="text-lg font-normal text-ember transition group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-ink/70">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <CtaBand />
    </>
  )
}
