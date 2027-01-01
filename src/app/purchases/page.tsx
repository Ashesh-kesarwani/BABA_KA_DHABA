import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SetupNotice } from '@/components/setup-notice'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { cardClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'
import { addVendor, createPurchaseOrder, logWastage } from './actions'

export const metadata: Metadata = { title: 'Vendors, PO & Wastage' }

const NOTICES: Record<string, string> = {
  vendor: 'Supplier / vendor added.',
  po: 'Purchase order recorded and inventory stock increased.',
  wastage: 'Wastage log saved and inventory stock deducted.',
}

const ERRORS: Record<string, string> = {
  invalid: 'Please fill required fields (quantity > 0).',
  stock: 'Wastage quantity exceeds available stock.',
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
  created_at: string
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
          <h2 className="font-serif text-2xl font-semibold text-ink">Purchase Order (Stock-In)</h2>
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
            <button type="submit" disabled={missingSchema} className={`w-full ${primaryButtonClass} disabled:opacity-50`}>
              Record Stock-In
            </button>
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
          <h2 className="font-serif text-2xl font-semibold text-ink">Recent Purchase Orders</h2>
          <div className="mt-4 divide-y divide-ink/10">
            {pos.length === 0 ? (
              <p className="text-sm text-ink/55">No purchase orders recorded yet.</p>
            ) : (
              pos.map((po) => {
                const s = stockMap.get(po.stock_item_id)
                return (
                  <div key={po.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-semibold text-ink">
                        +{po.quantity} {s?.unit ?? ''} {s?.name ?? 'Item'}
                      </p>
                      <p className="text-xs text-ink/55">
                        {po.vendor_id ? vendorMap.get(po.vendor_id) ?? 'Vendor' : 'Direct'}
                        {Number(po.gst_amount ?? 0) > 0 ? ` · GST ₹${Number(po.gst_amount).toFixed(2)}` : ''}
                        {po.invoice_ref ? ` · ${po.invoice_ref}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold text-moss">
                      ₹{Number(po.total_cost).toFixed(2)}
                    </span>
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
