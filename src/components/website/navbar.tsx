'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Brand } from '@/components/brand'
import { useLang } from '@/components/lang-provider'
import { LanguageToggle } from '@/components/language-toggle'
import { ArrowRightIcon, CloseIcon, LoginIcon, MenuIcon } from './icons'

export function Navbar() {
  const pathname = usePathname()
  const { t } = useLang()
  const [open, setOpen] = useState(false)

  const navLinks = [
    { href: '/', label: t('navHome') },
    { href: '/features', label: t('navFeatures') },
    { href: '/outlets', label: t('navOutlets') },
    { href: '/marketplace', label: t('navMarketplace') },
    { href: '/pricing', label: t('navPricing') },
    { href: '/contact', label: t('navContact') },
  ]

  function isActive(href: string) {
    return href === '/' ? pathname === '/' : pathname.startsWith(href)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-ink/8 bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        <Brand />

        <nav
          aria-label="Website"
          className="hidden items-center gap-1 rounded-full border border-ink/10 bg-white/75 p-1 lg:flex"
        >
          {navLinks.map((link) => {
            const active = isActive(link.href)
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={
                  active
                    ? 'rounded-full bg-ink px-4 py-1.5 text-sm font-semibold text-cream transition'
                    : 'rounded-full px-4 py-1.5 text-sm font-semibold text-ink/70 transition hover:bg-cream hover:text-ink'
                }
              >
                {link.label}
              </Link>
            )
          })}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <LanguageToggle />
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-white/80 px-4 py-2 text-sm font-semibold text-ink transition hover:border-moss hover:text-moss focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
          >
            <LoginIcon className="h-4 w-4" />
            {t('navLogin')}
          </Link>
          <Link
            href="/book-demo"
            className="inline-flex items-center gap-1.5 rounded-full bg-ember px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-ember/20 transition hover:bg-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25"
          >
            {t('navBookDemo')}
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <LanguageToggle />
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-controls="mobile-website-menu"
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-ink/15 bg-white/80 text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
          >
            {open ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-website-menu"
          className="border-t border-ink/8 bg-cream px-5 pb-5 pt-3 shadow-xl shadow-ink/5 lg:hidden"
        >
          <nav aria-label="Mobile website" className="flex flex-col gap-1">
            {navLinks.map((link) => {
              const active = isActive(link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={
                    active
                      ? 'rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-cream'
                      : 'rounded-2xl px-4 py-3 text-sm font-semibold text-ink/80 transition hover:bg-white/75 hover:text-ink'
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
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-ink/15 bg-white px-4 py-2.5 text-sm font-semibold text-ink"
            >
              <LoginIcon className="h-4 w-4" />
              {t('navLogin')}
            </Link>
            <Link
              href="/book-demo"
              onClick={() => setOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ember px-4 py-2.5 text-sm font-semibold text-white"
            >
              {t('navBookDemo')}
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
