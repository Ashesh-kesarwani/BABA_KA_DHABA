import Link from 'next/link'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { ClockIcon, MailIcon, PhoneIcon } from './icons'

export async function Footer() {
  const m = MESSAGES[await getServerLang()]
  return (
    <footer className="mt-20 bg-moss text-cream">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-ember/20 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.3fr_0.9fr_0.9fr_0.9fr_1.1fr]">
            <div>
              <Link
                href="/"
                className="inline-flex w-fit items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/40"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-ember font-serif text-2xl font-bold text-white shadow-lg shadow-black/20">
                  B
                </span>
                <span className="font-serif text-xl font-semibold tracking-tight text-cream">
                  BABA KA DHABA
                </span>
              </Link>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/70">
                {m.footerDesc}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-cream/55">
                {m.footerProduct}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-cream/80">
                <li>
                  <Link href="/features" className="transition hover:text-white">
                    {m.navFeatures}
                  </Link>
                </li>
                <li>
                  <Link href="/marketplace" className="transition hover:text-white">
                    {m.navMarketplace}
                  </Link>
                </li>
                <li>
                  <Link href="/hardware" className="transition hover:text-white">
                    {m.footerHardware}
                  </Link>
                </li>
                <li>
                  <Link href="/pricing" className="transition hover:text-white">
                    {m.navPricing}
                  </Link>
                </li>
                <li>
                  <Link href="/book-demo" className="transition hover:text-white">
                    {m.ctaBookDemo}
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="transition hover:text-white">
                    {m.ctaStaffLogin}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-cream/55">
                {m.footerSolutions}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-cream/80">
                <li>
                  <Link href="/outlets#fine-dine" className="transition hover:text-white">
                    Fine Dine
                  </Link>
                </li>
                <li>
                  <Link href="/outlets#qsr" className="transition hover:text-white">
                    QSR &amp; Fast Food
                  </Link>
                </li>
                <li>
                  <Link href="/outlets#cafe" className="transition hover:text-white">
                    Cafes
                  </Link>
                </li>
                <li>
                  <Link href="/outlets#cloud-kitchen" className="transition hover:text-white">
                    Cloud Kitchens
                  </Link>
                </li>
                <li>
                  <Link href="/outlets" className="transition hover:text-white">
                    {m.footerAllFormats}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-cream/55">
                {m.footerCompany}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-cream/80">
                <li>
                  <Link href="/about" className="transition hover:text-white">
                    {m.footerAbout}
                  </Link>
                </li>
                <li>
                  <Link href="/blog" className="transition hover:text-white">
                    {m.footerBlog}
                  </Link>
                </li>
                <li>
                  <Link href="/partners" className="transition hover:text-white">
                    {m.footerPartners}
                  </Link>
                </li>
                <li>
                  <Link href="/careers" className="transition hover:text-white">
                    {m.footerCareers}
                  </Link>
                </li>
                <li>
                  <Link href="/help" className="transition hover:text-white">
                    {m.footerHelp}
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="transition hover:text-white">
                    {m.navContact}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-cream/55">
                {m.footerContact}
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-cream/80">
                <li className="flex items-center gap-2.5">
                  <MailIcon className="h-4 w-4 shrink-0 text-ember" />
                  <span>hello@babakadhaba.in</span>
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
            <p>© {new Date().getFullYear()} BABA KA DHABA. All rights reserved. · India (INR ₹)</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/privacy" className="transition hover:text-cream">
                {m.footerPrivacy}
              </Link>
              <Link href="/terms" className="transition hover:text-cream">
                {m.footerTerms}
              </Link>
              <Link href="/help" className="transition hover:text-cream">
                {m.footerHelp}
              </Link>
              <Link href="/blog" className="transition hover:text-cream">
                {m.footerBlog}
              </Link>
              <Link href="/contact" className="transition hover:text-cream">
                {m.navContact}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
