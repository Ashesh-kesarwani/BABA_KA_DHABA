import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { VoidControls } from '@/components/void-controls'
import { rejectVoidRequestAction, voidBillAction } from '@/app/billing/actions'
import { linkCustomerToBill } from './actions'
import { PrintButton } from './print-button'
import { SplitCalculator } from './split-calculator'

export const metadata: Metadata = { title: 'Bill' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Bill = {
  id: string
  bill_number: string
  table_name: string
  order_type?: string | null
  status?: string | null
  discount_reason?: string | null
  void_reason?: string | null
  customer_name?: string | null
  phone?: string | null
  address?: string | null
  subtotal: number | string
  discount_type: string
  discount_value: number | string
  discount_amount: number | string
  gst_rate: number | string
  taxable_amount: number | string
  cgst_amount: number | string
  sgst_amount: number | string
  gst_amount: number | string
  packaging_charge?: number | string | null
  delivery_charge?: number | string | null
  service_charge?: number | string | null
  round_off?: number | string | null
  loyalty_redeemed?: number | null
  loyalty_earned?: number | null
  is_complimentary?: boolean | null
  total: number | string
  payment_mode: string
  created_at: string
}

const orderTypeLabels: Record<string, string> = {
  dine_in: 'Dine-In',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
}

type BillItem = {
  item_name: string
  unit_price: number | string
  quantity: number
  line_total: number | string
}

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

const paymentLabels: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
}

function money(value: number | string) {
  return priceFormatter.format(Number(value))
}

function pct(value: number) {
  return String(Number(value.toFixed(2)))
}

const rowClass = 'flex items-center justify-between gap-4 text-sm'

export default async function BillPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ crm?: string; void_notice?: string; void_error?: string }>
}) {
  const { id } = await params
  const query = await searchParams
  if (!UUID_RE.test(id)) notFound()

  const session = await getSessionProfile()
  if (!session) redirect('/login')
  const isPriv = isAdminOrManagerRole(session.profile.role)

  const { supabase } = session
  let { data: billData, error: billError } = await supabase
    .from('bills')
    .select(
      'id, bill_number, table_name, order_type, status, discount_reason, void_reason, customer_name, phone, address, subtotal, discount_type, discount_value, discount_amount, gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, packaging_charge, delivery_charge, service_charge, round_off, loyalty_redeemed, loyalty_earned, is_complimentary, total, payment_mode, created_at',
    )
    .eq('id', id)
    .maybeSingle()
  if (billError?.code === '42703') {
    const fb = await supabase
      .from('bills')
      .select(
        'id, bill_number, table_name, order_type, status, discount_reason, void_reason, customer_name, phone, address, subtotal, discount_type, discount_value, discount_amount, gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total, payment_mode, created_at',
      )
      .eq('id', id)
      .maybeSingle()
    billData = fb.data as typeof billData
    billError = fb.error
  }
  if (billError?.code === '42703') {
    const fallback = await supabase
      .from('bills')
      .select(
        'id, bill_number, table_name, subtotal, discount_type, discount_value, discount_amount, gst_rate, taxable_amount, cgst_amount, sgst_amount, gst_amount, total, payment_mode, created_at',
      )
      .eq('id', id)
      .maybeSingle()
    billData = fallback.data as typeof billData
    billError = fallback.error
  }
  if (billError || !billData) notFound()

  const bill = billData as Bill
  const [{ data: itemsData }, settingsRes] = await Promise.all([
    supabase
      .from('bill_items')
      .select('item_name, unit_price, quantity, line_total')
      .eq('bill_id', id)
      .order('created_at'),
    supabase.from('settings').select('upi_id').eq('id', 1).maybeSingle(),
  ])
  const items = (itemsData ?? []) as BillItem[]
  const upiId = String((settingsRes.error ? '' : (settingsRes.data as { upi_id?: string } | null)?.upi_id) ?? '').trim()

  const packagingCharge = Number(bill.packaging_charge ?? 0)
  const deliveryCharge = Number(bill.delivery_charge ?? 0)
  const serviceCharge = Number(bill.service_charge ?? 0)
  const roundOff = Number(bill.round_off ?? 0)
  const loyaltyRedeemed = Number(bill.loyalty_redeemed ?? 0)
  const loyaltyEarned = Number(bill.loyalty_earned ?? 0)
  const isNc = Boolean(bill.is_complimentary)
  const totalAmount = Number(bill.total ?? 0)

  const waLines = [
    `*BABA KA DHABA*`,
    `Bill: ${bill.bill_number} (${orderTypeLabels[bill.order_type ?? 'dine_in'] ?? 'Dine-In'})`,
    `Table/Ref: ${bill.table_name}`,
    ...items.map((i) => `${i.quantity}x ${i.item_name} — ${money(i.line_total)}`),
    `GST: ${money(bill.gst_amount)}`,
    ...(packagingCharge > 0 ? [`Packaging: ${money(packagingCharge)}`] : []),
    ...(deliveryCharge > 0 ? [`Delivery: ${money(deliveryCharge)}`] : []),
    ...(serviceCharge > 0 ? [`Service Charge: ${money(serviceCharge)}`] : []),
    ...(loyaltyRedeemed > 0 ? [`Loyalty Used: -${money(loyaltyRedeemed)}`] : []),
    `*Total: ${money(totalAmount)}* (${paymentLabels[bill.payment_mode] ?? bill.payment_mode})`,
    ...(loyaltyEarned > 0 ? [`Points Earned: +${loyaltyEarned}`] : []),
    `Thank you for dining with us!`,
  ]
  const rawDigits = String(bill.phone ?? '').replace(/[^0-9]/g, '')
  const waPhone = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits.length >= 11 ? rawDigits : ''
  const waHref = `https://wa.me/${waPhone}?text=${encodeURIComponent(waLines.join('\n'))}`
  const upiUri =
    upiId && totalAmount > 0 && !isNc && bill.status !== 'voided'
      ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent('BABA KA DHABA')}&am=${totalAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(bill.bill_number)}`
      : ''

  const gstRate = Number(bill.gst_rate)
  const halfRate = pct(gstRate / 2)
  const discountPercent =
    bill.discount_type === 'percent' ? ` (${pct(Number(bill.discount_value))}%)` : ''

  return (
    <div className="min-h-screen bg-cream px-5 py-8 text-ink print:bg-white print:p-0">
      <div className="mx-auto max-w-2xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/billing"
            className="text-sm font-bold text-ember hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ember/30"
          >
            ← Back to Billing
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center rounded-lg border border-[#22c55e]/40 bg-[#f0fdf4] px-3.5 py-2 text-xs font-semibold text-[#15803d] transition hover:bg-[#22c55e] hover:text-white"
            >
              WhatsApp Bill ↗
            </a>
            <PrintButton />
          </div>
        </div>

        {query.void_notice && (
          <p role="status" className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 print:hidden">
            {query.void_notice === 'voided'
              ? 'Bill soft-voided and logged in audit trail.'
              : query.void_notice === 'void_requested'
                ? 'Void request submitted for Manager/Admin approval.'
                : 'Void request rejected.'}
          </p>
        )}
        {query.void_error && (
          <p role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 print:hidden">
            {query.void_error === 'pin'
              ? 'Invalid Manager/Admin Override PIN.'
              : query.void_error === 'pin_locked'
                ? 'Override PIN is temporarily locked for 5 minutes after 5 failed attempts.'
                : query.void_error === 'reason'
                  ? 'Reason is required to void a bill.'
                  : 'Could not update void status.'}
          </p>
        )}

        <article className="receipt-sheet rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_20px_60px_-35px_rgba(29,26,22,0.45)] sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
          <header className="receipt-header flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-ink/15 pb-5">
            <div>
              <p className="font-serif text-2xl font-semibold tracking-tight">BABA KA DHABA</p>
              <p className="mt-1 text-xs text-ink/60">
                Restaurant bill
                {bill.status === 'voided' && (
                  <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                    VOIDED
                  </span>
                )}
                {bill.status === 'void_requested' && (
                  <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                    VOID REQUESTED
                  </span>
                )}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink/50">Bill number</p>
              <p className="mt-1 font-mono text-sm font-bold">{bill.bill_number}</p>
            </div>
          </header>

          <section className="receipt-meta grid gap-2 py-5 text-sm sm:grid-cols-2">
            <p>
              <span className="text-ink/60">Order type: </span>
              <span className="font-bold uppercase tracking-wider">
                {orderTypeLabels[bill.order_type ?? 'dine_in'] ?? 'Dine-In'}
              </span>
            </p>
            <p className="sm:text-right">
              <span className="text-ink/60">Date: </span>
              <span className="font-semibold">{dateFormatter.format(new Date(bill.created_at))}</span>
            </p>
            <p>
              <span className="text-ink/60">{bill.order_type && bill.order_type !== 'dine_in' ? 'Customer / Ref: ' : 'Table: '}</span>
              <span className="font-semibold">{bill.table_name}</span>
            </p>
            {bill.phone && (
              <p className="sm:text-right">
                <span className="text-ink/60">Phone: </span>
                <span className="font-semibold">{bill.phone}</span>
              </p>
            )}
            {bill.address && (
              <p className="sm:col-span-2">
                <span className="text-ink/60">Address: </span>
                <span className="font-semibold">{bill.address}</span>
              </p>
            )}
          </section>

          <div className="overflow-x-auto print:overflow-visible">
            <table className="receipt-table w-full min-w-[420px] border-collapse text-sm print:min-w-0">
              <thead>
                <tr className="border-y border-ink/15 text-left text-[11px] uppercase tracking-wider text-ink/55">
                  <th className="py-2 font-bold">Item</th>
                  <th className="py-2 text-center font-bold">Qty</th>
                  <th className="py-2 text-right font-bold">Rate</th>
                  <th className="py-2 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={`${item.item_name}-${index}`} className="border-b border-dashed border-ink/10">
                    <td className="py-2.5 pr-3 font-medium">{item.item_name}</td>
                    <td className="py-2.5 text-center">{item.quantity}</td>
                    <td className="py-2.5 text-right">{money(item.unit_price)}</td>
                    <td className="py-2.5 text-right font-semibold">{money(item.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section className="receipt-totals mt-5 ml-auto w-full max-w-xs space-y-2">
            <div className={rowClass}>
              <span className="text-ink/60">Subtotal</span>
              <span className="font-semibold">{money(bill.subtotal)}</span>
            </div>
            <div className={rowClass}>
              <span className="text-ink/60">Discount{discountPercent}</span>
              <span className="font-semibold">− {money(bill.discount_amount)}</span>
            </div>
            <div className={rowClass}>
              <span className="text-ink/60">Taxable amount</span>
              <span className="font-semibold">{money(bill.taxable_amount)}</span>
            </div>
            <div className={rowClass}>
              <span className="text-ink/60">CGST ({halfRate}%)</span>
              <span className="font-semibold">{money(bill.cgst_amount)}</span>
            </div>
            <div className={rowClass}>
              <span className="text-ink/60">SGST ({halfRate}%)</span>
              <span className="font-semibold">{money(bill.sgst_amount)}</span>
            </div>
            <div className={rowClass}>
              <span className="text-ink/60">GST ({pct(gstRate)}%)</span>
              <span className="font-semibold">{money(bill.gst_amount)}</span>
            </div>
            {packagingCharge > 0 && (
              <div className={rowClass}>
                <span className="text-ink/60">Packaging</span>
                <span className="font-semibold">{money(packagingCharge)}</span>
              </div>
            )}
            {deliveryCharge > 0 && (
              <div className={rowClass}>
                <span className="text-ink/60">Delivery</span>
                <span className="font-semibold">{money(deliveryCharge)}</span>
              </div>
            )}
            {serviceCharge > 0 && (
              <div className={rowClass}>
                <span className="text-ink/60">Service Charge</span>
                <span className="font-semibold">{money(serviceCharge)}</span>
              </div>
            )}
            {roundOff !== 0 && (
              <div className={rowClass}>
                <span className="text-ink/60">Round-Off</span>
                <span className="font-semibold">
                  {roundOff > 0 ? `+ ${money(roundOff)}` : `− ${money(Math.abs(roundOff))}`}
                </span>
              </div>
            )}
            {loyaltyRedeemed > 0 && (
              <div className={rowClass}>
                <span className="text-ink/60">Loyalty Redeemed ({loyaltyRedeemed} pts)</span>
                <span className="font-semibold text-[#c52031]">− {money(loyaltyRedeemed)}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-4 border-t border-ink/20 pt-2 text-base font-bold">
              <span>{isNc ? 'Total (Complimentary / NC)' : 'Total'}</span>
              <span>{money(bill.total)}</span>
            </div>
            {loyaltyEarned > 0 && (
              <p className="text-right text-[11px] font-semibold text-[#c52031]">
                Loyalty earned: +{loyaltyEarned} {loyaltyEarned === 1 ? 'point' : 'points'}
              </p>
            )}
          </section>

          {upiUri && (
            <div className="receipt-upi mt-6 flex items-center justify-between gap-4 rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] p-4 print:border-black/20 print:bg-white">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#09151f]">
                  Scan &amp; Pay via UPI
                </p>
                <p className="mt-0.5 font-mono text-xs text-[#4b5964]">{upiId}</p>
                <a href={upiUri} className="mt-2 inline-block text-xs font-semibold text-[#c52031] hover:underline print:hidden">
                  Open UPI App ({money(totalAmount)}) →
                </a>
              </div>
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=112x112&data=${encodeURIComponent(upiUri)}`}
                alt={`UPI QR for ${money(totalAmount)}`}
                width={112}
                height={112}
                className="h-24 w-24 rounded-lg border border-black/10 bg-white p-1"
              />
            </div>
          )}

          <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-ink/15 pt-4 text-sm">
            <span className="text-ink/60">Payment mode</span>
            <span className="rounded-full bg-cream px-3 py-1 text-xs font-bold uppercase tracking-wider text-ink">
              {paymentLabels[bill.payment_mode] ?? bill.payment_mode}
            </span>
          </footer>
          {(bill.discount_reason || bill.void_reason) && (
            <div className="mt-4 space-y-1 border-t border-dashed border-ink/10 pt-3 text-xs text-ink/65">
              {bill.discount_reason && <p><span className="font-bold">Discount note:</span> {bill.discount_reason}</p>}
              {bill.void_reason && <p><span className="font-bold text-red-700">Void reason:</span> {bill.void_reason}</p>}
            </div>
          )}
        </article>

        {totalAmount > 0 && !isNc && bill.status !== 'voided' && (
          <SplitCalculator
            billNumber={bill.bill_number}
            tableName={bill.table_name}
            total={totalAmount}
            phone={bill.phone}
          />
        )}

        <section className="mt-6 rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-sm print:hidden">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">Audit &amp; Void Control</h2>
              <p className="mt-1 text-xs text-ink/60">
                Financial bills cannot be hard-deleted. Voids are soft-deleted and recorded in /audit.
              </p>
            </div>
            <VoidControls
              entityType="bill"
              entityId={bill.id}
              status={bill.status ?? 'paid'}
              isPriv={isPriv}
              returnTo={`/bills/${bill.id}`}
              voidAction={voidBillAction}
              rejectAction={rejectVoidRequestAction}
            />
          </div>
        </section>

        <section className="mt-6 rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-sm print:hidden">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Link Customer &amp; Award Loyalty Points
          </h2>
          <p className="mt-1 text-xs text-ink/60">
            Awards 1 loyalty point per ₹100 spent and updates visit count inside /crm.
          </p>
          {query.crm === 'saved' && (
            <p className="mt-3 rounded-xl bg-moss/10 px-3 py-2 text-xs font-semibold text-moss">
              Customer linked and loyalty points awarded!
            </p>
          )}
          {query.crm === 'linked' && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
              A customer is already linked to this bill.
            </p>
          )}
          {(query.crm === 'invalid' || query.crm === 'error') && (
            <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              Enter a valid phone number (7+ digits). Make sure supabase/petpooja_advanced.sql is run.
            </p>
          )}
          <form action={linkCustomerToBill} className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <input type="hidden" name="bill_id" value={bill.id} />
            <input
              name="phone"
              required
              placeholder="Customer phone"
              className="min-w-0 flex-1 rounded-xl border border-ink/15 bg-cream/40 px-3 py-2 text-sm"
            />
            <input
              name="name"
              placeholder="Name (optional)"
              className="min-w-0 flex-1 rounded-xl border border-ink/15 bg-cream/40 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-moss px-4 py-2 text-sm font-bold text-white transition hover:bg-ink"
            >
              Link &amp; Award
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
