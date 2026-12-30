import type { Metadata } from 'next'
import Link from 'next/link'
import { OrangeBubbles } from '@/components/ui/orange-bubbles'
import { PourDrainAbout } from '@/components/website/pour-drain-about'
import { CurtainReveal, ShrinkingHeadline } from '@/components/ui/website-motion'
import { ArrowRightIcon, ShieldIcon, SparkIcon, TableIcon } from '@/components/website/icons'

export const metadata: Metadata = {
  title: 'About',
  description:
    'Learn why BABA KA DHABA was built: calm, fast, clutter-free restaurant POS software for Indian cafes, dhabas, and family restaurants.',
}

const PRINCIPLES = [
  {
    icon: SparkIcon,
    title: 'Fast enough for the rush',
    body: 'Screens stay clean and readable so cashiers ring up orders in seconds — even when every table fills up at once.',
  },
  {
    icon: TableIcon,
    title: 'Counter & kitchen in sync',
    body: 'Orders taken at the table or counter reach the kitchen immediately through live KOT updates and clean printable slips.',
  },
  {
    icon: ShieldIcon,
    title: 'Security built underneath',
    body: 'Admin and Cashier access is separated properly with Supabase authentication and row-level security policies.',
  },
]

const FORMATS = [
  {
    title: 'Dhabas & Casual Dining',
    desc: 'High-turnover tables, rapid repeat orders, clear KOT tickets, and instant GST billing.',
  },
  {
    title: 'Cafes & Chai Counters',
    desc: 'Compact menus, fast UPI/Cash checkout, and simple daily totals at closing time.',
  },
  {
    title: 'Family Restaurants',
    desc: 'Organized dine-in sections, separate Admin oversight, and top-item sales reporting.',
  },
  {
    title: 'Quick-Service Outlets',
    desc: 'Lean browser-based setup with minimal training so new staff pick it up on their first shift.',
  },
]

export default function AboutPage() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pb-12 pt-12 sm:px-8 sm:pt-16">
        <div className="grid items-end gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
              About BABA KA DHABA
            </p>
            <ShrinkingHeadline>
              <h1 className="mt-3 font-serif text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
                Restaurant software that respects how busy a real shift gets.
              </h1>
            </ShrinkingHeadline>
          </div>
          <p className="text-sm leading-relaxed text-ink/70 sm:text-base">
            Most billing tools feel cluttered, outdated, or buried under buttons nobody uses.
            BABA KA DHABA takes the opposite path — only the screens your team actually touches, crafted
            to be learned in minutes.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 sm:px-8">
        <CurtainReveal>
          <div className="grid gap-6 rounded-[2rem] bg-moss p-7 text-cream sm:p-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cream/60">
              Our Story
            </p>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              Built step by step, starting from the floor up.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-cream/80 sm:text-base">
              We started BABA KA DHABA by focusing on the everyday backbone of Indian food businesses:
              secure staff logins, clear menus, table-side ordering, real-time kitchen tickets,
              accurate GST billing, and honest daily sales reports.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-cream/75 sm:text-base">
              Every module is kept deliberately straightforward — and next up, we are bringing
              inventory and stock alerts into the exact same calm interface.
            </p>
          </div>
          <div className="rounded-3xl border border-cream/15 bg-cream/8 p-6 font-mono text-xs text-cream/90">
            <p className="border-b border-dashed border-cream/20 pb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-cream/65">
              BABA KA DHABA Checklist
            </p>
            <ul className="mt-4 space-y-2.5">
              <li className="flex justify-between">
                <span>Role-based Staff Login</span>
                <span className="text-ember">LIVE</span>
              </li>
              <li className="flex justify-between">
                <span>Menu &amp; Categories</span>
                <span className="text-ember">LIVE</span>
              </li>
              <li className="flex justify-between">
                <span>Tables &amp; Dine-in Orders</span>
                <span className="text-ember">LIVE</span>
              </li>
              <li className="flex justify-between">
                <span>Kitchen Screen (KOT)</span>
                <span className="text-ember">LIVE</span>
              </li>
              <li className="flex justify-between">
                <span>GST Billing &amp; Print</span>
                <span className="text-ember">LIVE</span>
              </li>
              <li className="flex justify-between">
                <span>Admin Sales Reports</span>
                <span className="text-ember">LIVE</span>
              </li>
              <li className="flex justify-between text-cream/65">
                <span>Inventory Tracking</span>
                <span>NEXT</span>
              </li>
            </ul>
          </div>
        </div>
        </CurtainReveal>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-16 sm:px-8 sm:pt-20">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Principles</p>
        <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight">
          Three rules behind every screen.
        </h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon
            return (
              <article
                key={item.title}
                className="relative isolate overflow-hidden rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.4)]"
              >
                <OrangeBubbles density="subtle" />
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cream text-ember">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-serif text-xl font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/65">{item.body}</p>
              </article>
            )
          })}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-16 sm:px-8 sm:pt-20">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
              Who it&apos;s for
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight">
              Designed for everyday Indian hospitality.
            </h2>
          </div>
          <Link
            href="/features"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-ink/75 hover:text-ember"
          >
            View features
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FORMATS.map((format) => (
            <div
              key={format.title}
              className="relative isolate overflow-hidden rounded-3xl border border-ink/10 bg-white/85 p-5"
            >
              <OrangeBubbles density="subtle" />
              <h3 className="font-serif text-lg font-semibold text-ink">{format.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{format.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <PourDrainAbout />
    </>
  )
}
