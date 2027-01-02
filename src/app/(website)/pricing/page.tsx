import type { Metadata } from 'next'
import { CtaBand } from '@/components/website/cta-band'
import { CheckIcon } from '@/components/website/icons'
import { PricingGrid } from '@/components/website/pricing-grid'

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Transparent monthly and annual INR pricing plans for BABA KA DHABA restaurant POS and GST billing.',
}

const INCLUDED_ITEMS = [
  'Web-based POS — works on laptop, tablet, or desktop browser',
  'Secure role-based login for Admin & Cashier staff',
  'GST-ready bill calculation (CGST & SGST split)',
  'Print-friendly receipts & KOT slips',
  'Guided onboarding & menu setup walkthrough',
  'Cloud database powered by Supabase with row-level security',
]

const FAQS = [
  {
    q: 'Do we need special hardware to run BABA KA DHABA?',
    a: 'No. BABA KA DHABA runs right inside any modern browser on your existing laptop, desktop, or tablet. Any standard browser-compatible printer can print bills and KOT tickets.',
  },
  {
    q: 'Can Cashiers view sales reports or edit staff roles?',
    a: 'No. Admin sales reports and role controls are locked to Admin accounts only, both in the UI and through Supabase database security rules.',
  },
  {
    q: 'How does GST billing work?',
    a: 'BABA KA DHABA automatically splits GST into CGST and SGST on generated bills, records the payment mode (Cash, UPI, or Card), and produces clean printable invoices.',
  },
  {
    q: 'How do we get started?',
    a: 'Book a free demo using the form on our site. We will walk you through the counter, kitchen screen, and reporting flow, then set up your Admin login and menu.',
  },
]

export default function PricingPage() {
  return (
    <>
      <section className="pp-hero-gradient rounded-b-[24px] px-5 pb-14 pt-12 text-center text-white sm:px-8 sm:pt-16">
        <span className="pp-dark-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
          Pricing
        </span>
        <h1 className="mx-auto mt-4 max-w-2xl font-serif text-[32px] font-medium leading-[1.15] tracking-tight sm:text-5xl">
          Honest pricing for every kind of kitchen.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#9eaab4]">
          Pick a plan that fits your service today. Upgrade smoothly as you add kitchen screens,
          reporting, or more outlets.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-8 pt-10 text-left sm:px-8">
        <PricingGrid />
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-8 sm:px-8">
        <div className="rounded-[2rem] border border-ink/10 bg-white p-7 sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-moss">
            Included on every plan
          </p>
          <h2 className="mt-2 font-serif text-2xl font-semibold sm:text-3xl">
            Built cleanly from day one.
          </h2>
          <ul className="mt-6 grid gap-3.5 text-sm text-ink/80 sm:grid-cols-2 lg:grid-cols-3">
            {INCLUDED_ITEMS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-moss/10 text-moss">
                  <CheckIcon className="h-3.5 w-3.5" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 pt-16 sm:px-8 sm:pt-20">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">FAQ</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight">
            Common questions
          </h2>
        </div>

        <div className="mt-8 space-y-3">
          {FAQS.map((faq) => (
            <details
              key={faq.q}
              className="group rounded-2xl border border-ink/10 bg-white px-6 py-4 open:border-ember/35 open:shadow-sm"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-ink sm:text-base">
                <span>{faq.q}</span>
                <span className="shrink-0 font-mono text-lg text-ember transition group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink/70">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <CtaBand
        title="Not sure which plan fits your restaurant?"
        description="Tell us about your tables and daily rush in a quick demo and we will recommend the simplest setup."
      />
    </>
  )
}
