import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getIndiaTodayDate, shiftIsoDate } from '@/lib/accounting'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { ProfileMissing } from './profile-missing'
import {
  Welcome,
  type DashboardMetrics,
  type DashboardSalesSummary,
  type DailyBar,
  type LowRatingAlert,
  type RecentBillItem,
} from './welcome'

export const metadata: Metadata = { title: 'Dashboard' }

export default async function DashboardPage() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { supabase, profile } = session
  if (!profile) return <ProfileMissing />

  const isAdmin = profile.role === 'admin'
  const isPriv = isAdminOrManagerRole(profile.role)
  const outletCtx = await resolveActiveOutlet(session)
  const oid = outletCtx.activeOutletId
  const today = getIndiaTodayDate()
  const weekAgo = shiftIsoDate(today, -6)
  const sevenDaysAgoIso = new Date(`${weekAgo}T00:00:00+05:30`).toISOString()

  let kotCountQ = supabase
    .from('kots')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending')
  let tasksQ = supabase.from('tasks').select('status').eq('due_date', today)
  let billsQ = supabase
    .from('bills')
    .select('id, bill_number, table_name, order_type, total, payment_mode, status, created_at')
    .order('created_at', { ascending: false })
    .limit(5)
  let stocksQ = supabase.from('stock_items').select('quantity, low_stock_limit')

  if (oid) {
    kotCountQ = kotCountQ.eq('outlet_id', oid)
    tasksQ = tasksQ.eq('outlet_id', oid)
    billsQ = billsQ.eq('outlet_id', oid)
    stocksQ = stocksQ.eq('outlet_id', oid)
  }

  const [summaryRes, kotCountRes, tasksRes, billsRes, stocksRes, weekReportRes, lowRatingRes] =
    await Promise.all([
      supabase.rpc('get_dashboard_sales_summary', { p_outlet_id: oid }),
      kotCountQ,
      tasksQ,
      billsQ,
      isPriv ? stocksQ : Promise.resolve({ data: null, error: null }),
      isAdmin
        ? supabase.rpc('get_sales_report', { p_from: weekAgo, p_to: today, p_outlet_id: oid })
        : Promise.resolve({ data: null, error: null }),
      isPriv
        ? supabase
            .from('customer_feedback')
            .select('id, customer_name, phone, rating, comment, created_at')
            .lte('rating', 2)
            .gte('created_at', sevenDaysAgoIso)
            .order('created_at', { ascending: false })
            .limit(5)
        : Promise.resolve({ data: null, error: null }),
    ])

  const summary = summaryRes.error ? null : ((summaryRes.data ?? null) as DashboardSalesSummary | null)
  const taskRows = (tasksRes.error ? [] : (tasksRes.data ?? [])) as { status: string }[]
  const lowStockCount = stocksRes.error
    ? 0
    : ((stocksRes.data ?? []) as { quantity: number; low_stock_limit: number }[]).filter(
        (s) => Number(s.quantity) <= Number(s.low_stock_limit),
      ).length

  const metrics: DashboardMetrics = {
    pendingKots: kotCountRes.error ? 0 : (kotCountRes.count ?? 0),
    tasksTotal: taskRows.length,
    tasksDone: taskRows.filter((t) => t.status === 'completed').length,
    lowStockCount: isPriv ? lowStockCount : null,
  }

  const recentBills = (billsRes.error ? [] : (billsRes.data ?? [])) as RecentBillItem[]
  const lowRatings = (lowRatingRes.error ? [] : (lowRatingRes.data ?? [])) as LowRatingAlert[]

  let weeklyBars: DailyBar[] = []
  if (isAdmin && !weekReportRes.error && weekReportRes.data) {
    const rawDaily = ((weekReportRes.data as { daily_sales?: { date: string; total: number; bill_count: number }[] })
      .daily_sales ?? [])
    const map = new Map(rawDaily.map((d) => [d.date, d]))
    weeklyBars = Array.from({ length: 7 }, (_, idx) => {
      const date = shiftIsoDate(weekAgo, idx)
      const hit = map.get(date)
      return {
        date,
        label: date.slice(5),
        total: Number(hit?.total ?? 0),
        bills: Number(hit?.bill_count ?? 0),
      }
    })
  }

  return (
    <Welcome
      name={profile.full_name || 'User'}
      role={profile.role}
      outletName={outletCtx.activeOutletName}
      summary={summary}
      metrics={metrics}
      recentBills={recentBills}
      weeklyBars={weeklyBars}
      lowRatings={lowRatings}
    />
  )
}
