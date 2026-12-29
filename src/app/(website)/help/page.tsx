import type { Metadata } from 'next'
import Link from 'next/link'
import { HELP_FAQS } from '@/components/website/catalog-data'
import { CtaBand } from '@/components/website/cta-band'
import { ArrowRightIcon } from '@/components/website/icons'

export const metadata: Metadata = {
  title: 'Help & FAQs',
  description:
    'Answers on Admin and Cashier setup, GST billing, KOT printing, inventory auto-deduction, and BABA KA DHABA support.',
}

export default function HelpPage() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pb-10 pt-12 sm:px-8 sm:pt-16">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Help &amp; Support
          </p>
          <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            Frequently asked questions.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink/70 sm:text-lg">
            Quick guidance on setting up staff logins, GST billing, live kitchen tickets, stock
            recipes, and demo requests.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 pb-8 sm:px-8">
        <div className="space-y-4">
          {HELP_FAQS.map((item) => (
            <details
              key={item.q}
              className="group rounded-[1.5rem] border border-ink/10 bg-white px-6 py-5 shadow-[0_14px_40px_-34px_rgba(29,26,22,0.35)]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-serif text-xl font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                <span>{item.q}</span>
                <span className="text-lg font-normal text-ember transition group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink/70">{item.a}</p>
            </details>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[1.75rem] border border-ink/10 bg-white/80 p-6">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">Still need a hand?</h2>
            <p className="mt-1 text-sm text-ink/65">
              Reach out on our contact page or request a guided walkthrough.
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-cream transition hover:bg-ember"
          >
            Contact Support
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <CtaBand />
    </>
  )
}
