import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { SetupNotice } from '@/components/setup-notice'
import { getSessionProfile } from '@/lib/auth'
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
  createQuickOrder,
  deleteTask,
  generateQuickBill,
  mergeTables,
  shiftTable,
  toggleTask,
  updateQrStatus,
  updateQuickOrderStatus,
} from './actions'
import { BillSplitter } from './bill-splitter'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'

export const metadata: Metadata = { title: 'Operations Desk' }

const NOTICES: Record<string, string> = {
  shifted: 'Open order moved to the new table.',
  merged: 'Tables merged into one open order.',
  'quick-created': 'Takeaway / Delivery order saved.',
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
  'quick-bill-failed': 'Could not generate GST bill. Run supabase/petpooja_advanced.sql first.',
  'quick-invalid': 'Customer name and items summary are required.',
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
  total_amount: number
  payment_mode: string
  status: string
}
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
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')
  const { supabase } = session
  const m = MESSAGES[lang]

  const query = await searchParams
  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined
  const errorMsg = typeof query.error === 'string' ? ERRORS[query.error] : undefined

  const [tablesRes, openOrdersRes, quickRes, qrRes, tasksRes] = await Promise.all([
    supabase.from('tables').select('id, name').order('name'),
    supabase.from('orders').select('id, table_id').eq('status', 'open'),
    supabase.from('quick_orders').select('*').order('created_at', { ascending: false }).limit(30),
    supabase
      .from('qr_order_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20),
    supabase.from('daily_tasks').select('*').order('created_at', { ascending: false }),
  ])

  const missingSchema =
    isMissingSchemaError(quickRes.error) ||
    isMissingSchemaError(qrRes.error) ||
    isMissingSchemaError(tasksRes.error)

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
      {notice && (
        <p className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss">
          {notice}
        </p>
      )}
      {errorMsg && (
        <p className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errorMsg}
        </p>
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
                <label htmlFor="from_table_id" className={labelClass}>
                  From (Occupied)
                </label>
                <select id="from_table_id" name="from_table_id" required className={`mt-1.5 ${inputClass}`}>
                  <option value="">Select table</option>
                  {occupiedTables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="to_table_id" className={labelClass}>
                  To (Free)
                </label>
                <select id="to_table_id" name="to_table_id" required className={`mt-1.5 ${inputClass}`}>
                  <option value="">Select table</option>
                  {freeTables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button type="submit" disabled={missingSchema} className={`${primaryButtonClass} disabled:opacity-50`}>
              Shift Table Order
            </button>
          </form>

          <form action={mergeTables} className="mt-6 border-t border-dashed border-ink/15 pt-5 space-y-3">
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
        <h2 className="font-serif text-2xl font-semibold text-ink">Takeaway &amp; Delivery Orders</h2>
        <form action={createQuickOrder} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="order_type" className={labelClass}>Type</label>
            <select id="order_type" name="order_type" className={`mt-1.5 ${inputClass}`}>
              <option value="takeaway">Takeaway</option>
              <option value="delivery">Delivery</option>
            </select>
          </div>
          <div>
            <label htmlFor="customer_name" className={labelClass}>Customer Name</label>
            <input id="customer_name" name="customer_name" required placeholder="Amit Verma" className={`mt-1.5 ${inputClass}`} />
          </div>
          <div>
            <label htmlFor="phone" className={labelClass}>Phone</label>
            <input id="phone" name="phone" placeholder="9876543210" className={`mt-1.5 ${inputClass}`} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="items_summary" className={labelClass}>Items</label>
            <input id="items_summary" name="items_summary" required placeholder="2x Paneer Tikka, 4x Butter Naan" className={`mt-1.5 ${inputClass}`} />
          </div>
          <div>
            <label htmlFor="total_amount" className={labelClass}>Total (₹)</label>
            <input id="total_amount" name="total_amount" type="number" min="0" step="0.01" defaultValue="0" className={`mt-1.5 ${inputClass}`} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="address" className={labelClass}>Delivery Address (optional)</label>
            <input id="address" name="address" placeholder="Sector 14, Near Park" className={`mt-1.5 ${inputClass}`} />
          </div>
          <div>
            <label htmlFor="payment_mode" className={labelClass}>Payment</label>
            <select id="payment_mode" name="payment_mode" className={`mt-1.5 ${inputClass}`}>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <button type="submit" disabled={missingSchema} className={`${primaryButtonClass} disabled:opacity-50`}>
              Create Quick Order
            </button>
          </div>
        </form>

        <div className="mt-6 divide-y divide-ink/10">
          {quickOrders.length === 0 ? (
            <p className="text-sm text-ink/55">No takeaway or delivery orders yet.</p>
          ) : (
            quickOrders.map((order) => (
              <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {order.order_number} · {order.customer_name}{' '}
                    <span className="ml-1 rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold uppercase text-ember">
                      {order.order_type}
                    </span>
                  </p>
                  <p className="text-xs text-ink/65">{order.items_summary}</p>
                  <p className="text-[11px] text-ink/45">
                    ₹{Number(order.total_amount).toFixed(2)} · {order.payment_mode.toUpperCase()}
                    {order.phone ? ` · ${order.phone}` : ''}
                    {order.address ? ` · ${order.address}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <form action={updateQuickOrderStatus} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={order.id} />
                    <select name="status" defaultValue={order.status} className="rounded-xl border border-ink/15 bg-cream/40 px-2.5 py-1.5 text-xs font-semibold">
                      <option value="preparing">Preparing</option>
                      <option value="ready">Ready</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    <button type="submit" className={ghostButtonClass}>Update</button>
                  </form>
                  <form action={generateQuickBill}>
                    <input type="hidden" name="quick_order_id" value={order.id} />
                    <input type="hidden" name="payment_mode" value={order.payment_mode} />
                    <input type="hidden" name="discount_pct" value="0" />
                    <button type="submit" className={primaryButtonClass}>GST Bill</button>
                  </form>
                </div>
              </div>
            ))
          )}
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

          <h3 className="mt-6 text-xs font-bold uppercase tracking-[0.14em] text-ink/50">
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
                  {req.notes && <p className="mt-0.5 text-[11px] italic text-ink/50">Note: {req.notes}</p>}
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
