import Link from 'next/link'
import { ClockIcon, MailIcon, PhoneIcon } from './icons'

export function Footer() {
  return (
    <footer className="mt-20 bg-moss text-cream">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-ember/20 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
            <div>
              <Link
                href="/"
                className="inline-flex w-fit items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/40"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-ember font-serif text-2xl font-bold text-white shadow-lg shadow-black/20">
                  D
                </span>
                <span className="font-serif text-2xl font-semibold tracking-tight text-cream">
                  DineDesk
                </span>
              </Link>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/70">
                Calm, fast restaurant POS software built for counters, tables, kitchens, and GST
                billing across India.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-cream/55">
                Product
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-cream/80">
                <li>
                  <Link href="/features" className="transition hover:text-white">
                    Features
                  </Link>
                </li>
                <li>
                  <Link href="/pricing" className="transition hover:text-white">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link href="/book-demo" className="transition hover:text-white">
                    Book a Demo
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="transition hover:text-white">
                    Staff Login
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-cream/55">
                Company
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-cream/80">
                <li>
                  <Link href="/" className="transition hover:text-white">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="transition hover:text-white">
                    About
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="transition hover:text-white">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-cream/55">
                Get in touch
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-cream/80">
                <li className="flex items-center gap-2.5">
                  <MailIcon className="h-4 w-4 shrink-0 text-ember" />
                  <span>hello@dinedesk.in</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <PhoneIcon className="h-4 w-4 shrink-0 text-ember" />
                  <span>+91 98000 00000</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <ClockIcon className="h-4 w-4 shrink-0 text-ember" />
                  <span>Mon–Sat · 9 AM – 8 PM IST</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-cream/12 pt-6 text-xs text-cream/55 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} DineDesk. All rights reserved.</p>
            <p>Built for Indian restaurants, cafes, and dhabas.</p>
          </div>
        </div>
      </div>
    </footer>
  )
}
