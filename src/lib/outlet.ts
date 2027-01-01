import { cache } from 'react'
import { cookies } from 'next/headers'
import type { Profile } from '@/lib/auth'
import { isAdminRole } from '@/lib/auth'
import { OUTLET_COOKIE } from '@/lib/i18n'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { createClient } from '@/lib/supabase/server'

export type OutletOption = {
  id: string
  name: string
  city: string
  active: boolean
}

export type ActiveOutletContext = {
  outlets: OutletOption[]
  activeOutletId: string | null
  activeOutletName: string
  canSwitch: boolean
  missingOutletSchema: boolean
}

type SessionLike = {
  supabase: Awaited<ReturnType<typeof createClient>>
  profile: Profile
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Per-request dedupe: AppShell and page.tsx share a single outlets query.
const loadActiveOutlets = cache(async () => {
  const supabase = await createClient()
  return supabase
    .from('outlets')
    .select('id, name, city, active')
    .eq('active', true)
    .order('created_at', { ascending: true })
})

export async function resolveActiveOutlet(session: SessionLike): Promise<ActiveOutletContext> {
  const { profile } = session
  const [cookieStore, { data, error }] = await Promise.all([cookies(), loadActiveOutlets()])
  const requestedOutlet = cookieStore.get(OUTLET_COOKIE)?.value?.trim() ?? ''

  if (isMissingSchemaError(error)) {
    return {
      outlets: [],
      activeOutletId: null,
      activeOutletName: 'Main Outlet',
      canSwitch: false,
      missingOutletSchema: true,
    }
  }

  const accessible = ((data ?? []) as OutletOption[]).filter((o) => o && o.id)
  const isAdmin = isAdminRole(profile.role)
  const isLockedRole = profile.role === 'cashier' || profile.role === 'kitchen'

  // Cashiers and kitchen staff are strictly locked to their assigned outlet_id
  if (isLockedRole) {
    const locked =
      (profile.outlet_id ? accessible.find((o) => o.id === profile.outlet_id) : undefined) ??
      accessible[0]
    return {
      outlets: locked ? [locked] : [],
      activeOutletId: locked?.id ?? profile.outlet_id ?? null,
      activeOutletName: locked?.name ?? 'Assigned Outlet',
      canSwitch: false,
      missingOutletSchema: false,
    }
  }

  // Admins and multi-outlet managers can switch among accessible outlets
  const cookieMatch =
    UUID_RE.test(requestedOutlet)
      ? accessible.find((o) => o.id === requestedOutlet)
      : undefined
  const profileMatch =
    profile.outlet_id ? accessible.find((o) => o.id === profile.outlet_id) : undefined
  const chosen = cookieMatch ?? profileMatch ?? accessible[0] ?? null

  return {
    outlets: accessible,
    activeOutletId: chosen?.id ?? null,
    activeOutletName: chosen?.name ?? 'Main Outlet',
    canSwitch: accessible.length > 1 || (isAdmin && accessible.length > 0),
    missingOutletSchema: false,
  }
}

export async function getOutletMenuAvailabilityMap(
  supabase: Awaited<ReturnType<typeof createClient>>,
  outletId: string | null,
): Promise<Map<string, boolean>> {
  const map = new Map<string, boolean>()
  if (!outletId) return map

  const { data, error } = await supabase
    .from('outlet_menu_items')
    .select('menu_item_id, available')
    .eq('outlet_id', outletId)

  if (error || !data) return map
  for (const row of data as { menu_item_id: string; available: boolean }[]) {
    map.set(row.menu_item_id, Boolean(row.available))
  }
  return map
}
