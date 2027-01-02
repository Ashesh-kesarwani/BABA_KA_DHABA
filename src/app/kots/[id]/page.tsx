import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { getStationLabel } from '@/lib/kitchen-stations'
import { PrintButton } from '@/app/bills/[id]/print-button'

export const metadata: Metadata = { title: 'KOT' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Kot = {
  id: string
  kot_number: string
  table_name: string
  order_type?: string | null
  station?: string | null
  status: string
  created_at: string
}

const ORDER_TYPE_LABELS: Record<string, string> = {
  dine_in: 'Dine-In',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
}

type KotItem = {
  item_name: string
  variant_name?: string | null
  notes?: string | null
  quantity: number
}

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

export default async function KotPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { supabase } = session
  let { data: kotData, error: kotError } = await supabase
    .from('kots')
    .select('id, kot_number, table_name, order_type, station, status, created_at')
    .eq('id', id)
    .maybeSingle()
  if (kotError?.code === '42703') {
    const fallback = await supabase
      .from('kots')
      .select('id, kot_number, table_name, order_type, status, created_at')
      .eq('id', id)
      .maybeSingle()
    kotData = fallback.data as typeof kotData
    kotError = fallback.error
  }
  if (kotError || !kotData) notFound()

  const kot = kotData as Kot
  const resolvedOrderType =
    kot.order_type === 'takeaway' || kot.order_type === 'delivery' || kot.order_type === 'dine_in'
      ? kot.order_type
      : kot.table_name.toLowerCase().startsWith('takeaway')
        ? 'takeaway'
        : kot.table_name.toLowerCase().startsWith('delivery')
          ? 'delivery'
          : 'dine_in'
  let { data: itemsData, error: itemsError } = await supabase
    .from('kot_items')
    .select('item_name, variant_name, notes, quantity')
    .eq('kot_id', id)
    .order('created_at')
  if (itemsError?.code === '42703') {
    const fb = await supabase
      .from('kot_items')
      .select('item_name, quantity')
      .eq('kot_id', id)
      .order('created_at')
    itemsData = fb.data as typeof itemsData
  }
  const items = (itemsData ?? []) as KotItem[]
  const totalQty = items.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <div className="min-h-screen bg-cream px-5 py-8 text-ink print:bg-white print:p-0">
      <div className="mx-auto max-w-lg">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/kitchen"
            className="text-sm font-bold text-ember hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ember/30"
          >
            ← Back to Kitchen
          </Link>
          <PrintButton />
        </div>

        <article className="receipt-sheet rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_20px_60px_-35px_rgba(29,26,22,0.45)] sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
          <header className="receipt-header flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-ink/15 pb-5">
            <div>
              <p className="font-serif text-2xl font-semibold tracking-tight">BABA KA DHABA</p>
              <p className="mt-1 text-xs text-ink/60">Kitchen Order Ticket (KOT)</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink/50">
                KOT number
              </p>
              <p className="mt-1 font-mono text-sm font-bold">{kot.kot_number}</p>
            </div>
          </header>

          <section className="receipt-meta grid gap-2 py-5 text-sm sm:grid-cols-2">
            <p>
              <span className="text-ink/60">Order type: </span>
              <span className="font-bold uppercase tracking-wider">{ORDER_TYPE_LABELS[resolvedOrderType] ?? 'Dine-In'}</span>
            </p>
            <p className="sm:text-right">
              <span className="text-ink/60">Station: </span>
              <span className="font-bold uppercase tracking-wider">{getStationLabel(kot.station)}</span>
            </p>
            <p>
              <span className="text-ink/60">Status: </span>
              <span className="font-semibold">
                {kot.status === 'voided' ? 'Voided' : kot.status === 'ready' ? 'Ready' : 'Pending'}
              </span>
            </p>
            <p className="sm:text-right">
              <span className="text-ink/60">Table / Ref: </span>
              <span className="font-semibold">{kot.table_name}</span>
            </p>
            <p className="sm:col-span-2">
              <span className="text-ink/60">Time: </span>
              <span className="font-semibold">
                {dateFormatter.format(new Date(kot.created_at))}
              </span>
            </p>
          </section>

          <div className="overflow-x-auto print:overflow-visible">
            <table className="receipt-table w-full border-collapse text-sm">
              <thead>
                <tr className="border-y border-ink/15 text-left text-[11px] uppercase tracking-wider text-ink/55">
                  <th className="py-2 font-bold">Item</th>
                  <th className="py-2 text-right font-bold">Qty</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={`${item.item_name}-${item.variant_name ?? ''}-${index}`} className="border-b border-dashed border-ink/10">
                    <td className="py-3 pr-3 font-medium">
                      <div>{item.item_name}</div>
                      {item.variant_name && !item.item_name.includes(`(${item.variant_name})`) && (
                        <div className="text-xs font-semibold text-moss">Variant: {item.variant_name}</div>
                      )}
                      {item.notes && (
                        <div className="mt-0.5 text-xs font-semibold text-amber-800">Note: {item.notes}</div>
                      )}
                    </td>
                    <td className="py-3 text-right align-top font-bold">{item.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className="mt-5 flex items-center justify-between border-t border-dashed border-ink/15 pt-4 text-sm">
            <span className="text-ink/60">Total quantity</span>
            <span className="font-bold">{totalQty}</span>
          </footer>
        </article>
      </div>
    </div>
  )
}
