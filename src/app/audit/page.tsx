import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { VoidControls } from '@/components/void-controls'
import {
  rejectVoidRequestAction,
  voidBillAction,
  voidOrderAction,
} from '@/app/billing/actions'
import { cardClass } from '@/app/menu/styles'

export const metadata: Metadata = { title: 'Audit Logs' }

const dtFmt = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

type AuditRow = {
  id: string
  action: string
  entity_type: string
  order_id: string | null
  bill_id: string | null
  kot_id: string | null
  performed_by: string | null
  approved_by: string | null
  reason: string
  metadata: Record<string, unknown>
  created_at: string
}

type PendingBill = {
  id: string
  bill_number: string
  table_name: string
  total: number | string
  void_reason: string
  void_requested_at: string | null
}

type PendingOrder = {
  id: string
  order_type: string
  order_number: string
  customer_name: string
  void_reason: string
  void_requested_at: string | null
}

const ACTION_BADGES: Record<string, string> = {
  discount_overridden: 'bg-amber-100 text-amber-800',
  discount_applied: 'bg-moss/12 text-moss',
  bill_voided: 'bg-red-100 text-red-700',
  order_voided: 'bg-red-100 text-red-700',
  order_cancelled: 'bg-red-100 text-red-700',
  kot_voided: 'bg-red-100 text-red-700',
  bill_void_requested: 'bg-ember/15 text-ember',
  order_void_requested: 'bg-ember/15 text-ember',
  stock_adjusted: 'bg-sky-100 text-sky-800',
  low_stock_alert: 'bg-red-100 text-red-700',
  recipe_updated: 'bg-moss/12 text-moss',
  expense_recorded: 'bg-amber-100 text-amber-800',
  expense_updated: 'bg-amber-100 text-amber-800',
  expense_archived: 'bg-red-100 text-red-700',
  attendance_marked: 'bg-sky-100 text-sky-800',
  payroll_saved: 'bg-amber-100 text-amber-800',
  payroll_paid: 'bg-moss/12 text-moss',
  task_completed: 'bg-moss/12 text-moss',
  pin_failed: 'bg-red-100 text-red-700',
}

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; void_notice?: string; void_error?: string }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (!isAdminOrManagerRole(session.profile.role)) redirect('/dashboard')

  const { supabase } = session
  const outletCtx = await resolveActiveOutlet(session)
  const query = await searchParams
  const actionFilter = typeof query.action === 'string' && query.action ? query.action : 'all'

  let logsQuery = supabase
    .from('audit_logs')
    .select('id, action, entity_type, order_id, bill_id, kot_id, performed_by, approved_by, reason, metadata, created_at')
    .order('created_at', { ascending: false })
    .limit(100)

  if (actionFilter !== 'all') {
    logsQuery = logsQuery.eq('action', actionFilter)
  }

  let pendingBillsQuery = supabase
    .from('bills')
    .select('id, bill_number, table_name, total, void_reason, void_requested_at')
    .eq('status', 'void_requested')
    .order('void_requested_at', { ascending: false })
  let pendingOrdersQuery = supabase
    .from('orders')
    .select('id, order_type, order_number, customer_name, void_reason, void_requested_at')
    .eq('status', 'void_requested')
    .order('void_requested_at', { ascending: false })

  if (outletCtx.activeOutletId) {
    logsQuery = logsQuery.eq('outlet_id', outletCtx.activeOutletId)
    pendingBillsQuery = pendingBillsQuery.eq('outlet_id', outletCtx.activeOutletId)
    pendingOrdersQuery = pendingOrdersQuery.eq('outlet_id', outletCtx.activeOutletId)
  }

  const [logsRes, pendingBillsRes, pendingOrdersRes, profilesRes] = await Promise.all([
    logsQuery,
    pendingBillsQuery,
    pendingOrdersQuery,
    supabase.from('profiles').select('id, full_name, role'),
  ])

  const missingMigration = isMissingSchemaError(logsRes.error)
  const logs = (logsRes.data ?? []) as AuditRow[]
  const pendingBills = missingMigration ? [] : ((pendingBillsRes.data ?? []) as PendingBill[])
  const pendingOrders = missingMigration ? [] : ((pendingOrdersRes.data ?? []) as PendingOrder[])
  const profileMap = new Map(
    ((profilesRes.data ?? []) as { id: string; full_name: string | null; role: string }[]).map((p) => [
      p.id,
      `${p.full_name || 'Staff'} (${p.role})`,
    ]),
  )

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Security &amp; RBAC · {outletCtx.activeOutletName}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
            Audit logs &amp; approvals
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/65">
            Immutable trail of discounts, manager PIN overrides, void requests, and soft-deleted records.
          </p>
        </div>
        <span className="rounded-full bg-moss px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-cream">
          {session.profile.role === 'admin' ? 'Admin' : 'Manager'} access
        </span>
      </header>

      {missingMigration && (
        <div className="mb-6 rounded-2xl border border-ember/30 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          <p className="font-bold">Migration required</p>
          <p className="mt-1">
            Run <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">supabase/migrations/20261231010000_rbac_audit_logs.sql</code> in Supabase SQL Editor.
          </p>
        </div>
      )}

      {query.void_notice && (
        <p role="status" className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss">
          Action recorded in audit logs ({query.void_notice}).
        </p>
      )}
      {query.void_error && (
        <p role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          Could not complete void action ({query.void_error}).
        </p>
      )}

      {(pendingBills.length > 0 || pendingOrders.length > 0) && (
        <section className={`${cardClass} mb-8 border-ember/30`}>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Pending Void Approvals ({pendingBills.length + pendingOrders.length})
          </h2>
          <div className="mt-4 divide-y divide-ink/10">
            {pendingBills.map((bill) => (
              <div key={bill.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-bold text-ink">
                    Bill {bill.bill_number} · {bill.table_name} · {money.format(Number(bill.total))}
                  </p>
                  <p className="mt-0.5 text-xs text-red-700">Reason: {bill.void_reason}</p>
                </div>
                <VoidControls
                  entityType="bill"
                  entityId={bill.id}
                  status="void_requested"
                  isPriv
                  returnTo="/audit"
                  voidAction={voidBillAction}
                  rejectAction={rejectVoidRequestAction}
                  compact
                />
              </div>
            ))}
            {pendingOrders.map((order) => (
              <div key={order.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-bold text-ink">
                    Order {order.order_number || order.order_type.toUpperCase()} · {order.customer_name || 'Guest'}
                  </p>
                  <p className="mt-0.5 text-xs text-red-700">Reason: {order.void_reason}</p>
                </div>
                <VoidControls
                  entityType="order"
                  entityId={order.id}
                  status="void_requested"
                  isPriv
                  returnTo="/audit"
                  voidAction={voidOrderAction}
                  rejectAction={rejectVoidRequestAction}
                  compact
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {[
          { key: 'all', label: 'All Events' },
          { key: 'discount_overridden', label: 'PIN Overrides' },
          { key: 'discount_applied', label: 'Discounts' },
          { key: 'bill_void_requested', label: 'Void Requests' },
          { key: 'bill_voided', label: 'Voided Bills' },
          { key: 'order_voided', label: 'Voided Orders' },
          { key: 'kot_voided', label: 'Voided KOTs' },
          { key: 'stock_adjusted', label: 'Stock Adjustments' },
          { key: 'low_stock_alert', label: 'Low Stock Alerts' },
          { key: 'recipe_updated', label: 'Recipe Updates' },
          { key: 'expense_recorded', label: 'Expenses' },
          { key: 'payroll_paid', label: 'Payroll' },
          { key: 'task_completed', label: 'Tasks' },
        ].map((f) => (
          <Link
            key={f.key}
            href={f.key === 'all' ? '/audit' : `/audit?action=${f.key}`}
            className={
              actionFilter === f.key
                ? 'rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-cream'
                : 'rounded-full border border-ink/15 bg-white px-3.5 py-1.5 text-xs font-bold text-ink/70 hover:border-ember hover:text-ember'
            }
          >
            {f.label}
          </Link>
        ))}
      </div>

      <section className={cardClass}>
        {logs.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink/55">No audit log entries yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-ink/12 text-left text-[11px] uppercase tracking-wider text-ink/55">
                  <th className="py-2 pr-3 font-bold">Time (IST)</th>
                  <th className="py-2 pr-3 font-bold">Action</th>
                  <th className="py-2 pr-3 font-bold">Performed By</th>
                  <th className="py-2 pr-3 font-bold">Approved By</th>
                  <th className="py-2 pr-3 font-bold">Reason</th>
                  <th className="py-2 font-bold">Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((row) => {
                  const meta = row.metadata ?? {}
                  const orig = meta.original_amount
                  const disc = meta.discount_amount
                  const billNo = meta.bill_number
                  return (
                    <tr key={row.id} className="border-b border-dashed border-ink/10 last:border-0">
                      <td className="py-3 pr-3 whitespace-nowrap text-xs text-ink/60">
                        {dtFmt.format(new Date(row.created_at))}
                      </td>
                      <td className="py-3 pr-3">
                        <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${ACTION_BADGES[row.action] ?? 'bg-cream text-ink/70'}`}>
                          {row.action.replaceAll('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-xs font-medium text-ink">
                        {row.performed_by ? profileMap.get(row.performed_by) ?? 'Staff' : 'System'}
                      </td>
                      <td className="py-3 pr-3 text-xs text-ink/70">
                        {row.approved_by ? profileMap.get(row.approved_by) ?? 'Manager' : '—'}
                      </td>
                      <td className="py-3 pr-3 text-xs text-ink/80">{row.reason || '—'}</td>
                      <td className="py-3 text-xs font-mono text-ink/65">
                        {billNo ? `${String(billNo)} ` : ''}
                        {orig !== undefined && disc !== undefined
                          ? `₹${Number(orig).toFixed(2)} → −₹${Number(disc).toFixed(2)}`
                          : meta.new_role
                            ? `${String(meta.old_role)} → ${String(meta.new_role)}`
                            : meta.total !== undefined
                              ? `₹${Number(meta.total).toFixed(2)}`
                              : ''}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
