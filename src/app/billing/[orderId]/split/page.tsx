import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { SplitForm, type SplitOrderItem } from './split-form'

export const metadata: Metadata = { title: 'Split bill' }

export default async function SplitBillPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { orderId } = await params
  const query = await searchParams

  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { data: order } = await session.supabase
    .from('orders')
    .select('id, status')
    .eq('id', orderId)
    .maybeSingle()

  if (!order || order.status !== 'open') redirect('/billing?error=order_missing')

  const { data: items } = await session.supabase
    .from('order_items')
    .select('id, item_name, unit_price, quantity')
    .eq('order_id', orderId)
    .order('created_at')

  return (
    <>
      <div className="mb-5">
        <Link href={`/billing/${orderId}`} className="text-sm font-bold text-ember hover:underline">
          ← Back to full bill
        </Link>
      </div>
      <header className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Billing</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
          Itemized split bill
        </h1>
        <p className="mt-2 text-sm text-ink/65">
          Select exact quantities to generate a separate GST invoice. Remaining items stay open on
          the table.
        </p>
      </header>

      {query.error && (
        <p className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {query.error === 'empty'
            ? 'Select at least 1 item to split.'
            : query.error === 'insufficient_stock'
              ? 'Insufficient inventory stock for a recipe ingredient. Update stock on /inventory first.'
              : query.error === 'forbidden'
                ? 'You do not have permission to split bills for this outlet.'
                : 'Could not generate split bill. Please try again.'}
        </p>
      )}

      <SplitForm orderId={orderId} items={(items ?? []) as SplitOrderItem[]} />
    </>
  )
}
