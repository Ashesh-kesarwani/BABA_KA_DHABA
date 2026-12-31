import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { ProfileMissing } from './profile-missing'
import { Welcome, type DashboardSalesSummary } from './welcome'

export const metadata: Metadata = { title: 'Dashboard' }

export default async function DashboardPage() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { supabase, profile } = session
  if (!profile) return <ProfileMissing />

  const outletCtx = await resolveActiveOutlet(session)
  let summaryRes = await supabase.rpc('get_dashboard_sales_summary', {
    p_outlet_id: outletCtx.activeOutletId,
  })
  if (summaryRes.error?.code === 'PGRST202') {
    summaryRes = await supabase.rpc('get_dashboard_sales_summary')
  }

  const summary = summaryRes.error ? null : ((summaryRes.data ?? null) as DashboardSalesSummary | null)
  return (
    <Welcome
      name={profile.full_name || 'User'}
      role={profile.role}
      outletName={outletCtx.activeOutletName}
      summary={summary}
    />
  )
}
