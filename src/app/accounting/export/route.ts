import { NextRequest, NextResponse } from 'next/server'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { isIsoDate } from '@/lib/accounting'
import { resolveActiveOutlet } from '@/lib/outlet'

function csvCell(value: unknown) {
  const str = String(value ?? '')
  // Guard against spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  return `"${safe.replace(/"/g, '""')}"`
}

export async function GET(request: NextRequest) {
  const session = await getSessionProfile()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isAdminOrManagerRole(session.profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const type = searchParams.get('type') === 'ledger' ? 'ledger' : 'gst'
  const from = searchParams.get('from') ?? ''
  const to = searchParams.get('to') ?? ''
  if (!isIsoDate(from) || !isIsoDate(to) || from > to) {
    return NextResponse.json({ error: 'Invalid date range' }, { status: 400 })
  }

  const outletCtx = await resolveActiveOutlet(session)
  const { data, error } = await session.supabase.rpc('get_gst_reconciliation', {
    p_from: from,
    p_to: to,
    p_outlet_id: outletCtx.activeOutletId,
  })
  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? 'Report unavailable' },
      { status: 500 },
    )
  }

  const payload = data as {
    tax_slabs?: Record<string, unknown>[]
    gst_bills?: Record<string, unknown>[]
    ledger_rows?: Record<string, unknown>[]
  }

  const safeOutletSlug = (outletCtx.activeOutletName || 'outlet')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

  let csv = ''
  let filename = ''

  if (type === 'gst') {
    const slabHeaders = ['gst_rate', 'line_count', 'taxable', 'cgst', 'sgst', 'igst', 'total_gst', 'gross_amount']
    const billHeaders = [
      'bill_number', 'date', 'order_type', 'table_name', 'payment_mode',
      'gst_rate', 'taxable_amount', 'cgst_amount', 'sgst_amount', 'igst_amount', 'gst_amount', 'total',
    ]
    const lines = [
      `# GSTR-1 Summary (${outletCtx.activeOutletName}) ${from} to ${to}`,
      slabHeaders.join(','),
      ...(payload.tax_slabs ?? []).map((r) => slabHeaders.map((h) => csvCell(r[h])).join(',')),
      '',
      '# Finalized Invoices (Voided Excluded)',
      billHeaders.join(','),
      ...(payload.gst_bills ?? []).map((r) => billHeaders.map((h) => csvCell(r[h])).join(',')),
    ]
    csv = `\uFEFF${lines.join('\n')}`
    filename = `gstr1-${safeOutletSlug}-${from}-to-${to}.csv`
  } else {
    const headers = ['date', 'type', 'ref', 'category', 'party', 'payment_mode', 'taxable', 'gst', 'amount']
    const lines = [
      headers.join(','),
      ...(payload.ledger_rows ?? []).map((r) => headers.map((h) => csvCell(r[h])).join(',')),
    ]
    csv = `\uFEFF${lines.join('\n')}`
    filename = `sales-expense-ledger-${safeOutletSlug}-${from}-to-${to}.csv`
  }

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
