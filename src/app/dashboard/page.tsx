import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ProfileMissing } from './profile-missing'
import { Welcome, type DashboardSalesSummary } from './welcome'

export const metadata: Metadata = { title: 'Dashboard' }

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) redirect('/login')

  const [{ data: profile }, summaryRes] = await Promise.all([
    supabase.from('profiles').select('full_name, role').eq('id', userId).single(),
    supabase.rpc('get_dashboard_sales_summary'),
  ])

  if (!profile) return <ProfileMissing />
  const summary = summaryRes.error ? null : ((summaryRes.data ?? null) as DashboardSalesSummary | null)
  return <Welcome name={profile.full_name || 'User'} role={profile.role} summary={summary} />
}
