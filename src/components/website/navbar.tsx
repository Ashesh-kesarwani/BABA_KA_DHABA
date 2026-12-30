'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Brand } from '@/components/brand'
import { useLang } from '@/components/lang-provider'
import { LanguageToggle } from '@/components/language-toggle'
import { useTheme } from '@/components/theme-provider'
import { LiquidMenuBackdrop } from '@/components/ui/liquid-menu-backdrop'
import { SearchExpand, type SearchItem } from '@/components/ui/motion-kit'
import { ArrowRightIcon, CloseIcon, LoginIcon, MenuIcon } from './icons'

const SEARCH_ITEMS: SearchItem[] = [
  { label: 'Features', href: '/features', hint: 'POS & KOT' },
  { label: 'Outlets', href: '/outlets', hint: '10 formats' },
  { label: 'Marketplace', href: '/marketplace', hint: 'Integrations' },
  { label: 'Hardware', href: '/hardware', hint: 'Printers' },
  { label: 'Pricing', href: '/pricing', hint: 'Plans' },
  { label: 'Motion UI Kit', href: '/interactions', hint: '10 animations' },
  { label: 'Blog & Guides', href: '/blog', hint: 'Resources' },
  { label: 'Help & FAQs', href: '/help', hint: 'Support' },
  { label: 'Book Demo', href: '/book-demo', hint: 'Walkthrough' },
  { label: 'Staff Login', href: '/login', hint: 'POS' },
]

type NavGroup = {
  labelKey: 'navProducts' | 'navSolutions' | 'navResources'
  items: { href: string; label: string; desc: string }[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'navProducts',
    items: [
      { href: '/features', label: 'All Features', desc: 'POS, KOT, billing, inventory & staff' },
      { href: '/marketplace', label: 'Suite & Marketplace', desc: 'Live modules & partner API status' },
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
      { href: '/interactions', label: 'UI Motion Kit', desc: '10 animated interactions' },
      { href: '/help', label: 'Help & FAQs', desc: 'Setup & billing answers' },
      { href: '/partners', label: 'Partners', desc: 'Reseller & channel program' },
      { href: '/careers', label: 'Careers', desc: 'Join the BABA KA DHABA team' },
      { href: '/about', label: 'About', desc: 'Our mission & story' },
    ],
  },
]

export function Navbar() {
  const pathname = usePathname()
  const { t } = useLang()
  const { isDark, toggleTheme } = useTheme()
  const [open, setOpen] = useState(false)

  function isActive(href: string) {
    return href === '/' ? pathname === '/' : pathname.startsWith(href)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-ink/8 bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-3 py-2.5 sm:gap-3 sm:px-8 sm:py-3.5">
        <Brand />

        <nav
          aria-label="Website"
          className="hidden items-center gap-1 rounded-full border border-ink/10 bg-white/75 p-1 lg:flex"
        >
          <Link
            href="/"
            aria-current={isActive('/') ? 'page' : undefined}
            className={
              isActive('/')
                ? 'whitespace-nowrap rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-cream transition'
                : 'draw-underline whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold text-ink/70 transition hover:bg-cream hover:text-ink'
            }
          >
            {t('navHome')}
          </Link>

          {NAV_GROUPS.map((group) => (
            <div key={group.labelKey} className="group relative">
              <button
                type="button"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold text-ink/70 transition hover:bg-cream hover:text-ink"
              >
                {t(group.labelKey)}
                <span aria-hidden="true" className="text-[10px]">▾</span>
              </button>
              <div className="pointer-events-none absolute left-0 top-full z-50 w-64 pt-2 opacity-0 transition group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                <div className="relative isolate overflow-hidden rounded-2xl border border-ink/10 bg-white p-2 shadow-2xl shadow-ink/10">
                  <LiquidMenuBackdrop variant="dropdown" />
                  <div className="relative z-10">
                    {group.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="block rounded-xl px-3.5 py-2.5 transition hover:bg-cream/80"
                      >
                        <p className="text-sm font-semibold text-ink">{item.label}</p>
                        <p className="text-[11px] text-ink/55">{item.desc}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}

          <Link
            href="/pricing"
            aria-current={isActive('/pricing') ? 'page' : undefined}
            className={
              isActive('/pricing')
                ? 'whitespace-nowrap rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-cream transition'
                : 'draw-underline whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold text-ink/70 transition hover:bg-cream hover:text-ink'
            }
          >
            {t('navPricing')}
          </Link>
          <Link
            href="/contact"
            aria-current={isActive('/contact') ? 'page' : undefined}
            className={
              isActive('/contact')
                ? 'whitespace-nowrap rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-cream transition'
                : 'draw-underline whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold text-ink/70 transition hover:bg-cream hover:text-ink'
            }
          >
            {t('navContact')}
          </Link>
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <SearchExpand items={SEARCH_ITEMS} placeholder="Search pages..." />
          <LanguageToggle />
          <Link
            href="/login"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-ink/15 bg-white/80 px-4 py-2 text-sm font-semibold text-ink transition hover:border-moss hover:text-moss focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
          >
            <LoginIcon className="h-4 w-4" />
            {t('navLogin')}
          </Link>
          <Link
            href="/book-demo"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-ember px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-ember/20 transition hover:bg-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25"
          >
            {t('navBookDemo')}
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>

        <div className="flex items-center gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 bg-white/80 text-ink transition hover:border-ember hover:text-ember md:hidden"
          >
            {isDark ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path strokeLinecap="round" d="M12 2v2M12 20v2m-7.07-14.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2m-15.66 6.34-1.41 1.41m12.73-12.73-1.41 1.41" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
              </svg>
            )}
          </button>
          <LanguageToggle />
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-controls="mobile-website-menu"
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 bg-white/80 text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
          >
            {open ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-website-menu"
          className="menu-drawer-drop relative isolate overflow-hidden border-t border-cream/20 bg-cream px-5 pb-6 pt-5 shadow-2xl shadow-black/25 lg:hidden"
        >
          <LiquidMenuBackdrop variant="drawer" />
          <div className="relative z-10">
            <nav aria-label="Mobile website" className="flex flex-col gap-1">
              {[
                { href: '/', label: t('navHome') },
                { href: '/features', label: t('navFeatures') },
                { href: '/outlets', label: t('navOutlets') },
                { href: '/marketplace', label: t('navMarketplace') },
                { href: '/hardware', label: t('footerHardware') },
                { href: '/pricing', label: t('navPricing') },
                { href: '/blog', label: t('footerBlog') },
                { href: '/help', label: t('footerHelp') },
                { href: '/contact', label: t('navContact') },
              ].map((link) => {
                const active = isActive(link.href)
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={
                      active
                        ? 'rounded-2xl bg-[#f7f2e8] px-4 py-2.5 text-sm font-bold text-[#1d1a16] shadow-md shadow-black/15'
                        : 'rounded-2xl px-4 py-2.5 text-sm font-semibold text-[#f7f2e8]/95 transition hover:bg-[#f7f2e8]/18'
                    }
                  >
                    {link.label}
                  </Link>
                )
              })}
            </nav>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#f7f2e8]/65 bg-[#1d1a16]/25 px-4 py-2.5 text-sm font-semibold text-[#f7f2e8] backdrop-blur-sm"
              >
                <LoginIcon className="h-4 w-4" />
                {t('navLogin')}
              </Link>
              <Link
                href="/book-demo"
                onClick={() => setOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#f7f2e8] px-4 py-2.5 text-sm font-bold text-[#1d1a16] shadow-md shadow-black/15"
              >
                {t('navBookDemo')}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
