import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { TablesScreen } from './tables-screen'
import type { DiningTable } from './types'

export const metadata: Metadata = { title: 'Tables' }

const notices: Record<string, string> = {
  table_added: 'Table add ho gaya.',
  table_updated: 'Table update ho gaya.',
  table_deleted: 'Table delete ho gaya.',
}

const errors: Record<string, string> = {
  forbidden: 'Sirf Admin tables change kar sakta hai.',
  table_name: 'Table ka naam 1 se 60 characters ke beech rakhein.',
  table_exists: 'Is naam ka table pehle se maujood hai.',
  table_missing: 'Table nahi mila. Page refresh karein.',
  table_in_use: 'Table par order hai ya purane orders jud gaye hain. Pehle order hata dein.',
  failed: 'Kuch galat ho gaya. Dobara try karein.',
}

export default async function TablesPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { supabase, profile } = session
  const isAdmin = profile.role === 'admin'
  const [tablesResult, ordersResult] = await Promise.all([
    supabase.from('tables').select('id, name').order('name'),
    supabase.from('orders').select('id, table_id').eq('status', 'open'),
  ])
  const query = await searchParams
  const notice = query.notice ? notices[query.notice] ?? null : null
  const error = query.error
    ? errors[query.error] ?? 'Kuch galat ho gaya. Dobara try karein.'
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
      loadError={Boolean(tablesResult.error || ordersResult.error)}
    />
  )
}
