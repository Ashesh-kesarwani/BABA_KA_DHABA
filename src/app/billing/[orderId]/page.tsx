import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { BillForm } from '../bill-form'

export const metadata: Metadata = { title: 'Bill banayein' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const errors: Record<string, string> = {
  forbidden: 'Login dobara karein.',
  invalid_discount: 'Discount 0 se subtotal ke beech rakhein (percent 0 se 100).',
  invalid_payment: 'Payment mode Cash, UPI ya Card hona chahiye.',
  empty_order: 'Is order mein koi item nahi hai.',
  insufficient_stock: 'Stock kam hai. Admin Inventory page mein stock update karein.',
  failed: 'Bill save nahi hua. Dobara try karein.',
}

export default async function NewBillPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { orderId } = await params
  if (!UUID_RE.test(orderId)) redirect('/billing?error=order_missing')

  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { supabase } = session
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('id, table_id, status')
    .eq('id', orderId)
    .maybeSingle()
  if (orderError || !order) redirect('/billing?error=order_missing')

  const typedOrder = order as { id: string; table_id: string; status: string }
  if (typedOrder.status !== 'open') {
    const { data: existingBill } = await supabase
      .from('bills')
      .select('id')
      .eq('order_id', orderId)
      .maybeSingle()
    if (existingBill) redirect(`/bills/${(existingBill as { id: string }).id}`)
    redirect('/billing?error=order_missing')
  }

  const [tableResult, itemsResult, settingsResult] = await Promise.all([
    supabase.from('tables').select('name').eq('id', typedOrder.table_id).maybeSingle(),
    supabase
      .from('order_items')
      .select('item_name, unit_price, quantity')
      .eq('order_id', orderId)
      .order('created_at'),
    supabase.from('settings').select('gst_rate').eq('id', 1).maybeSingle(),
  ])

  const loadError = Boolean(tableResult.error || itemsResult.error || settingsResult.error)
  if (loadError) {
    return (
      <div className="rounded-[1.75rem] border border-red-200 bg-red-50 px-6 py-8 text-sm text-red-700">
        Bill data load nahi hua. Supabase migration run karein aur page refresh karein.{' '}
        <Link href="/billing" className="font-bold underline">Billing par wapas</Link>
      </div>
    )
  }

  const items = (itemsResult.data ?? []) as {
    item_name: string
    unit_price: number | string
    quantity: number
  }[]
  const query = await searchParams
  const error = query.error
    ? errors[query.error] ?? 'Kuch galat ho gaya. Dobara try karein.'
    : null

  return (
    <BillForm
      orderId={orderId}
      tableName={(tableResult.data as { name: string } | null)?.name ?? 'Table'}
      items={items}
      gstRate={Number((settingsResult.data as { gst_rate: number | string } | null)?.gst_rate ?? 5)}
      notice={null}
      error={error}
    />
  )
}
