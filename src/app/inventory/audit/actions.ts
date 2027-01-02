'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getIndiaTodayDate } from '@/lib/accounting'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type AuditInputEntry = {
  stock_item_id?: unknown
  physical_qty?: unknown
}

export async function applyStockAuditAction(formData: FormData) {
  const session = await getSessionProfile()
  if (!session || !isAdminOrManagerRole(session.profile.role)) redirect('/dashboard')

  const outletCtx = await resolveActiveOutlet(session)
  const rawJson = String(formData.get('entries_json') ?? '[]')
  const note = String(formData.get('audit_note') ?? '').trim().slice(0, 120)
  const today = getIndiaTodayDate()

  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson)
  } catch {
    redirect('/inventory/audit?error=invalid')
  }

  if (!Array.isArray(parsed)) redirect('/inventory/audit?error=invalid')
  if (parsed.length === 0) redirect('/inventory/audit?notice=matched')

  const entries: { stock_item_id: string; physical_qty: number }[] = []
  for (const item of parsed as AuditInputEntry[]) {
    const id = String(item?.stock_item_id ?? '').trim()
    const qty = Number(item?.physical_qty)
    if (!UUID_RE.test(id) || !Number.isFinite(qty) || qty < 0) {
      redirect('/inventory/audit?error=invalid')
    }
    entries.push({ stock_item_id: id, physical_qty: Math.round(qty * 1000) / 1000 })
  }

  let stockQ = session.supabase
    .from('stock_items')
    .select('id, quantity')
    .in(
      'id',
      entries.map((e) => e.stock_item_id),
    )
  if (outletCtx.activeOutletId) {
    stockQ = stockQ.eq('outlet_id', outletCtx.activeOutletId)
  }

  const { data: currentRows, error: fetchErr } = await stockQ
  if (fetchErr) redirect('/inventory/audit?error=save')

  const currentMap = new Map(
    ((currentRows ?? []) as { id: string; quantity: number | string }[]).map((r) => [
      r.id,
      Number(r.quantity),
    ]),
  )

  const reason = `Physical audit (${today})${note ? `: ${note}` : ''}`.slice(0, 200)
  let updated = 0
  let failed = 0

  for (const entry of entries) {
    const systemQty = currentMap.get(entry.stock_item_id)
    if (systemQty === undefined) {
      failed += 1
      continue
    }
    if (Math.abs(entry.physical_qty - systemQty) < 0.0005) continue

    const { error } = await session.supabase.rpc('adjust_stock_item', {
      p_stock_item_id: entry.stock_item_id,
      p_new_quantity: entry.physical_qty,
      p_reason: reason,
      p_low_stock_limit: null,
      p_unit_cost: null,
    })
    if (error) {
      failed += 1
    } else {
      updated += 1
    }
  }

  revalidatePath('/inventory')
  revalidatePath('/inventory/audit')
  revalidatePath('/audit')

  if (failed > 0 && updated === 0) redirect('/inventory/audit?error=save')
  if (failed > 0) redirect(`/inventory/audit?error=partial&updated=${updated}&failed=${failed}`)
  if (updated === 0) redirect('/inventory/audit?notice=matched')
  redirect(`/inventory/audit?notice=reconciled&updated=${updated}`)
}
