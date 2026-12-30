import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { SetupNotice } from '@/components/setup-notice'
import { getSessionProfile } from '@/lib/auth'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import {
  cardClass,
  dangerButtonClass,
  ghostButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from '@/app/menu/styles'
import {
  acceptQrToOrder,
  addTask,
  deleteTask,
  generateQuickBill,
  mergeTables,
  sendQuickKot,
  shiftTable,
  toggleTask,
  updateQrStatus,
  updateQuickOrderStatus,
} from './actions'
import { BillSplitter } from './bill-splitter'
import { QuickOrderForm, type QuickMenuItem } from './quick-order-form'

export const metadata: Metadata = { title: 'Operations Desk' }

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const NOTICES: Record<string, string> = {
  shifted: 'Open order moved to the new table.',
  merged: 'Tables merged into one open order.',
  'quick-created': 'Takeaway / Delivery order saved.',
  'quick-created-kot': 'Takeaway / Delivery order saved and KOT sent to the kitchen.',
  'kot-sent': 'Pending items sent to the kitchen as a KOT.',
  updated: 'Order status updated.',
  'qr-updated': 'QR order request updated.',
  'qr-accepted': 'QR order added to the table and KOT sent to kitchen.',
  'task-added': 'Shift task added to checklist.',
}

const ERRORS: Record<string, string> = {
  'shift-invalid': 'Please select two different tables.',
  'target-occupied': 'The target table already has an open order.',
  'shift-failed': 'Could not shift order. Make sure the source table has an open order.',
  'merge-failed': 'Could not merge tables. Both tables must have open orders.',
  'qr-accept-failed': 'Could not convert QR request. Run supabase/petpooja_advanced.sql first.',
  'quick-bill-failed': 'Could not generate GST bill. Check database migrations and try again.',
  'insufficient-stock': 'Insufficient inventory stock for a recipe ingredient. Update stock on /inventory first.',
  'quick-invalid': 'Please enter a customer name and valid order details.',
  'quick-empty': 'Please select at least one menu item.',
  'quick-discount': 'Discount value is invalid (0–100% or up to subtotal).',
  'quick-item-unavailable': 'One or more selected menu items are currently unavailable. Refresh and try again.',
  'kot-empty': 'No unsent items left to send to the kitchen.',
  'kot-failed': 'Could not send KOT to the kitchen.',
  save: 'Could not save. Please check your inputs and try again.',
}

type TableRow = { id: string; name: string }
type OpenOrder = { id: string; table_id: string }
type QuickOrder = {
  id: string
  order_number: string
  order_type: string
  customer_name: string
  phone: string
  address: string
  items_summary: string
  subtotal?: number
  discount_amount?: number
  gst_amount?: number
  total_amount: number
  payment_mode: string
  status: string
}
type QuickOrderItemRow = {
  quick_order_id: string
  item_name: string
  quantity: number
  sent_quantity: number
  station: string
}
type QuickBillRef = { id: string; quick_order_id: string; bill_number: string }
type QrReq = {
  id: string
  table_id: string
  table_name: string
  guest_name: string
  items: { name: string; quantity: number; price: number }[]
  total_estimate: number
  notes: string
  status: string
}
type TaskRow = {
  id: string
  title: string
  shift: string
  assigned_to: string
  completed: boolean
}

export default async function OperationsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string; detail?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')
  const { supabase } = session
  const m = MESSAGES[lang]

  const query = await searchParams
  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined
  const errorMsg = typeof query.error === 'string' ? ERRORS[query.error] ?? ERRORS.save : undefined
  const errorDetail = typeof query.detail === 'string' ? query.detail : undefined

  const [
    tablesRes,
    openOrdersRes,
    quickRes,
    quickItemsRes,
    quickBillsRes,
    qrRes,
    tasksRes,
    menuItemsRes,
    categoriesRes,
    metaRes,
    variantsRes,
    gstStationRes,
    settingsRes,
  ] = await Promise.all([
    supabase.from('tables').select('id, name').order('name'),
    supabase.from('orders').select('id, table_id').eq('status', 'open'),
    supabase.from('quick_orders').select('*').order('created_at', { ascending: false }).limit(30),
    supabase.from('quick_order_items').select('quick_order_id, item_name, quantity, sent_quantity, station'),
    supabase.from('quick_bills').select('id, quick_order_id, bill_number'),
    supabase.from('qr_order_requests').select('*').order('created_at', { ascending: false }).limit(20),
    supabase.from('daily_tasks').select('*').order('created_at', { ascending: false }),
    supabase.from('menu_items').select('id, name, price, category_id').eq('available', true).order('name'),
    supabase.from('menu_categories').select('id, name'),
    supabase.from('menu_item_meta').select('menu_item_id, dietary_type'),
    supabase.from('menu_variants').select('menu_item_id, name, price').order('price'),
    supabase.from('menu_item_gst_stations').select('menu_item_id, gst_rate, station'),
    supabase.from('settings').select('gst_rate').eq('id', 1).maybeSingle(),
  ])

  const missingSchema =
    isMissingSchemaError(quickRes.error) ||
    isMissingSchemaError(qrRes.error) ||
    isMissingSchemaError(tasksRes.error)
  const missingQuickMigration = isMissingSchemaError(quickItemsRes.error)

  const defaultGstRate = Number((settingsRes.data as { gst_rate: number | string } | null)?.gst_rate ?? 5)
  const categoryMap = new Map(
    ((categoriesRes.data ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]),
  )
  const dietMap = new Map(
    ((metaRes.data ?? []) as { menu_item_id: string; dietary_type: string }[]).map((x) => [
      x.menu_item_id,
      x.dietary_type,
    ]),
  )
  const gstStationMap = new Map(
    ((gstStationRes.data ?? []) as { menu_item_id: string; gst_rate: number | null; station: string }[]).map(
      (x) => [x.menu_item_id, x],
    ),
  )
  const variantMap = new Map<string, { name: string; price: number }[]>()
  for (const v of (variantsRes.data ?? []) as { menu_item_id: string; name: string; price: number }[]) {
    const arr = variantMap.get(v.menu_item_id) ?? []
    arr.push({ name: v.name, price: Number(v.price) })
    variantMap.set(v.menu_item_id, arr)
  }

  const quickMenuItems: QuickMenuItem[] = (
    (menuItemsRes.data ?? []) as { id: string; name: string; price: number | string; category_id: string }[]
  ).map((item) => {
    const gs = gstStationMap.get(item.id)
    return {
      id: item.id,
      name: item.name,
      category: categoryMap.get(item.category_id) ?? 'Other',
      price: Number(item.price),
      gstRate: gs?.gst_rate !== null && gs?.gst_rate !== undefined ? Number(gs.gst_rate) : defaultGstRate,
      station: gs?.station ?? 'kitchen',
      dietaryType: dietMap.get(item.id) ?? 'veg',
      variants: variantMap.get(item.id) ?? [],
    }
  })

  const itemsByQuickOrder = new Map<string, QuickOrderItemRow[]>()
  for (const row of (quickItemsRes.data ?? []) as QuickOrderItemRow[]) {
    const list = itemsByQuickOrder.get(row.quick_order_id) ?? []
    list.push(row)
    itemsByQuickOrder.set(row.quick_order_id, list)
  }

  const billByQuickOrder = new Map<string, QuickBillRef>()
  for (const b of (quickBillsRes.data ?? []) as QuickBillRef[]) {
    billByQuickOrder.set(b.quick_order_id, b)
  }

  const tables = (tablesRes.data ?? []) as TableRow[]
  const openOrders = (openOrdersRes.data ?? []) as OpenOrder[]
  const openTableIds = new Set(openOrders.map((o) => o.table_id))
  const occupiedTables = tables.filter((t) => openTableIds.has(t.id))
  const freeTables = tables.filter((t) => !openTableIds.has(t.id))

  const quickOrders = (quickRes.data ?? []) as QuickOrder[]
  const qrRequests = (qrRes.data ?? []) as QrReq[]
  const tasks = (tasksRes.data ?? []) as TaskRow[]

  return (
    <>
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Operations</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
          {m.operationsTitle}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">
          Table shift, Takeaway/Delivery orders, Bill Splitter, QR order queue, and daily shift
          tasks.
        </p>
      </header>

      {missingSchema && <SetupNotice moduleName="Operations Desk" />}
      {!missingSchema && missingQuickMigration && (
        <div className="mb-6 rounded-2xl border border-ember/30 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          <p className="font-bold">Migration required for structured Takeaway / Delivery orders</p>
          <p className="mt-1">
            Run{' '}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
              supabase/migrations/20261229050000_quick_orders_structured.sql
            </code>{' '}
            in Supabase Dashboard → SQL Editor, then refresh this page.
          </p>
        </div>
      )}
      {notice && (
        <p role="status" className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss">
          {notice}
        </p>
      )}
      {errorMsg && (
        <div role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <p className="font-medium">{errorMsg}</p>
          {errorDetail && <p className="mt-1 font-mono text-xs text-red-600/85">{errorDetail}</p>}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Table Shift</h2>
          <p className="mt-1 text-xs text-ink/60">
            Move an open order from an occupied table to a free table.
          </p>
          <form action={shiftTable} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="from_table_id" className={labelClass}>From (Occupied)</label>
                <select id="from_table_id" name="from_table_id" required className={`mt-1.5 ${inputClass}`}>
                  <option value="">Select table</option>
                  {occupiedTables.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="to_table_id" className={labelClass}>To (Free)</label>
                <select id="to_table_id" name="to_table_id" required className={`mt-1.5 ${inputClass}`}>
                  <option value="">Select table</option>
                  {freeTables.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <button type="submit" disabled={missingSchema} className={`${primaryButtonClass} disabled:opacity-50`}>
              Shift Table Order
            </button>
          </form>

          <form action={mergeTables} className="mt-6 space-y-3 border-t border-dashed border-ink/15 pt-5">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-ember">
              Merge Two Occupied Tables
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <select name="from_table_id" required className={inputClass}>
                <option value="">Source table</option>
                {occupiedTables.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              <select name="to_table_id" required className={inputClass}>
                <option value="">Merge into</option>
                {occupiedTables.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={missingSchema || occupiedTables.length < 2} className={`${ghostButtonClass} disabled:opacity-50`}>
              Merge Open Orders
            </button>
          </form>
        </section>

        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Bill Splitter</h2>
          <p className="mt-1 text-xs text-ink/60">Calculate per-person amounts for group tables.</p>
          <div className="mt-4">
            <BillSplitter />
          </div>
        </section>
      </div>

      <section className={`${cardClass} mt-6`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Takeaway &amp; Delivery Orders
            </h2>
            <p className="mt-1 text-xs text-ink/60">
              Select dishes &amp; variants from your menu. KOTs route by kitchen station and GST
              bills auto-deduct recipe stock.
            </p>
          </div>
        </div>

        <QuickOrderForm
          menuItems={quickMenuItems}
          defaultGstRate={defaultGstRate}
          disabled={missingSchema || missingQuickMigration}
        />

        <div className="mt-8 border-t border-ink/10 pt-5">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-ink/55">
            Recent Orders ({quickOrders.length})
          </h3>
          <div className="divide-y divide-ink/10">
            {quickOrders.length === 0 ? (
              <p className="text-sm text-ink/55">No takeaway or delivery orders yet.</p>
            ) : (
              quickOrders.map((order) => {
                const lines = itemsByQuickOrder.get(order.id) ?? []
                const unsentQty = lines.reduce(
                  (sum, l) => sum + Math.max(0, l.quantity - (l.sent_quantity ?? 0)),
                  0,
                )
                const billRef = billByQuickOrder.get(order.id)

                return (
                  <div key={order.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink">
                        {order.order_number} · {order.customer_name}{' '}
                        <span className="ml-1 rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold uppercase text-ember">
                          {order.order_type}
                        </span>
                        {billRef && (
                          <span className="ml-1 rounded-full bg-moss/10 px-2 py-0.5 font-mono text-[10px] font-bold text-moss">
                            {billRef.bill_number}
                          </span>
                        )}
                      </p>
                      {lines.length > 0 ? (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {lines.map((l, idx) => (
                            <span
                              key={`${l.item_name}-${idx}`}
                              className="rounded-lg bg-cream/60 px-2 py-0.5 text-[11px] font-medium text-ink/80"
                            >
                              {l.quantity}× {l.item_name}
                              {l.station !== 'kitchen' ? ` (${l.station})` : ''}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-0.5 text-xs text-ink/65">{order.items_summary}</p>
                      )}
                      <p className="mt-1 text-[11px] text-ink/55">
                        Total {money.format(Number(order.total_amount))}
                        {Number(order.gst_amount ?? 0) > 0
                          ? ` (incl. GST ${money.format(Number(order.gst_amount))})`
                          : ''}
                        {Number(order.discount_amount ?? 0) > 0
                          ? ` · Disc −${money.format(Number(order.discount_amount))}`
                          : ''}
                        {' · '}
                        {order.payment_mode.toUpperCase()}
                        {order.phone ? ` · ${order.phone}` : ''}
                        {order.address ? ` · ${order.address}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <form action={updateQuickOrderStatus} className="flex items-center gap-1.5">
                        <input type="hidden" name="id" value={order.id} />
                        <select
                          name="status"
                          defaultValue={order.status}
                          className="rounded-xl border border-ink/15 bg-cream/40 px-2.5 py-1.5 text-xs font-semibold"
                        >
                          <option value="preparing">Preparing</option>
                          <option value="ready">Ready</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                        <button type="submit" className={ghostButtonClass}>Update</button>
                      </form>

                      {unsentQty > 0 && order.status !== 'cancelled' && (
                        <form action={sendQuickKot}>
                          <input type="hidden" name="quick_order_id" value={order.id} />
                          <button
                            type="submit"
                            className="rounded-xl bg-moss px-3 py-2 text-xs font-bold text-cream transition hover:bg-ink"
                          >
                            Send KOT ({unsentQty})
                          </button>
                        </form>
                      )}

                      {billRef ? (
                        <Link href={`/quick-bills/${billRef.id}`} className={primaryButtonClass}>
                          View GST Bill
                        </Link>
                      ) : (
                        <form action={generateQuickBill}>
                          <input type="hidden" name="quick_order_id" value={order.id} />
                          <input type="hidden" name="payment_mode" value={order.payment_mode} />
                          <button type="submit" disabled={missingQuickMigration} className={`${primaryButtonClass} disabled:opacity-50`}>
                            GST Bill
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">QR Scan &amp; Order</h2>
          <p className="mt-1 text-xs text-ink/60">
            Open or print each table&apos;s public QR menu link.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {tables.map((t) => (
              <Link key={t.id} href={`/order/${t.id}`} target="_blank" className={ghostButtonClass}>
                {t.name} QR Menu ↗
              </Link>
            ))}
          </div>

          <h3 className="mt-6 text-xs font-bold uppercase tracking-[0.14em] text-ink/55">
            Incoming Guest Requests
          </h3>
          <div className="mt-3 divide-y divide-ink/10">
            {qrRequests.length === 0 ? (
              <p className="text-sm text-ink/55">No QR order requests yet.</p>
            ) : (
              qrRequests.map((req) => (
                <div key={req.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">
                      {req.table_name} {req.guest_name ? `· ${req.guest_name}` : ''}
                    </p>
                    <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold uppercase text-ink/65">
                      {req.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink/70">
                    {(req.items ?? []).map((i) => `${i.quantity}× ${i.name}`).join(', ')} — ₹
                    {Number(req.total_estimate).toFixed(2)}
                  </p>
                  {req.notes && <p className="mt-0.5 text-[11px] italic text-ink/55">Note: {req.notes}</p>}
                  {req.status === 'pending' && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <form action={acceptQrToOrder}>
                        <input type="hidden" name="request_id" value={req.id} />
                        <button type="submit" className={`${primaryButtonClass} px-3 py-1.5 text-xs`}>
                          Accept → Order &amp; KOT
                        </button>
                      </form>
                      <form action={updateQrStatus}>
                        <input type="hidden" name="id" value={req.id} />
                        <input type="hidden" name="status" value="dismissed" />
                        <button type="submit" className={dangerButtonClass}>Dismiss</button>
                      </form>
                      <Link href={`/tables/${req.table_id}`} className="text-xs font-bold text-ember hover:underline">
                        Open Table →
                      </Link>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Daily Shift Tasks</h2>
          <p className="mt-1 text-xs text-ink/60">Track opening, service, and closing checklists.</p>
          <form action={addTask} className="mt-4 space-y-3">
            <input name="title" required placeholder="Check gas cylinder & oil level" className={inputClass} />
            <div className="grid grid-cols-2 gap-3">
              <select name="shift" className={inputClass}>
                <option value="opening">Opening</option>
                <option value="service">Service</option>
                <option value="closing">Closing</option>
              </select>
              <input name="assigned_to" placeholder="Staff name" className={inputClass} />
            </div>
            <button type="submit" disabled={missingSchema} className={`${primaryButtonClass} disabled:opacity-50`}>
              Add Task
            </button>
          </form>

          <div className="mt-5 divide-y divide-ink/10">
            {tasks.length === 0 ? (
              <p className="text-sm text-ink/55">No shift tasks yet.</p>
            ) : (
              tasks.map((task) => (
                <div key={task.id} className="flex items-center justify-between gap-2 py-2.5">
                  <form action={toggleTask} className="flex min-w-0 items-center gap-2.5">
                    <input type="hidden" name="id" value={task.id} />
                    <input type="hidden" name="completed" value={String(task.completed)} />
                    <button
                      type="submit"
                      className={`h-5 w-5 shrink-0 rounded border text-xs font-bold ${
                        task.completed
                          ? 'border-moss bg-moss text-white'
                          : 'border-ink/25 bg-white text-transparent'
                      }`}
                    >
                      ✓
                    </button>
                    <div className="min-w-0">
                      <p className={`truncate text-sm font-medium ${task.completed ? 'line-through text-ink/40' : 'text-ink'}`}>
                        {task.title}
                      </p>
                      <p className="text-[11px] uppercase text-ink/45">
                        {task.shift} {task.assigned_to ? `· ${task.assigned_to}` : ''}
                      </p>
                    </div>
                  </form>
                  <form action={deleteTask}>
                    <input type="hidden" name="id" value={task.id} />
                    <button type="submit" className={dangerButtonClass}>Remove</button>
                  </form>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </>
  )
}
