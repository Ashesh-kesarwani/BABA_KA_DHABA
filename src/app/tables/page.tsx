import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { TablesScreen } from './tables-screen'
import type { DiningTable } from './types'

export const metadata: Metadata = { title: 'Tables' }

const notices: Record<string, string> = {
  table_added: 'Table added.',
  table_updated: 'Table updated.',
  table_deleted: 'Table deleted.',
}

const errors: Record<string, string> = {
  forbidden: 'Only Admins can modify tables.',
  table_name: 'Table name must be between 1 and 60 characters.',
  table_exists: 'A table with this name already exists.',
  table_missing: 'Table not found. Please refresh the page.',
  table_in_use: 'This table has an active or past order. Clear the order first.',
  failed: 'Something went wrong. Please try again.',
}

export default async function TablesPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')

  const { supabase, profile } = session
  const isAdmin = profile.role === 'admin'
  const outletCtx = await resolveActiveOutlet(session)

  let tablesQuery = supabase.from('tables').select('id, name, section, seats').order('name')
  let ordersQuery = supabase
    .from('orders')
    .select('id, table_id, created_at')
    .eq('status', 'open')
    .eq('order_type', 'dine_in')
  let pendingKotsQuery = supabase
    .from('kots')
    .select('table_id')
    .eq('status', 'pending')
    .not('table_id', 'is', null)

  if (outletCtx.activeOutletId) {
    tablesQuery = tablesQuery.eq('outlet_id', outletCtx.activeOutletId)
    ordersQuery = ordersQuery.eq('outlet_id', outletCtx.activeOutletId)
    pendingKotsQuery = pendingKotsQuery.eq('outlet_id', outletCtx.activeOutletId)
  }

  let [tablesResult, ordersResult, kotsResult] = await Promise.all([
    tablesQuery,
    ordersQuery,
    pendingKotsQuery,
  ])
  if (tablesResult.error?.code === '42703') {
    const fbTables = await supabase.from('tables').select('id, name').order('name')
    tablesResult = (outletCtx.activeOutletId
      ? await supabase.from('tables').select('id, name').eq('outlet_id', outletCtx.activeOutletId).order('name')
      : fbTables) as typeof tablesResult
  }

  const query = await searchParams
  const notice = query.notice ? notices[query.notice] ?? null : null
  const error = query.error
    ? errors[query.error] ?? 'Something went wrong. Please try again.'
    : null

  const openOrders = (ordersResult.data ?? []) as { id: string; table_id: string; created_at: string }[]
  const openedAtByTable: Record<string, string> = {}
  for (const o of openOrders) {
    if (o.table_id && o.created_at) openedAtByTable[o.table_id] = o.created_at
  }
  const pendingKotTableIds = (kotsResult.error ? [] : (kotsResult.data ?? []))
    .map((k) => (k as { table_id: string | null }).table_id)
    .filter(Boolean) as string[]

  return (
    <TablesScreen
      tables={(tablesResult.data ?? []) as DiningTable[]}
      occupiedTableIds={openOrders.map((o) => o.table_id)}
      openedAtByTable={openedAtByTable}
      pendingKotTableIds={pendingKotTableIds}
      isAdmin={isAdmin}
      notice={notice}
      error={error}
      title={MESSAGES[lang].tablesTitle}
      loadError={Boolean(tablesResult.error || ordersResult.error)}
    />
  )
}
