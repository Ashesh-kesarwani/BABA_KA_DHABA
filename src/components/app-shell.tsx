import type { ReactNode } from 'react'
import { logout } from '@/app/dashboard/actions'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { resolveActiveOutlet } from '@/lib/outlet'
import { PosNavbar } from '@/components/pos-navbar'

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  manager: 'Manager',
  kitchen: 'Kitchen',
  cashier: 'Cashier',
}

export async function AppShell({ children }: { children: ReactNode }) {
  const [session, lang] = await Promise.all([
    getSessionProfile(),
    getServerLang(),
  ])
  const isAdmin = session?.profile.role === 'admin'
  const isManagerOrAdmin = isAdminOrManagerRole(session?.profile.role)
  const roleLabel = ROLE_LABELS[session?.profile.role ?? 'cashier'] ?? 'Cashier'
  const userName = session?.profile.full_name || 'Staff'
  const m = MESSAGES[lang]
  const outletCtx = session
    ? await resolveActiveOutlet(session)
    : { outlets: [], activeOutletId: null, activeOutletName: '', canSwitch: false, missingOutletSchema: false }

  return (
    <PosNavbar
      isAdmin={isAdmin}
      isManagerOrAdmin={isManagerOrAdmin}
      roleLabel={roleLabel}
      userName={userName}
      outlets={outletCtx.outlets}
      activeOutletId={outletCtx.activeOutletId}
      activeOutletName={outletCtx.activeOutletName}
      canSwitchOutlet={outletCtx.canSwitch}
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
    >
      {children}
    </PosNavbar>
  )
}
