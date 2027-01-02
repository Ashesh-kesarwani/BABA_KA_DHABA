'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Brand } from '@/components/brand'
import { useLang } from '@/components/lang-provider'
import { CloseIcon, MenuIcon } from './icons'

type NavGroup = {
  labelKey: 'navProducts' | 'navResources'
  items: { href: string; label: string; desc: string }[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'navProducts',
    items: [
      { href: '/features', label: 'POS & Billing', desc: 'GST invoices, tables, KOT & inventory' },
      { href: '/outlets', label: 'Restaurant Formats', desc: 'Fine dine, QSR, cafes & cloud kitchens' },
      { href: '/marketplace', label: 'Suite & Marketplace', desc: 'Integrations & connected modules' },
      { href: '/hardware', label: 'Hardware', desc: 'Thermal printers, KDS tablets & QR stands' },
      { href: '/pricing', label: 'Pricing', desc: 'Simple plans for every outlet size' },
    ],
  },
  {
    labelKey: 'navResources',
    items: [
      { href: '/blog', label: 'Blog & Guides', desc: 'Playbooks & POS glossary' },
      { href: '/help', label: 'Help & FAQs', desc: 'Setup & billing answers' },
      { href: '/partners', label: 'Partners', desc: 'Reseller & channel program' },
      { href: '/contact', label: 'Contact Us', desc: 'Sales & support desk' },
    ],
  },
]

export function Navbar() {
  const pathname = usePathname()
  const { lang, setLang, t } = useLang()
  const [open, setOpen] = useState(false)
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  function isActive(href: string) {
    return href === '/' ? pathname === '/' : pathname.startsWith(href)
  }

  return (
    <header
      className={`sticky top-0 z-[999] bg-[#09151f] text-white transition-shadow duration-200 ${
        scrolled ? 'shadow-[0_4px_12px_rgba(0,0,0,0.28)]' : ''
      }`}
    >
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
        <div className="w-auto shrink-0 sm:w-56">
          <Brand tone="dark" />
        </div>

        {/* Clean 4-item centered navigation */}
        <nav aria-label="Website" className="hidden items-center space-x-6 lg:flex">
          <div
            className="relative"
            onMouseEnter={() => setOpenGroup('navProducts')}
            onMouseLeave={() => setOpenGroup(null)}
          >
            <button
              type="button"
              onClick={() => setOpenGroup(openGroup === 'navProducts' ? null : 'navProducts')}
              aria-expanded={openGroup === 'navProducts'}
              className="inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent py-2 text-[16px] font-normal leading-6 text-white transition hover:border-b-[#c52031]"
            >
              <span>{t('navProducts')}</span>
              <span className="font-mono text-sm font-bold text-[#ef4444]">
                {openGroup === 'navProducts' ? '−' : '+'}
              </span>
            </button>
            <div
              className={`absolute left-0 top-full z-50 w-64 pt-2 transition-all duration-200 ${
                openGroup === 'navProducts'
                  ? 'pointer-events-auto translate-y-0 opacity-100'
                  : 'pointer-events-none -translate-y-1 opacity-0'
              }`}
            >
              <div className="rounded-md bg-white py-2 text-[#212121] shadow-lg ring-1 ring-black/5">
                {NAV_GROUPS[0].items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpenGroup(null)}
                    className="block px-4 py-2 transition hover:bg-gray-100"
                  >
                    <p className="text-[15px] font-medium text-[#212121]">{item.label}</p>
                    <p className="text-xs text-[#64748b]">{item.desc}</p>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <Link
            href="/about"
            className={`whitespace-nowrap border-b-2 py-2 text-[16px] font-normal leading-6 text-white transition ${
              isActive('/about')
                ? 'border-b-[#c52031]'
                : 'border-transparent hover:border-b-[#c52031]'
            }`}
          >
            About Us
          </Link>

          <Link
            href="/careers"
            className={`whitespace-nowrap border-b-2 py-2 text-[16px] font-normal leading-6 text-white transition ${
              isActive('/careers')
                ? 'border-b-[#c52031]'
                : 'border-transparent hover:border-b-[#c52031]'
            }`}
          >
            Careers
          </Link>

          <div
            className="relative"
            onMouseEnter={() => setOpenGroup('navResources')}
            onMouseLeave={() => setOpenGroup(null)}
          >
            <button
              type="button"
              onClick={() => setOpenGroup(openGroup === 'navResources' ? null : 'navResources')}
              aria-expanded={openGroup === 'navResources'}
              className="inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent py-2 text-[16px] font-normal leading-6 text-white transition hover:border-b-[#c52031]"
            >
              <span>{t('navResources')}</span>
              <span className="font-mono text-sm font-bold text-[#ef4444]">
                {openGroup === 'navResources' ? '−' : '+'}
              </span>
            </button>
            <div
              className={`absolute left-0 top-full z-50 w-60 pt-2 transition-all duration-200 ${
                openGroup === 'navResources'
                  ? 'pointer-events-auto translate-y-0 opacity-100'
                  : 'pointer-events-none -translate-y-1 opacity-0'
              }`}
            >
              <div className="rounded-md bg-white py-2 text-[#212121] shadow-lg ring-1 ring-black/5">
                {NAV_GROUPS[1].items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpenGroup(null)}
                    className="block px-4 py-2 transition hover:bg-gray-100"
                  >
                    <p className="text-[15px] font-medium text-[#212121]">{item.label}</p>
                    <p className="text-xs text-[#64748b]">{item.desc}</p>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </nav>

        {/* Right single crimson CTA + quiet Login */}
        <div className="hidden shrink-0 items-center justify-end gap-4 lg:flex sm:w-56">
          <Link
            href="/login"
            className="text-sm font-medium text-white/80 transition hover:text-white"
          >
            Login
          </Link>
          <Link
            href="/book-demo"
            className="inline-flex h-[44px] items-center justify-center rounded-lg bg-[#c52031] px-4 text-sm font-medium leading-5 text-white transition hover:bg-[#a51b29] active:scale-[0.98]"
          >
            Get Started
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <Link
            href="/book-demo"
            className="rounded-lg bg-[#c52031] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#a51b29]"
          >
            Get Started
          </Link>
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-controls="mobile-website-menu"
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 text-white transition hover:bg-white/10"
          >
            {open ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-website-menu"
          className="menu-drawer-drop border-t border-white/10 bg-[#0d2234] px-5 pb-6 pt-4 shadow-2xl lg:hidden"
        >
          <nav aria-label="Mobile website" className="flex flex-col divide-y divide-white/10">
            {[
              { href: '/', label: t('navHome') },
              { href: '/features', label: t('navFeatures') },
              { href: '/outlets', label: t('navOutlets') },
              { href: '/marketplace', label: t('navMarketplace') },
              { href: '/hardware', label: t('footerHardware') },
              { href: '/pricing', label: t('navPricing') },
              { href: '/about', label: 'About Us' },
              { href: '/careers', label: t('footerCareers') },
              { href: '/help', label: t('footerHelp') },
              { href: '/contact', label: t('navContact') },
            ].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`py-3 text-sm font-medium transition ${
                  isActive(link.href) ? 'text-[#ff6b7a]' : 'text-white/90 hover:text-white'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex gap-2.5">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="rounded-lg border border-white/25 px-3 py-2.5 text-xs font-semibold text-white"
            >
              {lang === 'en' ? 'हिंदी' : 'EN'}
            </button>
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-lg border border-white/25 px-4 py-2.5 text-center text-sm font-medium text-white"
            >
              {t('navLogin')}
            </Link>
            <Link
              href="/book-demo"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-lg bg-[#c52031] px-4 py-2.5 text-center text-sm font-medium text-white"
            >
              Get Started
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
