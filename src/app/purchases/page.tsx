import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SetupNotice } from '@/components/setup-notice'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { cardClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'
import {
  addVendor,
  cancelPurchaseOrderAction,
  createPurchaseOrder,
  logWastage,
  receivePurchaseOrderAction,
  saveDraftPurchaseOrder,
} from './actions'

export const metadata: Metadata = { title: 'Vendors, PO & Wastage' }

const NOTICES: Record<string, string> = {
  vendor: 'Supplier / vendor added.',
  po: 'Purchase order recorded and inventory stock increased.',
  draft: 'Draft PO saved. Stock & Input GST stay unchanged until you Receive (GRN).',
  grn: 'GRN confirmed — stock increased, logged in Inventory Log, and Input GST updated.',
  cancelled: 'Draft PO cancelled.',
  wastage: 'Wastage log saved and inventory stock deducted.',
}

const ERRORS: Record<string, string> = {
  invalid: 'Please fill required fields (quantity > 0).',
  stock: 'Wastage quantity exceeds available stock.',
  migration: 'Run supabase/migrations/20270102030000_po_grn_lifecycle.sql in Supabase SQL Editor first.',
  save: 'Operation failed. Please try again.',
}

type StockItem = { id: string; name: string; unit: string; quantity: number }
type Vendor = { id: string; name: string; phone: string; gstin: string }
type PoRow = {
  id: string
  vendor_id: string | null
  stock_item_id: string
  quantity: number
  total_cost: number
  gst_amount?: number
  invoice_ref: string
  status?: 'draft' | 'received' | 'cancelled'
  received_at?: string | null
  created_at: string
}

const PO_BADGES: Record<string, string> = {
  draft: 'bg-amber-100 text-amber-800',
  received: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-slate-200 text-slate-600',
}
type WastageRow = {
  id: string
  stock_item_id: string
  quantity: number
  reason: string
  created_at: string
}

export default async function PurchasesPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') redirect('/dashboard')
  const { supabase } = session
  const outletCtx = await resolveActiveOutlet(session)
  const m = MESSAGES[lang]

  const query = await searchParams
  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined
  const errorMsg = typeof query.error === 'string' ? ERRORS[query.error] : undefined

  let stockQ = supabase.from('stock_items').select('id, name, unit, quantity').order('name')
  let poQ = supabase.from('purchase_orders').select('*').order('created_at', { ascending: false }).limit(20)
  let wastageQ = supabase.from('wastage_logs').select('*').order('created_at', { ascending: false }).limit(20)
  if (outletCtx.activeOutletId) {
    stockQ = stockQ.eq('outlet_id', outletCtx.activeOutletId)
    poQ = poQ.eq('outlet_id', outletCtx.activeOutletId)
    wastageQ = wastageQ.eq('outlet_id', outletCtx.activeOutletId)
  }

  const [stockRes, vendorsRes, poRes, wastageRes] = await Promise.all([
    stockQ,
    supabase.from('vendors').select('id, name, phone, gstin').order('name'),
    poQ,
    wastageQ,
  ])

  const missingSchema =
    isMissingSchemaError(vendorsRes.error) ||
    isMissingSchemaError(poRes.error) ||
    isMissingSchemaError(wastageRes.error)

  const stocks = (stockRes.data ?? []) as StockItem[]
  const vendors = (vendorsRes.data ?? []) as Vendor[]
  const pos = (poRes.data ?? []) as PoRow[]
  const wastages = (wastageRes.data ?? []) as WastageRow[]

  const stockMap = new Map(stocks.map((s) => [s.id, s]))
  const vendorMap = new Map(vendors.map((v) => [v.id, v.name]))
  const draftCount = pos.filter((p) => p.status === 'draft').length
  const receivedCount = pos.filter((p) => !p.status || p.status === 'received').length
  const cancelledCount = pos.filter((p) => p.status === 'cancelled').length

  return (
    <>
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
          Supply Chain · {outletCtx.activeOutletName}
        </p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
          {m.purchasesTitle}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">
          Manage suppliers, auto stock-in via Purchase Orders, and log kitchen wastage.
        </p>
      </header>

      {missingSchema && <SetupNotice moduleName="Vendors, PO & Wastage" />}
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

      <div className="grid gap-6 lg:grid-cols-3">
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Add Vendor</h2>
          <form action={addVendor} className="mt-4 space-y-3">
            <div>
              <label htmlFor="v-name" className={labelClass}>Supplier Name</label>
              <input id="v-name" name="name" required placeholder="Fresh Dairy Co." className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="v-phone" className={labelClass}>Phone</label>
              <input id="v-phone" name="phone" placeholder="9876543210" className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="v-gstin" className={labelClass}>GSTIN (optional)</label>
              <input id="v-gstin" name="gstin" placeholder="07AAAAA0000A1Z5" className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="v-notes" className={labelClass}>Notes</label>
              <input id="v-notes" name="notes" placeholder="Morning delivery" className={`mt-1.5 ${inputClass}`} />
            </div>
            <button type="submit" disabled={missingSchema} className={`w-full ${primaryButtonClass} disabled:opacity-50`}>
              Save Vendor
            </button>
          </form>
        </section>

        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Purchase Order (Draft / GRN)</h2>
          <form action={createPurchaseOrder} className="mt-4 space-y-3">
            <div>
              <label htmlFor="po-vendor" className={labelClass}>Vendor</label>
              <select id="po-vendor" name="vendor_id" className={`mt-1.5 ${inputClass}`}>
                <option value="">Direct / Local market</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="po-stock" className={labelClass}>Stock Item</label>
              <select id="po-stock" name="stock_item_id" required className={`mt-1.5 ${inputClass}`}>
                <option value="">Select item</option>
                {stocks.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.quantity} {s.unit})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="po-qty" className={labelClass}>Qty Added</label>
                <input id="po-qty" name="quantity" type="number" step="0.001" min="0.001" required className={`mt-1.5 ${inputClass}`} />
              </div>
              <div>
                <label htmlFor="po-cost" className={labelClass}>Total Cost (₹)</label>
                <input id="po-cost" name="total_cost" type="number" step="0.01" min="0" defaultValue="0" className={`mt-1.5 ${inputClass}`} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="po-gst" className={labelClass}>GST Included (₹)</label>
                <input id="po-gst" name="gst_amount" type="number" step="0.01" min="0" defaultValue="0" className={`mt-1.5 ${inputClass}`} />
              </div>
              <div>
                <label htmlFor="po-ref" className={labelClass}>Invoice Ref</label>
                <input id="po-ref" name="invoice_ref" placeholder="INV-104" className={`mt-1.5 ${inputClass}`} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="submit"
                formAction={saveDraftPurchaseOrder}
                disabled={missingSchema}
                className="rounded-xl border border-[#c52031]/35 bg-[#fdf5f6] px-3 py-2.5 text-xs font-bold text-[#c52031] transition hover:bg-[#c52031] hover:text-white disabled:opacity-50"
              >
                Save Draft PO
              </button>
              <button
                type="submit"
                disabled={missingSchema}
                className={`${primaryButtonClass} px-3 py-2.5 text-xs disabled:opacity-50`}
              >
                Instant Stock-In
              </button>
            </div>
          </form>
        </section>

        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Log Wastage</h2>
          <form action={logWastage} className="mt-4 space-y-3">
            <div>
              <label htmlFor="w-stock" className={labelClass}>Stock Item</label>
              <select id="w-stock" name="stock_item_id" required className={`mt-1.5 ${inputClass}`}>
                <option value="">Select item</option>
                {stocks.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.quantity} {s.unit})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="w-qty" className={labelClass}>Quantity Wasted</label>
              <input id="w-qty" name="quantity" type="number" step="0.001" min="0.001" required className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="w-reason" className={labelClass}>Reason</label>
              <input id="w-reason" name="reason" placeholder="Spoiled / burnt / spilled" className={`mt-1.5 ${inputClass}`} />
            </div>
            <button type="submit" disabled={missingSchema} className={`w-full ${primaryButtonClass} disabled:opacity-50`}>
              Deduct Wastage
            </button>
          </form>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={cardClass}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-2xl font-semibold text-ink">Recent Purchase Orders</h2>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/55">
              {draftCount} Draft · {receivedCount} Received{cancelledCount > 0 ? ` · ${cancelledCount} Cancelled` : ''}
            </p>
          </div>
          <div className="mt-4 divide-y divide-ink/10">
            {pos.length === 0 ? (
              <p className="text-sm text-ink/55">No purchase orders recorded yet.</p>
            ) : (
              pos.map((po) => {
                const s = stockMap.get(po.stock_item_id)
                const st = po.status ?? 'received'
                return (
                  <div key={po.id} className="py-3 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className={`font-semibold ${st === 'cancelled' ? 'line-through text-ink/45' : 'text-ink'}`}>
                            {st === 'received' ? '+' : ''}
                            {po.quantity} {s?.unit ?? ''} {s?.name ?? 'Item'}
                          </p>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${PO_BADGES[st] ?? PO_BADGES.received}`}>
                            {st}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-ink/55">
                          {po.vendor_id ? vendorMap.get(po.vendor_id) ?? 'Vendor' : 'Direct'}
                          {Number(po.gst_amount ?? 0) > 0 ? ` · GST ₹${Number(po.gst_amount).toFixed(2)}` : ''}
                          {po.invoice_ref ? ` · ${po.invoice_ref}` : ''}
                        </p>
                      </div>
                      <span className={`font-mono text-xs font-bold ${st === 'cancelled' ? 'line-through text-ink/40' : 'text-moss'}`}>
                        ₹{Number(po.total_cost).toFixed(2)}
                      </span>
                    </div>

                    {st === 'draft' && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <details className="w-full rounded-xl border border-amber-200 bg-amber-50/60 p-2.5">
                          <summary className="cursor-pointer text-xs font-bold text-amber-900 hover:underline">
                            Receive Goods (GRN) →
                          </summary>
                          <form action={receivePurchaseOrderAction} className="mt-2.5 grid gap-2 sm:grid-cols-2">
                            <input type="hidden" name="po_id" value={po.id} />
                            <div>
                              <label className={labelClass}>Received Qty ({s?.unit ?? ''})</label>
                              <input
                                name="received_quantity"
                                type="number"
                                step="0.001"
                                min="0.001"
                                defaultValue={po.quantity}
                                required
                                className={`mt-1 ${inputClass} py-1.5 text-xs`}
                              />
                            </div>
                            <div>
                              <label className={labelClass}>Invoice Ref</label>
                              <input
                                name="invoice_ref"
                                defaultValue={po.invoice_ref}
                                placeholder="INV-104"
                                className={`mt-1 ${inputClass} py-1.5 text-xs`}
                              />
                            </div>
                            <div>
                              <label className={labelClass}>Final Cost (₹)</label>
                              <input
                                name="total_cost"
                                type="number"
                                step="0.01"
                                min="0"
                                defaultValue={Number(po.total_cost)}
                                className={`mt-1 ${inputClass} py-1.5 text-xs`}
                              />
                            </div>
                            <div>
                              <label className={labelClass}>GST (₹)</label>
                              <input
                                name="gst_amount"
                                type="number"
                                step="0.01"
                                min="0"
                                defaultValue={Number(po.gst_amount ?? 0)}
                                className={`mt-1 ${inputClass} py-1.5 text-xs`}
                              />
                            </div>
                            <button
                              type="submit"
                              className="rounded-lg bg-[#0d2234] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#c52031] sm:col-span-2"
                            >
                              Confirm GRN &amp; Add Stock
                            </button>
                          </form>
                        </details>
                        <form action={cancelPurchaseOrderAction}>
                          <input type="hidden" name="po_id" value={po.id} />
                          <button
                            type="submit"
                            className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11px] font-bold text-red-700 transition hover:bg-red-50"
                          >
                            Cancel Draft
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </section>

        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Recent Wastage Logs</h2>
          <div className="mt-4 divide-y divide-ink/10">
            {wastages.length === 0 ? (
              <p className="text-sm text-ink/55">No wastage logs yet.</p>
            ) : (
              wastages.map((w) => {
                const s = stockMap.get(w.stock_item_id)
                return (
                  <div key={w.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-semibold text-ink">
                        -{w.quantity} {s?.unit ?? ''} {s?.name ?? 'Item'}
                      </p>
                      {w.reason && <p className="text-xs text-ink/55">{w.reason}</p>}
                    </div>
                    <span className="text-[11px] uppercase text-red-700 font-bold">Wasted</span>
                  </div>
                )
              })
            )}
          </div>
        </section>
      </div>
    </>
  )
}
