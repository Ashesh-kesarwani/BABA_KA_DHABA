import type { Metadata } from 'next'
import Link from 'next/link'
import { DemoForm } from '@/components/website/demo-form'
import { CurtainReveal } from '@/components/ui/website-motion'
import { CheckIcon, LoginIcon } from '@/components/website/icons'

export const metadata: Metadata = {
  title: 'Book a Demo',
  description:
    'Book a free live walkthrough of BABA KA DHABA restaurant POS — tables, orders, live KOT kitchen screen, GST billing, and sales reports.',
}

const PLAN_NOTES: Record<string, string> = {
  starter: 'Interested in the Starter plan.',
  growth: 'Interested in the Growth plan.',
  enterprise: 'Interested in the Enterprise / multi-outlet plan.',
}

const WALKTHROUGH_POINTS = [
  'Menu & category setup using your own dishes',
  'Live dine-in table flow & order entry',
  'Realtime kitchen screen (KOT) & ticket print',
  'GST bill generation across Cash, UPI & Card',
  'Admin sales reports & role permissions',
]

export default async function BookDemoPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>
}) {
  const { plan } = await searchParams
  const normalizedPlan = typeof plan === 'string' ? plan.toLowerCase() : ''
  const defaultMessage = PLAN_NOTES[normalizedPlan] ?? ''

  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-ember/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-moss/15 blur-3xl" />

      <div className="relative mx-auto max-w-6xl px-5 pb-8 pt-12 sm:px-8 sm:pt-16">
        <CurtainReveal>
        <div className="grid overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-lg lg:grid-cols-[0.95fr_1.05fr]">
          <div className="pp-hero-gradient relative flex flex-col justify-between p-7 text-white sm:p-10 lg:p-12">
            <div className="relative">
              <span className="pp-dark-badge inline-flex rounded-full px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
                20-Minute Walkthrough
              </span>
              <h1 className="mt-5 font-serif text-3xl font-medium leading-[1.2] sm:text-4xl">
                See BABA KA DHABA running like a real service shift.
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-[#9eaab4]">
                Leave your details and we will give you a quick, no-pressure demo tailored to your
                counter, kitchen, and billing flow.
              </p>

              <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-cream/55">
                What we&apos;ll cover
              </p>
              <ul className="mt-4 space-y-3 text-sm text-cream/90">
                {WALKTHROUGH_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ember text-white">
                      <CheckIcon className="h-3.5 w-3.5" />
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative mt-10 flex items-center justify-between gap-3 rounded-2xl border border-cream/15 bg-cream/8 p-4 text-xs text-cream/80">
              <span>Already have a staff login?</span>
              <Link
                href="/login"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-cream px-3.5 py-1.5 font-bold text-moss transition hover:bg-ember hover:text-white"
              >
                <LoginIcon className="h-3.5 w-3.5" />
                Login
              </Link>
            </div>
          </div>

          <div className="p-7 sm:p-10 lg:p-12">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
              Book a Demo
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl">
              Tell us about your restaurant
            </h2>
            <p className="mt-2 text-sm text-ink/65">
              Takes under a minute. We will call or message you to pick a convenient slot.
            </p>
            <div className="mt-7">
              <DemoForm defaultMessage={defaultMessage} />
            </div>
          </div>
        </div>
        </CurtainReveal>
      </div>
    </section>
  )
}
