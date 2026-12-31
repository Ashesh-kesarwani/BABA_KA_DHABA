import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import { logout } from '@/app/dashboard/actions'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { MESSAGES, OUTLET_COOKIE } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { PosNavbar } from '@/components/pos-navbar'

export async function AppShell({ children }: { children: ReactNode }) {
  const [session, lang, cookieStore] = await Promise.all([
    getSessionProfile(),
    getServerLang(),
    cookies(),
  ])
  const isAdmin = session?.profile.role === 'admin'
  const isManagerOrAdmin = isAdminOrManagerRole(session?.profile.role)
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
      <PosNavbar
        isAdmin={isAdmin}
        isManagerOrAdmin={isManagerOrAdmin}
        activeOutletName={activeOutletName}
        labels={{
          posDashboard: m.posDashboard,
          posMenu: m.posMenu,
          posTables: m.posTables,
          posKitchen: m.posKitchen,
          posBilling: m.posBilling,
          posModules: m.posModules,
          posInventory: m.posInventory,
          posReports: m.posReports,
          posStaff: m.posStaff,
          posLogout: m.posLogout,
        }}
        logoutAction={logout}
      />
      <main className="mx-auto max-w-6xl px-5 pb-16 pt-6 sm:px-8 sm:pt-8">{children}</main>
    </div>
  )
}
