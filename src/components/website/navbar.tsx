'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Brand } from '@/components/brand'
import { useLang } from '@/components/lang-provider'
import { CloseIcon, MenuIcon } from './icons'

type NavGroup = {
  labelKey: 'navProducts' | 'navSolutions' | 'navResources'
  items: { href: string; label: string; desc: string }[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'navProducts',
    items: [
      { href: '/features', label: 'All Features', desc: 'POS, KOT, billing, inventory & staff' },
      { href: '/marketplace', label: 'Suite & Marketplace', desc: 'Live modules & partner integrations' },
      { href: '/hardware', label: 'Hardware', desc: 'Printers, KDS tablets & QR stands' },
    ],
  },
  {
    labelKey: 'navSolutions',
    items: [
      { href: '/outlets#fine-dine', label: 'Fine Dine', desc: 'Table flow, KOT & GST bills' },
      { href: '/outlets#qsr', label: 'QSR & Fast Food', desc: 'Fast counter billing & UPI' },
      { href: '/outlets#cafe', label: 'Cafes & Bakeries', desc: 'Simple browser POS & stock' },
      { href: '/outlets#cloud-kitchen', label: 'Cloud Kitchens', desc: 'Live KDS & low-stock alerts' },
      { href: '/outlets', label: 'All 10 Formats →', desc: 'See every restaurant format' },
    ],
  },
  {
    labelKey: 'navResources',
    items: [
      { href: '/blog', label: 'Blog & Guides', desc: 'Playbooks & POS glossary' },
      { href: '/help', label: 'Help & FAQs', desc: 'Setup & billing answers' },
      { href: '/partners', label: 'Partners', desc: 'Reseller & channel program' },
      { href: '/careers', label: 'Careers', desc: 'Join our team' },
      { href: '/about', label: 'About', desc: 'Our mission & story' },
    ],
  },
]

export function Navbar() {
  const pathname = usePathname()
  const { lang, setLang, t } = useLang()
  const [open, setOpen] = useState(false)
  const [openGroup, setOpenGroup] = useState<string | null>(null)

  function isActive(href: string) {
    return href === '/' ? pathname === '/' : pathname.startsWith(href)
  }

  return (
    <header className="sticky top-0 z-50 bg-[#09151f] text-white shadow-[0_2px_16px_rgba(0,0,0,0.2)]">
      <div className="mx-auto flex h-[64px] max-w-7xl items-center justify-between gap-4 px-4 sm:h-[76px] sm:px-8">
        <div className="shrink-0">
          <Brand tone="dark" />
        </div>

        <nav aria-label="Website" className="hidden items-center space-x-6 lg:flex">
          {NAV_GROUPS.map((group) => {
            const expanded = openGroup === group.labelKey
            return (
              <div
                key={group.labelKey}
                className="relative"
                onMouseEnter={() => setOpenGroup(group.labelKey)}
                onMouseLeave={() => setOpenGroup(null)}
              >
                <button
                  type="button"
                  onClick={() => setOpenGroup(expanded ? null : group.labelKey)}
                  aria-expanded={expanded}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent py-2 text-[15px] font-medium text-white/90 transition hover:border-b-[#c52031] hover:text-white"
                >
                  <span>{t(group.labelKey)}</span>
                  <span className="font-mono text-sm font-bold text-[#ef4444]">
                    {expanded ? '−' : '+'}
                  </span>
                </button>
                <div
                  className={`absolute left-0 top-full z-50 w-64 pt-2 transition-all duration-200 ${
                    expanded
                      ? 'pointer-events-auto translate-y-0 opacity-100'
                      : 'pointer-events-none -translate-y-1 opacity-0'
                  }`}
                >
                  <div className="rounded-md bg-white py-2 text-[#212121] shadow-xl ring-1 ring-black/5">
                    {group.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpenGroup(null)}
                        className="block px-4 py-2.5 transition hover:bg-gray-100"
                      >
                        <p className="text-[15px] font-medium text-[#212121]">{item.label}</p>
                        <p className="text-xs text-[#64748b]">{item.desc}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )
          })}

          <Link
            href="/pricing"
            className={`whitespace-nowrap border-b-2 py-2 text-[15px] font-medium transition ${
              isActive('/pricing')
                ? 'border-b-[#c52031] text-white'
                : 'border-transparent text-white/90 hover:border-b-[#c52031] hover:text-white'
            }`}
          >
            {t('navPricing')}
          </Link>
          <Link
            href="/about"
            className={`whitespace-nowrap border-b-2 py-2 text-[15px] font-medium transition ${
              isActive('/about')
                ? 'border-b-[#c52031] text-white'
                : 'border-transparent text-white/90 hover:border-b-[#c52031] hover:text-white'
            }`}
          >
            About Us
          </Link>
          <Link
            href="/contact"
            className={`whitespace-nowrap border-b-2 py-2 text-[15px] font-medium transition ${
              isActive('/contact')
                ? 'border-b-[#c52031] text-white'
                : 'border-transparent text-white/90 hover:border-b-[#c52031] hover:text-white'
            }`}
          >
            {t('navContact')}
          </Link>
        </nav>

        <div className="hidden shrink-0 items-center gap-3 lg:flex">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            className="rounded-md border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white/85 transition hover:border-white/50 hover:text-white"
          >
            {lang === 'en' ? 'हिंदी' : 'EN'}
          </button>
          <Link
            href="/login"
            className="rounded-lg border border-white/25 px-4 py-2.5 text-sm font-medium text-white transition hover:border-white hover:bg-white/10"
          >
            {t('navLogin')}
          </Link>
          <Link
            href="/book-demo"
            className="rounded-lg bg-[#c52031] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#a51b29] active:scale-[0.98]"
          >
            Get Started
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <Link
            href="/book-demo"
            className="rounded-lg bg-[#c52031] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#a51b29]"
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
              { href: '/help', label: t('footerHelp') },
              { href: '/contact', label: t('navContact') },
            ].map((link) => {
              const active = isActive(link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={`py-3 text-sm font-medium transition ${
                    active ? 'text-[#ff6b7a]' : 'text-white/90 hover:text-white'
                  }`}
                >
                  {link.label}
                </Link>
              )
            })}
          </nav>
          <div className="mt-4 flex gap-2.5">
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
