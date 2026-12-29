import Link from 'next/link'
import type { ReactNode } from 'react'
import { logout } from '@/app/dashboard/actions'
import { getSessionProfile } from '@/lib/auth'
import { Brand } from '@/components/brand'

export async function AppShell({ children }: { children: ReactNode }) {
  const session = await getSessionProfile()
  const isAdmin = session?.profile.role === 'admin'

  return (
    <div className="min-h-screen bg-cream text-ink">
      <header className="mx-auto max-w-6xl px-5 pt-5 sm:px-8 sm:pt-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Brand />
          <div className="flex items-center gap-2">
            <nav aria-label="Main" className="flex flex-wrap items-center gap-1 rounded-full border border-ink/10 bg-white/60 p-1">
              <Link href="/dashboard" className="rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                Dashboard
              </Link>
              <Link href="/menu" className="rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                Menu
              </Link>
              <Link href="/tables" className="rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                Tables
              </Link>
              <Link href="/kitchen" className="rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                Kitchen
              </Link>
              <Link href="/billing" className="rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                Billing
              </Link>
              <Link href="/hub" className="rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                Modules
              </Link>
              {isAdmin && (
                <>
                  <Link href="/inventory" className="rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                    Inventory
                  </Link>
                  <Link href="/reports" className="rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                    Reports
                  </Link>
                  <Link href="/staff" className="rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                    Staff
                  </Link>
                </>
              )}
            </nav>
            <form action={logout}>
              <button
                type="submit"
                aria-label="Logout"
                className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-white/60 p-2.5 text-sm font-semibold text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20 sm:px-4 sm:py-2"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
                </svg>
                <span className="hidden sm:inline">Logout</span>
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-16 pt-6 sm:px-8 sm:pt-8">{children}</main>
    </div>
  )
}
