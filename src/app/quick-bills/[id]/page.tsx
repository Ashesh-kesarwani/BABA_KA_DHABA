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
  discount_amount: number
  gst_rate: number
  taxable_amount: number
  cgst_amount: number
  sgst_amount: number
  total: number
  payment_mode: string
  created_at: string
}

export default async function QuickBillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { data, error } = await session.supabase
    .from('quick_bills')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error || !data) notFound()
  const bill = data as QuickBill
  const halfRate = Number((Number(bill.gst_rate) / 2).toFixed(2))

  return (
    <div className="min-h-screen bg-cream px-5 py-8 text-ink print:bg-white print:p-0">
      <div className="mx-auto max-w-xl">
        <div className="mb-5 flex items-center justify-between print:hidden">
          <Link href="/operations" className="text-sm font-bold text-ember hover:underline">
            ← Back to Operations
          </Link>
          <PrintButton />
        </div>

        <article className="rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-md print:rounded-none print:border-0 print:p-0 print:shadow-none sm:p-8">
          <header className="flex items-start justify-between border-b border-dashed border-ink/15 pb-4">
            <div>
              <p className="font-serif text-2xl font-semibold">BABA KA DHABA</p>
              <p className="text-xs uppercase tracking-wider text-ink/60">
                {bill.order_type} Tax Invoice
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase text-ink/50">Bill number</p>
              <p className="font-mono text-sm font-bold">{bill.bill_number}</p>
            </div>
          </header>

          <section className="space-y-1 py-4 text-sm">
            <p><span className="text-ink/60">Customer: </span><strong>{bill.customer_name}</strong></p>
            {bill.phone && <p><span className="text-ink/60">Phone: </span>{bill.phone}</p>}
            {bill.address && <p><span className="text-ink/60">Address: </span>{bill.address}</p>}
            <p><span className="text-ink/60">Date: </span>{dateFmt.format(new Date(bill.created_at))}</p>
          </section>

          <section className="rounded-xl bg-cream/50 p-4 text-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-ink/50">Items</p>
            <p className="mt-1 font-medium text-ink">{bill.items_summary}</p>
          </section>

          <section className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-ink/60">Subtotal</span><span>{moneyFmt.format(Number(bill.subtotal))}</span></div>
            <div className="flex justify-between"><span className="text-ink/60">Discount</span><span>− {moneyFmt.format(Number(bill.discount_amount))}</span></div>
            <div className="flex justify-between"><span className="text-ink/60">Taxable</span><span>{moneyFmt.format(Number(bill.taxable_amount))}</span></div>
            <div className="flex justify-between"><span className="text-ink/60">CGST ({halfRate}%)</span><span>{moneyFmt.format(Number(bill.cgst_amount))}</span></div>
            <div className="flex justify-between"><span className="text-ink/60">SGST ({halfRate}%)</span><span>{moneyFmt.format(Number(bill.sgst_amount))}</span></div>
            <div className="flex justify-between border-t border-ink/20 pt-2 text-base font-bold">
              <span>Total</span>
              <span>{moneyFmt.format(Number(bill.total))}</span>
            </div>
          </section>

          <footer className="mt-5 flex justify-between border-t border-dashed border-ink/15 pt-4 text-sm">
            <span className="text-ink/60">Payment mode</span>
            <span className="rounded-full bg-cream px-3 py-0.5 text-xs font-bold uppercase">
              {bill.payment_mode}
            </span>
          </footer>
        </article>
      </div>
    </div>
  )
}
