import type { Metadata } from 'next'
import Link from 'next/link'
import { OrangeBubbles } from '@/components/ui/orange-bubbles'
import {
  CurtainReveal,
  GalleryStretch,
  GrowingCard,
  ShrinkingHeadline,
} from '@/components/ui/website-motion'
import { HELP_FAQS, PLATFORM_STATS, SHIFT_STORIES } from '@/components/website/catalog-data'
import { DemoForm } from '@/components/website/demo-form'
import { LIVE_FEATURES, type FeatureId } from '@/components/website/feature-data'
import { MarketplaceSection } from '@/components/website/marketplace-section'
import { OutletTypesSection } from '@/components/website/outlet-types-section'
import { PourDrainAbout } from '@/components/website/pour-drain-about'
import { PourScrollHero } from '@/components/website/pour-scroll-hero'
import { ProductWalkthrough } from '@/components/website/product-walkthrough'
import {
  ArrowRightIcon,
  BookOpenIcon,
  BoxIcon,
  ChartIcon,
  FlameIcon,
  ReceiptIcon,
  ShieldIcon,
  TableIcon,
  UsersIcon,
} from '@/components/website/icons'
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

export default async function HomePage() {
  const lang = await getServerLang()
  const m = MESSAGES[lang]

  return (
    <>
      <PourScrollHero
        lang={lang}
        badge={m.heroBadge}
        heroTitle={m.heroTitle}
        heroSubtitle={m.heroSubtitle}
        ctaBookDemo={m.ctaBookDemo}
        ctaStaffLogin={m.ctaStaffLogin}
      />

      <section className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <CurtainReveal>
          <div className="grid grid-cols-2 gap-4 rounded-[2rem] bg-moss px-6 py-7 text-cream shadow-[0_24px_70px_-42px_rgba(43,30,22,0.55)] sm:grid-cols-4 sm:px-10">
            {PLATFORM_STATS.map((stat) => (
              <div key={stat.label} className="text-center sm:text-left">
                <p className="font-serif text-3xl font-semibold text-white sm:text-4xl">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs font-medium text-cream/75 sm:text-sm">{stat.label}</p>
              </div>
            ))}
          </div>
        </CurtainReveal>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-6 sm:px-8">
        <GrowingCard>
          <div className="relative isolate grid gap-4 overflow-hidden rounded-[2rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.38)] transition duration-300 hover:border-ink/20 sm:p-8 lg:grid-cols-3 lg:gap-8">
            <OrangeBubbles />
            {FLOW_STEPS.map((item, idx) => (
              <div
                key={item.step}
                className={
                  idx > 0
                    ? 'border-t border-ink/10 pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0'
                    : ''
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
        </GrowingCard>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-16 sm:px-8 sm:pt-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="font-sans text-xs font-bold uppercase tracking-[0.22em] text-ember">
              {m.featuresEyebrow}
            </p>
            <ShrinkingHeadline>
              <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                {m.featuresTitle}
              </h2>
            </ShrinkingHeadline>
          </div>
          <Link
            href="/features"
            className="draw-underline inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-moss/40 bg-transparent px-4 py-2 text-sm font-semibold text-ink transition duration-300 hover:border-ember hover:text-ember"
          >
            {m.exploreAllFeatures}
            <ArrowRightIcon className="h-4 w-4 text-ember" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {LIVE_FEATURES.map((feature, index) => (
            <GrowingCard key={feature.id} delayMs={(index % 4) * 55} className="flex">
              <article className="group relative isolate flex w-full flex-col overflow-hidden rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.38)] transition duration-300 hover:border-ember/35 hover:shadow-[0_24px_60px_-38px_rgba(29,26,22,0.45)]">
                <OrangeBubbles density="subtle" />
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cream text-ember transition group-hover:bg-ember group-hover:text-white">
                  <FeatureIcon id={feature.id} />
                </div>
                <h3 className="mt-5 font-serif text-xl font-semibold text-ink">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/65">{feature.summary}</p>
              </article>
            </GrowingCard>
          ))}
        </div>
      </section>

      <ProductWalkthrough />

      <OutletTypesSection compact />

      <MarketplaceSection compact />

      <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24">
        <div className="max-w-xl">
          <p className="font-sans text-xs font-bold uppercase tracking-[0.22em] text-ember">
            {m.storiesEyebrow}
          </p>
          <ShrinkingHeadline>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {m.storiesTitle}
            </h2>
          </ShrinkingHeadline>
        </div>

        <div className="mt-10">
          <GalleryStretch
            items={SHIFT_STORIES.map((story) => ({
              tag: story.tag,
              title: story.title,
              body: story.body,
              meta: 'BABA KA DHABA Workflow',
            }))}
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24">
        <CurtainReveal>
          <div className="relative isolate grid items-center gap-8 overflow-hidden rounded-[2rem] border border-ink/10 bg-white p-7 shadow-[0_24px_70px_-42px_rgba(29,26,22,0.45)] transition duration-300 hover:border-ink/20 sm:p-10 lg:grid-cols-[1.1fr_0.9fr]">
            <OrangeBubbles />
            <div>
              <p className="font-sans text-xs font-bold uppercase tracking-[0.22em] text-ember">
                {m.pricingEyebrow}
              </p>
              <ShrinkingHeadline>
                <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                  {m.pricingTitle}
                </h2>
              </ShrinkingHeadline>
              <p className="mt-3 text-sm leading-relaxed text-ink/70 sm:text-base">
                {m.pricingSubtitle}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-2 rounded-full bg-ember px-5 py-3 text-sm font-semibold text-cream shadow-lg shadow-ember/20 transition duration-300 hover:bg-ink"
                >
                  {m.comparePlans}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <Link
                  href="/book-demo"
                  className="draw-underline inline-flex items-center gap-2 rounded-full border border-moss/35 px-5 py-3 text-sm font-semibold text-ink transition duration-300 hover:border-ember hover:text-ember"
                >
                  {m.customQuote}
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <GrowingCard className="flex">
                <div className="relative isolate w-full overflow-hidden rounded-3xl border border-ink/10 bg-cream/40 p-5 transition duration-300 hover:border-ember/35">
                  <OrangeBubbles density="subtle" />
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-moss">Starter</p>
                  <p className="mt-2 font-serif text-3xl font-semibold text-ink">₹799</p>
                  <p className="text-xs text-ink/55">per month, billed yearly</p>
                  <p className="mt-3 text-xs leading-relaxed text-ink/70">
                    Menu, tables, orders, GST billing &amp; staff logins.
                  </p>
                </div>
              </GrowingCard>
              <GrowingCard delayMs={70} className="flex">
                <div className="w-full rounded-3xl bg-moss p-5 text-cream">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-ember">Growth</p>
                  <p className="mt-2 font-serif text-3xl font-semibold text-cream">₹1,599</p>
                  <p className="text-xs text-cream/65">per month, billed yearly</p>
                  <p className="mt-3 text-xs leading-relaxed text-cream/85">
                    Adds live KOT kitchen screen &amp; admin sales reports.
                  </p>
                </div>
              </GrowingCard>
            </div>
          </div>
        </CurtainReveal>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24">
        <CurtainReveal>
          <div className="relative isolate grid items-start gap-8 overflow-hidden rounded-[2rem] border border-ink/10 bg-white p-7 shadow-[0_24px_70px_-42px_rgba(29,26,22,0.45)] transition duration-300 hover:border-ink/20 sm:p-10 lg:grid-cols-[0.9fr_1.1fr]">
            <OrangeBubbles />
            <div>
              <p className="font-sans text-xs font-bold uppercase tracking-[0.22em] text-ember">
                {m.demoEyebrow}
              </p>
              <ShrinkingHeadline>
                <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                  {m.demoTitle}
                </h2>
              </ShrinkingHeadline>
              <p className="mt-3 text-sm leading-relaxed text-ink/70 sm:text-base">
                {m.demoSubtitle}
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-ink/70">
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-ember" />
                  Saved securely in Supabase
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-ember" />
                  20-minute guided walkthrough
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-ember" />
                  No hardware purchase required
                </li>
              </ul>
            </div>
            <DemoForm />
          </div>
        </CurtainReveal>
      </section>

      <section className="mx-auto max-w-4xl px-5 pt-20 sm:px-8 sm:pt-24">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-sans text-xs font-bold uppercase tracking-[0.22em] text-ember">
              {m.faqsEyebrow}
            </p>
            <ShrinkingHeadline>
              <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                {m.faqsTitle}
              </h2>
            </ShrinkingHeadline>
          </div>
          <Link
            href="/help"
            className="draw-underline inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-moss transition duration-300 hover:text-ember"
          >
            {m.seeAllFaqs}
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 space-y-3">
          {HELP_FAQS.slice(0, 5).map((item, index) => (
            <GrowingCard key={item.q} delayMs={index * 40}>
              <details className="group relative isolate overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white px-6 py-4 shadow-[0_14px_40px_-34px_rgba(29,26,22,0.35)] transition hover:border-ember/35 open:border-ember/35">
                <OrangeBubbles density="subtle" />
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-serif text-lg font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                  <span>{item.q}</span>
                  <span className="text-lg font-normal text-ember transition duration-300 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-ink/70">{item.a}</p>
              </details>
            </GrowingCard>
          ))}
        </div>
      </section>

      <PourDrainAbout />
    </>
  )
}
