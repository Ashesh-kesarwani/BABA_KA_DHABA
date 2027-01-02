import Link from 'next/link'
import { ArrowRightIcon, LoginIcon } from './icons'

export function CtaBand({
  title = 'Ready to move your counter off paper?',
  description = 'See how BABA KA DHABA handles your tables, kitchen screen, GST bills, and daily reports in a quick 20-minute walkthrough.',
}: {
  title?: string
  description?: string
}) {
  return (
    <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="pp-hero-gradient rounded-2xl px-7 py-12 text-white sm:px-12 sm:py-16">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <span className="pp-dark-badge inline-block rounded-full px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
              Live Walkthrough
            </span>
            <h2 className="mt-4 font-serif text-3xl font-medium leading-[1.2] sm:text-4xl">
              {title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#9eaab4] sm:text-base">{description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/book-demo"
              className="inline-flex items-center gap-2 rounded-lg bg-[#c52031] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#a51b29] active:scale-[0.98]"
            >
              Get Started
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <LoginIcon className="h-4 w-4" />
              Staff Login
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
