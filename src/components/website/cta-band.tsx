import Link from 'next/link'
import { CurtainReveal, GreyShapes } from '@/components/ui/website-motion'
import { ArrowRightIcon, LoginIcon } from './icons'

export function CtaBand({
  title = 'Ready to move your counter off paper?',
  description = 'See how BABA KA DHABA handles your tables, kitchen screen, GST bills, and daily reports in a quick 20-minute walkthrough.',
}: {
  title?: string
  description?: string
}) {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24">
      <CurtainReveal>
        <div className="relative overflow-hidden rounded-[2rem] bg-moss px-7 py-12 text-cream shadow-[0_28px_80px_-36px_rgba(43,30,22,0.55)] sm:px-12 sm:py-16">
          <GreyShapes className="opacity-35" />
          <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-ember/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-cream/10 blur-3xl" />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-cream/65">
                Live Walkthrough
              </p>
              <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
                {title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-cream/75 sm:text-base">{description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/book-demo"
                className="inline-flex items-center gap-2 rounded-full bg-ember px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-black/20 transition duration-300 hover:scale-[1.03] hover:bg-cream hover:text-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/40"
              >
                Book a Free Demo
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full border border-cream/25 bg-cream/10 px-6 py-3.5 text-sm font-semibold text-cream transition duration-300 hover:scale-[1.03] hover:bg-cream hover:text-moss focus:outline-none focus-visible:ring-4 focus-visible:ring-cream/30"
              >
                <LoginIcon className="h-4 w-4" />
                Staff Login
              </Link>
            </div>
          </div>
        </div>
      </CurtainReveal>
    </section>
  )
}
