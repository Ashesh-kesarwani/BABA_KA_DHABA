import { NextRequest, NextResponse } from 'next/server'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'

function csvCell(value: unknown) {
  const str = String(value ?? '')
  // Guard against spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  return `"${safe.replace(/"/g, '""')}"`
}

function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

export async function GET(request: NextRequest) {
  const session = await getSessionProfile()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { searchParams } = new URL(request.url)
  const from = searchParams.get('from') ?? ''
  const to = searchParams.get('to') ?? ''
  if (!isDate(from) || !isDate(to) || from > to) {
    return NextResponse.json({ error: 'Invalid date range' }, { status: 400 })
  }

  const outletCtx = await resolveActiveOutlet(session)
  let reportRes = await session.supabase.rpc('get_advanced_reports', {
    p_from: from,
    p_to: to,
    p_outlet_id: outletCtx.activeOutletId,
  })
  if (reportRes.error?.code === 'PGRST202') {
    reportRes = await session.supabase.rpc('get_advanced_reports', {
      p_from: from,
      p_to: to,
    })
  }
  const { data, error } = reportRes
  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? 'Report unavailable' },
      { status: 500 },
    )
  }

  const bills = (data as { bills?: Record<string, unknown>[] }).bills ?? []
  const headers = [
    'bill_number',
    'order_type',
    'created_at',
    'table_name',
    'payment_mode',
    'subtotal',
    'discount_amount',
    'taxable_amount',
    'cgst_amount',
    'sgst_amount',
    'gst_amount',
    'total',
  ]

  const lines = [
    headers.join(','),
    ...bills.map((row) => headers.map((h) => csvCell(row[h])).join(',')),
  ]

  return new NextResponse(`\uFEFF${lines.join('\n')}`, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="baba-ka-dhaba-sales-${from}-to-${to}.csv"`,
    },
  })
}
