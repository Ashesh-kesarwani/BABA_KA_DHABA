import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { PrintButton } from '@/app/bills/[id]/print-button'
import { getSessionProfile } from '@/lib/auth'

export const metadata: Metadata = { title: 'Quick Order GST Bill' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const moneyFmt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const dateFmt = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

type QuickBill = {
  id: string
  bill_number: string
  order_type: string
  customer_name: string
  phone: string
  address: string
  items_summary: string
  subtotal: number
  discount_type?: string
  discount_value?: number
  discount_amount: number
  gst_rate: number
  taxable_amount: number
  cgst_amount: number
  sgst_amount: number
  total: number
  payment_mode: string
  created_at: string
}

type QuickBillItem = {
  id: string
  item_name: string
  quantity: number
  unit_price: number
  line_total: number
  gst_rate: number
}

const rowClass = 'flex items-center justify-between gap-4 text-sm'

export default async function QuickBillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const [{ data, error }, itemsRes] = await Promise.all([
    session.supabase.from('quick_bills').select('*').eq('id', id).maybeSingle(),
    session.supabase
      .from('quick_bill_items')
      .select('id, item_name, quantity, unit_price, line_total, gst_rate')
      .eq('quick_bill_id', id)
      .order('created_at'),
  ])

  if (error || !data) notFound()
  const bill = data as QuickBill
  const items = (itemsRes.data ?? []) as QuickBillItem[]
  const gstRate = Number(bill.gst_rate)
  const halfRate = Number((gstRate / 2).toFixed(2))
  const discountLabel =
    bill.discount_type === 'percent' && Number(bill.discount_value ?? 0) > 0
      ? ` (${Number(Number(bill.discount_value).toFixed(2))}%)`
      : ''

  return (
    <div className="min-h-screen bg-cream px-5 py-8 text-ink print:bg-white print:p-0 print:text-black">
      <div className="mx-auto max-w-2xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link href="/operations" className="text-sm font-bold text-ember transition duration-300 hover:text-ember hover:underline">
            ← Back to Operations
          </Link>
          <PrintButton />
        </div>

        <article className="rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_20px_60px_-35px_rgba(29,26,22,0.45)] sm:p-8 print:max-w-none print:rounded-none print:border-0 print:bg-white print:p-0 print:text-black print:shadow-none">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-ink/20 pb-5 print:border-black/25">
            <div>
              <p className="font-serif text-2xl font-semibold tracking-tight text-ink print:text-black">BABA KA DHABA</p>
              <p className="mt-1 text-xs uppercase tracking-wider text-ink/55 print:text-neutral-600">
                {bill.order_type} Tax Invoice
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink/55 print:text-neutral-500">
                Bill number
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-ember print:text-black">{bill.bill_number}</p>
            </div>
          </header>

          <section className="grid gap-1.5 py-5 text-sm sm:grid-cols-2">
            <p>
              <span className="text-ink/55 print:text-neutral-600">Customer: </span>
              <span className="font-semibold text-ink print:text-black">{bill.customer_name}</span>
            </p>
            <p className="sm:text-right">
              <span className="text-ink/55 print:text-neutral-600">Date: </span>
              <span className="font-semibold text-ink print:text-black">{dateFmt.format(new Date(bill.created_at))}</span>
            </p>
            {bill.phone && (
              <p>
                <span className="text-ink/55 print:text-neutral-600">Phone: </span>
                <span className="text-ink print:text-black">{bill.phone}</span>
              </p>
            )}
            {bill.address && (
              <p className="sm:col-span-2">
                <span className="text-ink/55 print:text-neutral-600">Address: </span>
                <span className="text-ink print:text-black">{bill.address}</span>
              </p>
            )}
          </section>

          {items.length > 0 ? (
            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full min-w-[440px] border-collapse text-sm print:min-w-0">
                <thead>
                  <tr className="border-y border-ink/20 text-left text-[11px] uppercase tracking-wider text-moss print:border-black/25 print:text-neutral-600">
                    <th className="py-2 font-bold">Item</th>
                    <th className="py-2 text-center font-bold">Qty</th>
                    <th className="py-2 text-right font-bold">Rate</th>
                    <th className="py-2 text-right font-bold">GST</th>
                    <th className="py-2 text-right font-bold">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-b border-dashed border-ink/12 print:border-black/15">
                      <td className="py-2.5 pr-3 font-medium text-ink print:text-black">{item.item_name}</td>
                      <td className="py-2.5 text-center">{item.quantity}</td>
                      <td className="py-2.5 text-right">{moneyFmt.format(Number(item.unit_price))}</td>
                      <td className="py-2.5 text-right text-xs text-ink/55 print:text-neutral-600">
                        {Number(Number(item.gst_rate).toFixed(2))}%
                      </td>
                      <td className="py-2.5 text-right font-semibold text-ink print:text-black">
                        {moneyFmt.format(Number(item.line_total))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <section className="rounded-xl border border-ink/10 bg-cream/40 p-4 text-sm print:border-black/15 print:bg-neutral-100">
              <p className="text-xs font-bold uppercase tracking-wider text-ink/55 print:text-neutral-600">Items</p>
              <p className="mt-1 font-medium text-ink print:text-black">{bill.items_summary}</p>
            </section>
          )}

          <section className="ml-auto mt-5 w-full max-w-xs space-y-2">
            <div className={rowClass}>
              <span className="text-ink/55 print:text-neutral-600">Subtotal</span>
              <span className="font-semibold text-ink print:text-black">{moneyFmt.format(Number(bill.subtotal))}</span>
            </div>
            <div className={rowClass}>
              <span className="text-ink/55 print:text-neutral-600">Discount{discountLabel}</span>
              <span className="font-semibold text-ink print:text-black">− {moneyFmt.format(Number(bill.discount_amount))}</span>
            </div>
            <div className={rowClass}>
              <span className="text-ink/55 print:text-neutral-600">Taxable amount</span>
              <span className="font-semibold text-ink print:text-black">{moneyFmt.format(Number(bill.taxable_amount))}</span>
            </div>
            <div className={rowClass}>
              <span className="text-ink/55 print:text-neutral-600">CGST ({halfRate}%)</span>
              <span className="font-semibold text-ink print:text-black">{moneyFmt.format(Number(bill.cgst_amount))}</span>
            </div>
            <div className={rowClass}>
              <span className="text-ink/55 print:text-neutral-600">SGST ({halfRate}%)</span>
              <span className="font-semibold text-ink print:text-black">{moneyFmt.format(Number(bill.sgst_amount))}</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-ink/20 pt-2 text-base font-bold text-ink print:border-black/30 print:text-black">
              <span>Total</span>
              <span className="text-ember print:text-black">{moneyFmt.format(Number(bill.total))}</span>
            </div>
          </section>

          <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-ink/20 pt-4 text-sm print:border-black/25">
            <span className="text-ink/55 print:text-neutral-600">Payment mode</span>
            <span className="rounded-full border border-moss/25 bg-moss/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-moss print:border-black/20 print:bg-neutral-100 print:text-black">
              {bill.payment_mode}
            </span>
          </footer>
        </article>
      </div>
    </div>
  )
}
