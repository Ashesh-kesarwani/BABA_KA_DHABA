'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { Brand } from '@/components/brand'
import { LanguageToggle } from '@/components/language-toggle'
import { OutletSwitcher } from '@/components/outlet-switcher'
import { useTheme } from '@/components/theme-provider'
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
  roleLabel: string
  userName: string
  outlets: OutletOption[]
  activeOutletId: string | null
  activeOutletName: string
  canSwitchOutlet: boolean
  labels: NavLabels
  logoutAction: () => Promise<void>
  children: ReactNode
}

type NavItem = { href: string; label: string; icon: string }
type NavGroup = { heading: string; items: NavItem[] }

function NavIcon({ name, className = 'h-4 w-4 shrink-0' }: { name: string; className?: string }) {
  switch (name) {
    case 'dashboard':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <rect x="3" y="3" width="7" height="8" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="15" width="7" height="6" rx="1.5" />
        </svg>
      )
    case 'tables':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <rect x="4" y="5" width="16" height="10" rx="2" />
          <path strokeLinecap="round" d="M8 15v4M16 15v4M6 19h12" />
        </svg>
      )
    case 'operations':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h10" />
        </svg>
      )
    case 'kitchen':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c2 3 5 4.5 5 8.5a5 5 0 0 1-10 0C7 9.5 8 8 9 7c0 2 1 3 2 3 0-2.5 0-5 1-7Z" />
        </svg>
      )
    case 'billing':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
          <path strokeLinecap="round" d="M9 8h6M9 12h6M9 16h3" />
        </svg>
      )
    case 'menu':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 21V5.5ZM20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 1 2.5 1V5.5Z" />
        </svg>
      )
    case 'tasks':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m8.5 12 2.5 2.5 4.5-5" />
        </svg>
      )
    case 'calendar':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path strokeLinecap="round" d="M8 3v4M16 3v4M3 10h18" />
        </svg>
      )
    case 'crm':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <circle cx="9" cy="8" r="3" />
          <path strokeLinecap="round" d="M3 19c0-3 2.7-5 6-5s6 2 6 5M16 11a3 3 0 1 0 0-6M21 19c0-2.2-1.5-4-3.8-4.7" />
        </svg>
      )
    case 'inventory':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3ZM12 12l8-4.5M12 12v9M12 12 4 7.5" />
        </svg>
      )
    case 'accounting':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 16V9M12 16V5M17 16v-4" />
        </svg>
      )
    case 'shield':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <rect x="4" y="4" width="6" height="6" rx="1" />
          <rect x="14" y="4" width="6" height="6" rx="1" />
          <rect x="4" y="14" width="6" height="6" rx="1" />
          <rect x="14" y="14" width="6" height="6" rx="1" />
        </svg>
      )
  }
}

export function PosNavbar({
  isAdmin,
  isManagerOrAdmin,
  roleLabel,
  userName,
  outlets,
  activeOutletId,
  activeOutletName,
  canSwitchOutlet,
  labels,
  logoutAction,
  children,
}: PosNavbarProps) {
  const pathname = usePathname()
  const { isDark, toggleTheme } = useTheme()
  const [open, setOpen] = useState(false)

  function isActive(href: string) {
    if (href === '/dashboard') return pathname === '/dashboard'
    if (href === '/accounting') return pathname === '/accounting'
    if (href === '/reports') return pathname === '/reports'
    if (href === '/staff-ops') return pathname === '/staff-ops'
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const groups: NavGroup[] = [
    {
      heading: 'Main',
      items: [
        { href: '/dashboard', label: labels.posDashboard, icon: 'dashboard' },
        { href: '/tables', label: labels.posTables, icon: 'tables' },
        { href: '/operations', label: 'Operations', icon: 'operations' },
        { href: '/kitchen', label: labels.posKitchen, icon: 'kitchen' },
        { href: '/queue', label: 'Token Queue TV', icon: 'operations' },
        { href: '/billing', label: labels.posBilling, icon: 'billing' },
        { href: '/shifts', label: 'Shifts & Z-Report', icon: 'calendar' },
        { href: '/menu', label: labels.posMenu, icon: 'menu' },
        { href: '/tasks', label: 'Tasks', icon: 'tasks' },
      ],
    },
    {
      heading: 'Front Desk',
      items: [
        { href: '/reservations', label: 'Reservations', icon: 'calendar' },
        { href: '/crm', label: 'CRM & Loyalty', icon: 'crm' },
        { href: '/staff-ops', label: isManagerOrAdmin ? 'Attendance' : 'My Attendance', icon: 'calendar' },
        { href: '/staff-ops/payroll', label: isManagerOrAdmin ? 'Payroll' : 'My Payslips', icon: 'accounting' },
        { href: '/hub', label: labels.posModules, icon: 'hub' },
      ],
    },
  ]

  if (isManagerOrAdmin) {
    groups.push({
      heading: 'Management',
      items: [
        { href: '/accounting', label: 'Expenses & Daybook', icon: 'accounting' },
        { href: '/accounting/gst', label: 'GST Reconciliation', icon: 'billing' },
        { href: '/inventory', label: labels.posInventory, icon: 'inventory' },
        { href: '/audit', label: 'Audit Logs', icon: 'shield' },
      ],
    })
  }

  if (isAdmin) {
    groups.push({
      heading: 'Admin',
      items: [
        { href: '/menu-extras', label: 'Variants & Tags', icon: 'menu' },
        { href: '/purchases', label: 'Vendors & PO', icon: 'inventory' },
        { href: '/reports', label: labels.posReports, icon: 'accounting' },
        { href: '/reports/advanced', label: 'Advanced GST', icon: 'billing' },
        { href: '/outlets-manage', label: 'Outlets', icon: 'hub' },
        { href: '/staff', label: labels.posStaff, icon: 'crm' },
      ],
    })
  }

  const initials = userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'U'

  function renderSidebarContent(onNavigate?: () => void) {
    return (
      <div className="flex h-full flex-col bg-[#09151f] text-white">
        <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-white/10 px-4">
          <Brand tone="dark" />
          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              aria-label="Close sidebar"
              className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white lg:hidden"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav aria-label="POS Sidebar" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {groups.map((group) => (
            <div key={group.heading}>
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#9eaab4]/75">
                {group.heading}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.href)
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? 'page' : undefined}
                        className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                          active
                            ? 'bg-[#c52031] text-white shadow-sm'
                            : 'text-white/78 hover:bg-[#122333] hover:text-white'
                        }`}
                      >
                        <NavIcon name={item.icon} />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-3">
          <div className="mb-2 flex items-center gap-2.5 rounded-lg bg-[#122333] px-3 py-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#c52031] text-xs font-bold text-white">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{userName}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#9eaab4]">
                {roleLabel}
              </p>
            </div>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white/90 transition hover:border-[#c52031] hover:bg-[#c52031] hover:text-white"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
              </svg>
              <span>{labels.posLogout}</span>
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-[#f8f9fa] text-ink">
      {/* Desktop Fixed Left Sidebar (#09151F) */}
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-[238px] lg:shrink-0">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[82vw] shadow-2xl">
            {renderSidebarContent(() => setOpen(false))}
          </aside>
        </div>
      )}

      {/* Right Column: Compact Sticky Top Bar + Scrollable Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between gap-2 border-b border-[#e5e7eb] bg-white/95 px-3 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open POS navigation"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#d3dce6] bg-white text-[#09151f] transition hover:border-[#c52031] hover:text-[#c52031] lg:hidden"
            >
              <MenuIcon className="h-5 w-5" />
            </button>

            <div className="truncate lg:hidden">
              <Brand tone="light" />
            </div>

            <div className="hidden sm:block">
              <OutletSwitcher
                outlets={outlets}
                activeOutletId={activeOutletId}
                activeOutletName={activeOutletName}
                canSwitch={canSwitchOutlet}
                tone="light"
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full border border-[#f8c6cd] bg-[#fdf5f6] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#c52031] md:inline">
              {roleLabel}
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#d3dce6] bg-white text-[#09151f] transition hover:border-[#c52031] hover:text-[#c52031]"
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
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6 sm:px-8 sm:pt-7">
          {children}
        </main>
      </div>
    </div>
  )
}
