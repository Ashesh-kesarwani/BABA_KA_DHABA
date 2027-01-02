import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getIndiaTodayDate, shiftIsoDate } from '@/lib/accounting'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { cardClass } from '@/app/menu/styles'
import { StockAuditForm, type AuditStockRow } from './audit-form'
import { VarianceReport, type VarianceLogEntry } from './variance-report'

export const metadata: Metadata = { title: 'Stock Audit & Variance' }

type RawStockRow = {
  id: string
  name: string
  unit: string
  quantity: number | string
  low_stock_limit: number | string
  unit_cost?: number | string | null
}

type RawLogRow = {
  id: string
  stock_item_id: string | null
  stock_name: string
  change_type: string
  quantity_delta: number | string
  quantity_after: number | string
  unit: string
  reason: string
  created_at: string
}

export default async function StockAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string; updated?: string; failed?: string }>
}) {
  const session = await getSessionProfile()
  if (!session || !isAdminOrManagerRole(session.profile.role)) redirect('/dashboard')

  const outletCtx = await resolveActiveOutlet(session)
  const query = await searchParams
  const thirtyDaysAgoIso = new Date(
    `${shiftIsoDate(getIndiaTodayDate(), -30)}T00:00:00+05:30`,
  ).toISOString()

  let stocksQ = session.supabase.from('stock_items').select('*').order('name')
  let logsQ = session.supabase
    .from('inventory_logs')
    .select(
      'id, stock_item_id, stock_name, change_type, quantity_delta, quantity_after, unit, reason, created_at',
    )
    .in('change_type', ['manual_adjust', 'wastage'])
    .gte('created_at', thirtyDaysAgoIso)
    .order('created_at', { ascending: false })
    .limit(150)

  if (outletCtx.activeOutletId) {
    stocksQ = stocksQ.eq('outlet_id', outletCtx.activeOutletId)
    logsQ = logsQ.eq('outlet_id', outletCtx.activeOutletId)
  }

  const [stocksRes, logsRes] = await Promise.all([stocksQ, logsQ])
  const missingSchema = isMissingSchemaError(logsRes.error)

  const items: AuditStockRow[] = ((stocksRes.data ?? []) as RawStockRow[]).map((s) => ({
    id: s.id,
    name: s.name,
    unit: s.unit,
    quantity: Number(s.quantity ?? 0),
    low_stock_limit: Number(s.low_stock_limit ?? 0),
    unit_cost: Number(s.unit_cost ?? 0),
  }))

  const costById = new Map(items.map((i) => [i.id, i.unit_cost]))
  const costByName = new Map(items.map((i) => [i.name.toLowerCase(), i.unit_cost]))

  const varianceRows: VarianceLogEntry[] = missingSchema
    ? []
    : ((logsRes.data ?? []) as RawLogRow[]).map((log) => {
        const delta = Number(log.quantity_delta ?? 0)
        const unitCost =
          (log.stock_item_id ? costById.get(log.stock_item_id) : undefined) ??
          costByName.get(log.stock_name.toLowerCase()) ??
          0
        return {
          id: log.id,
          stock_name: log.stock_name,
          change_type: log.change_type,
          quantity_delta: delta,
          quantity_after: Number(log.quantity_after ?? 0),
          unit: log.unit,
          reason: log.reason,
          created_at: log.created_at,
          estimated_value: Math.round(delta * unitCost * 100) / 100,
          is_audit: log.reason.startsWith('Physical audit'),
        }
      })

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Inventory · {outletCtx.activeOutletName}
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold">
            Physical Stock Audit &amp; Variance
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/65">
            Enter actual kitchen shelf counts, inspect live shortage/surplus variance in ₹, and reconcile with full audit trail.
          </p>
        </div>
        <Link
          href="/inventory"
          className="rounded-full border border-ink/15 bg-white px-4 py-2 text-xs font-bold text-ink transition hover:border-ember hover:text-ember"
        >
          ← Back to Inventory
        </Link>
      </header>

      {missingSchema && (
        <div className="mb-6 rounded-2xl border border-ember/30 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          Run{' '}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
            supabase/migrations/20261231030000_recipes_auto_deduct.sql
          </code>{' '}
          to enable physical stock audits and variance logs.
        </div>
      )}

      {query.notice === 'reconciled' && (
        <p
          role="status"
          className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss"
        >
          Stock audit applied — {query.updated ?? '0'} item{query.updated === '1' ? '' : 's'} reconciled and logged.
        </p>
      )}
      {query.notice === 'matched' && (
        <p
          role="status"
          className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          No variance found — all counted items match system stock.
        </p>
      )}
      {query.error && (
        <p
          role="alert"
          className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {query.error === 'partial'
            ? `Partially applied: ${query.updated ?? '0'} reconciled, ${query.failed ?? '0'} failed.`
            : query.error === 'invalid'
              ? 'Please enter valid non-negative physical quantities.'
              : 'Could not apply stock audit. Please try again.'}
        </p>
      )}

      {items.length === 0 ? (
        <section className={`${cardClass} text-center`}>
          <p className="font-serif text-xl font-semibold text-ink">No raw materials to audit</p>
          <p className="mt-1 text-sm text-ink/60">
            Add stock items in Inventory first before running a physical count.
          </p>
        </section>
      ) : (
        <StockAuditForm items={items} />
      )}

      <VarianceReport rows={varianceRows} outletName={outletCtx.activeOutletName} />
    </>
  )
}
