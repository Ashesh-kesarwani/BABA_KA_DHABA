import Link from 'next/link'
import { Brand } from '@/components/brand'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { ClockIcon, MailIcon, PhoneIcon } from './icons'

export async function Footer() {
  const m = MESSAGES[await getServerLang()]
  return (
    <footer className="bg-[#09151f] text-white">
      <div className="mx-auto max-w-7xl px-5 pb-12 pt-16 sm:px-8 sm:pt-20">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.35fr_0.9fr_0.9fr_0.9fr_1.1fr]">
          <div>
            <Brand tone="dark" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#9eaab4]">
              {m.footerDesc}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {['GST Ready', 'Multi-Outlet', 'Live KOT'].map((pill) => (
                <span
                  key={pill}
                  className="rounded-full border border-white/15 bg-[#122333] px-3 py-1 text-[11px] font-medium text-[#cbd5e1]"
                >
                  {pill}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9eaab4]">
              {m.footerProduct}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li><Link href="/features" className="transition hover:text-white">{m.navFeatures}</Link></li>
              <li><Link href="/marketplace" className="transition hover:text-white">{m.navMarketplace}</Link></li>
              <li><Link href="/hardware" className="transition hover:text-white">{m.footerHardware}</Link></li>
              <li><Link href="/pricing" className="transition hover:text-white">{m.navPricing}</Link></li>
              <li><Link href="/book-demo" className="transition hover:text-white">{m.ctaBookDemo}</Link></li>
              <li><Link href="/login" className="transition hover:text-white">{m.ctaStaffLogin}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9eaab4]">
              {m.footerSolutions}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li><Link href="/outlets#fine-dine" className="transition hover:text-white">Fine Dine</Link></li>
              <li><Link href="/outlets#qsr" className="transition hover:text-white">QSR &amp; Fast Food</Link></li>
              <li><Link href="/outlets#cafe" className="transition hover:text-white">Cafes</Link></li>
              <li><Link href="/outlets#cloud-kitchen" className="transition hover:text-white">Cloud Kitchens</Link></li>
              <li><Link href="/outlets" className="transition hover:text-white">{m.footerAllFormats}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9eaab4]">
              {m.footerCompany}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li><Link href="/about" className="transition hover:text-white">{m.footerAbout}</Link></li>
              <li><Link href="/blog" className="transition hover:text-white">{m.footerBlog}</Link></li>
              <li><Link href="/partners" className="transition hover:text-white">{m.footerPartners}</Link></li>
              <li><Link href="/careers" className="transition hover:text-white">{m.footerCareers}</Link></li>
              <li><Link href="/help" className="transition hover:text-white">{m.footerHelp}</Link></li>
              <li><Link href="/contact" className="transition hover:text-white">{m.navContact}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9eaab4]">
              {m.footerContact}
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-white/80">
              <li className="flex items-center gap-2.5">
                <MailIcon className="h-4 w-4 shrink-0 text-[#c52031]" />
                <span>hello@babakadhaba.in</span>
              </li>
              <li className="flex items-center gap-2.5">
                <PhoneIcon className="h-4 w-4 shrink-0 text-[#c52031]" />
                <span>+91 98000 00000</span>
              </li>
              <li className="flex items-center gap-2.5">
                <ClockIcon className="h-4 w-4 shrink-0 text-[#c52031]" />
                <span>Mon–Sun · 9 AM – 10 PM IST</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#2a343d] pt-6 text-xs text-[#9eaab4] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} BABA KA DHABA. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacy" className="transition hover:text-white">Privacy Policy</Link>
            <Link href="/terms" className="transition hover:text-white">Terms</Link>
            <Link href="/feedback" className="transition hover:text-white">Guest Feedback</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
