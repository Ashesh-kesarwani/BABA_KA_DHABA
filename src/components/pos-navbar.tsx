'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Brand } from '@/components/brand'
import { LanguageToggle } from '@/components/language-toggle'
import { OutletSwitcher } from '@/components/outlet-switcher'
import { useTheme } from '@/components/theme-provider'
import { LiquidMenuBackdrop } from '@/components/ui/liquid-menu-backdrop'
import { CloseIcon, MenuIcon } from '@/components/website/icons'
import type { OutletOption } from '@/lib/outlet'

type NavLabels = {
  posDashboard: string
  posMenu: string
  posTables: string
  posKitchen: string
  posBilling: string
  posModules: string
  posInventory: string
  posReports: string
  posStaff: string
  posLogout: string
}

type PosNavbarProps = {
  isAdmin: boolean
  isManagerOrAdmin: boolean
  outlets: OutletOption[]
  activeOutletId: string | null
  activeOutletName: string
  canSwitchOutlet: boolean
  labels: NavLabels
  logoutAction: () => Promise<void>
}

export function PosNavbar({
  isAdmin,
  isManagerOrAdmin,
  outlets,
  activeOutletId,
  activeOutletName,
  canSwitchOutlet,
  labels,
  logoutAction,
}: PosNavbarProps) {
  const pathname = usePathname()
  const { isDark, toggleTheme } = useTheme()
  const [open, setOpen] = useState(false)

  function isActive(href: string) {
    return href === '/dashboard'
      ? pathname === '/dashboard'
      : pathname === href || pathname.startsWith(`${href}/`)
  }

  const coreLinks = [
    { href: '/dashboard', label: labels.posDashboard },
    { href: '/menu', label: labels.posMenu },
    { href: '/tables', label: labels.posTables },
    { href: '/kitchen', label: labels.posKitchen },
    { href: '/billing', label: labels.posBilling },
    { href: '/tasks', label: 'Tasks' },
    { href: '/hub', label: labels.posModules },
  ]

  const adminLinks = isManagerOrAdmin
    ? [
        { href: '/accounting', label: 'Accounting & GST', desc: 'Expenses, daybook & GSTR-1' },
        { href: '/staff-ops', label: 'Attendance & Payroll', desc: 'Shifts, salaries & expense sync' },
        { href: '/audit', label: 'Audit Logs', desc: 'Overrides, voids & alerts' },
        { href: '/inventory', label: labels.posInventory, desc: 'Stock, recipes & alerts' },
        ...(isAdmin
          ? [
              { href: '/reports', label: labels.posReports, desc: 'GST summary & daily sales' },
              { href: '/staff', label: labels.posStaff, desc: 'Roles, PIN & accounts' },
            ]
          : []),
      ]
    : []

  const allMobileLinks = [...coreLinks, ...adminLinks]
  const adminActive = adminLinks.some((item) => isActive(item.href))

  return (
    <header className="sticky top-0 z-40 border-b border-ink/8 bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3.5">
        <div className="flex min-w-0 shrink items-center gap-2 sm:gap-2.5">
          <Brand />
          <div className="hidden shrink-0 sm:block">
            <OutletSwitcher
              outlets={outlets}
              activeOutletId={activeOutletId}
              activeOutletName={activeOutletName}
              canSwitch={canSwitchOutlet}
            />
          </div>
        </div>

        <nav
          aria-label="Main"
          className="hidden shrink-0 items-center gap-0.5 rounded-full border border-ink/10 bg-white/75 p-1 xl:flex"
        >
          {coreLinks.map((link) => {
            const active = isActive(link.href)
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={
                  active
                    ? 'whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-[13px] font-semibold text-cream transition'
                    : 'draw-underline whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold text-ink/70 transition hover:bg-cream hover:text-ink'
                }
              >
                {link.label}
              </Link>
            )
          })}

          {adminLinks.length > 0 && (
            <div className="group relative">
              <button
                type="button"
                className={
                  adminActive
                    ? 'inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-[13px] font-semibold text-cream transition'
                    : 'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold text-ink/70 transition hover:bg-cream hover:text-ink'
                }
              >
                {isAdmin ? 'Admin' : 'Manage'}
                <span aria-hidden="true" className="text-[10px]">▾</span>
              </button>
              <div className="pointer-events-none absolute right-0 top-full z-50 w-64 pt-2 opacity-0 transition group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                <div className="relative isolate overflow-hidden rounded-2xl border border-ink/10 bg-white p-2 shadow-2xl shadow-ink/12">
                  <LiquidMenuBackdrop variant="dropdown" />
                  <div className="relative z-10">
                    {adminLinks.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="block rounded-xl px-3.5 py-2.5 transition hover:bg-cream/85"
                      >
                        <p className="text-sm font-semibold text-ink">{item.label}</p>
                        <p className="text-[11px] text-ink/55">{item.desc}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 xl:flex">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 bg-white/80 text-ink transition hover:border-ember hover:text-ember"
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
          <form action={logoutAction}>
            <button
              type="submit"
              aria-label={labels.posLogout}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-ink/15 bg-white/80 px-4 py-2 text-sm font-semibold text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
              </svg>
              <span>{labels.posLogout}</span>
            </button>
          </form>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 xl:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 bg-white/80 text-ink transition hover:border-ember hover:text-ember"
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
            aria-controls="mobile-pos-menu"
            aria-label={open ? 'Close POS menu' : 'Open POS menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 bg-white/80 text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
          >
            {open ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-pos-menu"
          className="menu-drawer-drop relative isolate overflow-hidden border-t border-cream/20 bg-cream px-5 pb-6 pt-5 shadow-2xl shadow-black/25 xl:hidden"
        >
          <LiquidMenuBackdrop variant="drawer" />
          <div className="relative z-10">
            {(activeOutletId || outlets.length > 0) && (
              <div className="mb-3">
                <OutletSwitcher
                  outlets={outlets}
                  activeOutletId={activeOutletId}
                  activeOutletName={activeOutletName}
                  canSwitch={canSwitchOutlet}
                  compact
                />
              </div>
            )}
            <nav aria-label="Mobile POS" className="grid grid-cols-2 gap-2">
              {allMobileLinks.map((link) => {
                const active = isActive(link.href)
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={
                      active
                        ? 'rounded-2xl bg-[#f7f2e8] px-4 py-2.5 text-center text-sm font-bold text-[#1d1a16] shadow-md shadow-black/15'
                        : 'rounded-2xl border border-[#f7f2e8]/25 bg-[#1d1a16]/20 px-4 py-2.5 text-center text-sm font-semibold text-[#f7f2e8] backdrop-blur-sm transition hover:bg-[#f7f2e8]/20'
                    }
                  >
                    {link.label}
                  </Link>
                )
              })}
            </nav>
            <form action={logoutAction} className="mt-4">
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#f7f2e8]/55 bg-[#1d1a16]/25 px-4 py-3 text-sm font-bold text-[#f7f2e8] backdrop-blur-sm transition hover:bg-[#f7f2e8] hover:text-[#1d1a16]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
                </svg>
                <span>{labels.posLogout}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </header>
  )
}
