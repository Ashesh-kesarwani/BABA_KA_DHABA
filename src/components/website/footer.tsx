import Link from 'next/link'
import { Brand } from '@/components/brand'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { ClockIcon, MailIcon, PhoneIcon } from './icons'

export async function Footer() {
  const m = MESSAGES[await getServerLang()]
  return (
    <footer className="relative z-[1] bg-[#09151f] pt-56 text-white lg:pt-72">
      <div className="mx-auto max-w-7xl px-5 pb-8 sm:px-8">
        {/* Top bar: Brand + contact center + quick links */}
        <div className="flex flex-wrap items-center justify-between gap-6 border-b border-[#2a343d] pb-7">
          <Brand tone="dark" />
          <div className="flex flex-wrap items-center gap-5 text-sm text-[#cbd5e1]">
            <span className="inline-flex items-center gap-2">
              <PhoneIcon className="h-4 w-4 text-[#c52031]" />
              +91 98000 00000
            </span>
            <span className="inline-flex items-center gap-2">
              <MailIcon className="h-4 w-4 text-[#c52031]" />
              hello@babakadhaba.in
            </span>
            <span className="inline-flex items-center gap-2">
              <ClockIcon className="h-4 w-4 text-[#c52031]" />
              9 AM – 10 PM IST
            </span>
          </div>
          <Link
            href="/login"
            className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white transition hover:border-[#c52031] hover:bg-[#c52031]"
          >
            {m.ctaStaffLogin} →
          </Link>
        </div>

        {/* Middle links + trust badges band */}
        <div className="grid gap-8 py-10 md:grid-cols-4">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9eaab4]">
              {m.footerProduct}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-white/80">
              <li><Link href="/features" className="transition hover:text-white">{m.navFeatures}</Link></li>
              <li><Link href="/marketplace" className="transition hover:text-white">{m.navMarketplace}</Link></li>
              <li><Link href="/hardware" className="transition hover:text-white">{m.footerHardware}</Link></li>
              <li><Link href="/pricing" className="transition hover:text-white">{m.navPricing}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9eaab4]">
              {m.footerSolutions}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-white/80">
              <li><Link href="/outlets#fine-dine" className="transition hover:text-white">Fine Dine</Link></li>
              <li><Link href="/outlets#qsr" className="transition hover:text-white">QSR &amp; Fast Food</Link></li>
              <li><Link href="/outlets#cafe" className="transition hover:text-white">Cafes &amp; Bakeries</Link></li>
              <li><Link href="/outlets" className="transition hover:text-white">{m.footerAllFormats}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9eaab4]">
              {m.footerCompany}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-white/80">
              <li><Link href="/about" className="transition hover:text-white">{m.footerAbout}</Link></li>
              <li><Link href="/blog" className="transition hover:text-white">{m.footerBlog}</Link></li>
              <li><Link href="/careers" className="transition hover:text-white">{m.footerCareers}</Link></li>
              <li><Link href="/contact" className="transition hover:text-white">{m.navContact}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9eaab4]">
              Platform Guarantees
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {['GST Ready', 'Multi-Outlet RLS', 'Live KDS', 'Thermal 58/80mm', 'Audit Logs', 'QR Self-Order'].map((pill) => (
                <span
                  key={pill}
                  className="rounded-full border border-white/15 bg-[#122333] px-3 py-1 text-[11px] font-medium text-[#cbd5e1]"
                >
                  {pill}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col items-start justify-between gap-4 border-t border-[#2a343d] pt-5 text-xs text-[#9eaab4] sm:flex-row sm:items-center md:text-sm">
          <p>© {new Date().getFullYear()} BABA KA DHABA. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/privacy" className="transition hover:text-white">Privacy Policy</Link>
            <span>•</span>
            <Link href="/terms" className="transition hover:text-white">Terms</Link>
            <span>•</span>
            <Link href="/feedback" className="transition hover:text-white">Guest Feedback</Link>
          </div>
          <span className="rounded-full border border-white/15 bg-[#122333] px-3 py-1 text-xs font-medium text-white">
            India (INR ₹)
          </span>
        </div>
      </div>
    </footer>
  )
}
