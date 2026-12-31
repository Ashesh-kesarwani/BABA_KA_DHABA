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

  let tablesQuery = supabase.from('tables').select('id, name').order('name')
  let ordersQuery = supabase.from('orders').select('id, table_id').eq('status', 'open').eq('order_type', 'dine_in')
  if (outletCtx.activeOutletId) {
    tablesQuery = tablesQuery.eq('outlet_id', outletCtx.activeOutletId)
    ordersQuery = ordersQuery.eq('outlet_id', outletCtx.activeOutletId)
  }

  let [tablesResult, ordersResult] = await Promise.all([tablesQuery, ordersQuery])
  if (tablesResult.error?.code === '42703') {
    ;[tablesResult, ordersResult] = await Promise.all([
      supabase.from('tables').select('id, name').order('name'),
      supabase.from('orders').select('id, table_id').eq('status', 'open').eq('order_type', 'dine_in'),
    ])
  }
  const query = await searchParams
  const notice = query.notice ? notices[query.notice] ?? null : null
  const error = query.error
    ? errors[query.error] ?? 'Something went wrong. Please try again.'
    : null

  return (
    <TablesScreen
      tables={(tablesResult.data ?? []) as DiningTable[]}
      occupiedTableIds={
        ((ordersResult.data ?? []) as { table_id: string }[]).map((order) => order.table_id)
      }
      isAdmin={isAdmin}
      notice={notice}
      error={error}
      title={MESSAGES[lang].tablesTitle}
      loadError={Boolean(tablesResult.error || ordersResult.error)}
    />
  )
}
