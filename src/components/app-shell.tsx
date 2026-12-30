import { cookies } from 'next/headers'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { logout } from '@/app/dashboard/actions'
import { getSessionProfile } from '@/lib/auth'
import { MESSAGES, OUTLET_COOKIE } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { Brand } from '@/components/brand'
import { LanguageToggle } from '@/components/language-toggle'

export async function AppShell({ children }: { children: ReactNode }) {
  const [session, lang, cookieStore] = await Promise.all([
    getSessionProfile(),
    getServerLang(),
    cookies(),
  ])
  const isAdmin = session?.profile.role === 'admin'
  const m = MESSAGES[lang]
  const activeOutletId = cookieStore.get(OUTLET_COOKIE)?.value ?? ''
  let activeOutletName: string | null = null
  if (session && activeOutletId) {
    const { data } = await session.supabase
      .from('outlets')
      .select('name')
      .eq('id', activeOutletId)
      .maybeSingle()
    if (data?.name) activeOutletName = String(data.name)
  }

  return (
    <div className="min-h-screen bg-cream text-ink">
      <header className="mx-auto max-w-6xl px-5 pt-5 sm:px-8 sm:pt-7">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Brand />
              {activeOutletName && (
                <Link
                  href="/hub"
                  className="hidden rounded-full bg-moss/10 px-3 py-1 text-[11px] font-bold text-moss sm:inline-block"
                >
                  {activeOutletName}
                </Link>
              )}
            </div>
            <div className="flex items-center gap-2 lg:hidden">
              <LanguageToggle />
              <form action={logout}>
                <button
                  type="submit"
                  aria-label={m.posLogout}
                  className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-white/60 p-2.5 text-sm font-semibold text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
                  </svg>
                </button>
              </form>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <nav
              aria-label="Main"
              className="flex w-full max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-ink/10 bg-white/60 p-1 lg:w-auto lg:flex-wrap lg:overflow-visible"
            >
              <Link href="/dashboard" className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                {m.posDashboard}
              </Link>
              <Link href="/menu" className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                {m.posMenu}
              </Link>
              <Link href="/tables" className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                {m.posTables}
              </Link>
              <Link href="/kitchen" className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                {m.posKitchen}
              </Link>
              <Link href="/billing" className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                {m.posBilling}
              </Link>
              <Link href="/hub" className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                {m.posModules}
              </Link>
              {isAdmin && (
                <>
                  <Link href="/inventory" className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                    {m.posInventory}
                  </Link>
                  <Link href="/reports" className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                    {m.posReports}
                  </Link>
                  <Link href="/staff" className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink sm:text-sm">
                    {m.posStaff}
                  </Link>
                </>
              )}
            </nav>
            <div className="hidden items-center gap-2 lg:flex">
              <LanguageToggle />
              <form action={logout}>
                <button
                  type="submit"
                  aria-label={m.posLogout}
                  className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-white/60 px-4 py-2 text-sm font-semibold text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
                  </svg>
                  <span>{m.posLogout}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-16 pt-6 sm:px-8 sm:pt-8">{children}</main>
    </div>
  )
}
