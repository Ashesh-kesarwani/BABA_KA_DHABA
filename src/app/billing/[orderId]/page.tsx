import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { BillForm } from '../bill-form'

export const metadata: Metadata = { title: 'Create bill' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const errors: Record<string, string> = {
  forbidden: 'Please sign in again.',
  invalid_discount: 'Discount must be between 0 and subtotal (or 0 to 100%).',
  invalid_payment: 'Payment mode must be Cash, UPI, or Card.',
  empty_order: 'This order has no items.',
  insufficient_stock: 'Insufficient stock. An Admin can update stock on the Inventory page.',
  failed: 'Could not save bill. Please try again.',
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

  const [tableResult, itemsResult, settingsResult, gstOverridesResult] = await Promise.all([
    supabase.from('tables').select('name').eq('id', typedOrder.table_id).maybeSingle(),
    supabase
      .from('order_items')
      .select('menu_item_id, item_name, unit_price, quantity')
      .eq('order_id', orderId)
      .order('created_at'),
    supabase.from('settings').select('gst_rate').eq('id', 1).maybeSingle(),
    supabase.from('menu_item_gst_stations').select('menu_item_id, gst_rate'),
  ])

  const loadError = Boolean(tableResult.error || itemsResult.error || settingsResult.error)
  if (loadError) {
    return (
      <div className="rounded-[1.75rem] border border-red-200 bg-red-50 px-6 py-8 text-sm text-red-700">
        Could not load bill data. Run the Supabase migration and refresh the page.{' '}
        <Link href="/billing" className="font-bold underline">Back to Billing</Link>
      </div>
    )
  }

  const defaultGst = Number((settingsResult.data as { gst_rate: number | string } | null)?.gst_rate ?? 5)
  const overrideMap = new Map<string, number>()
  for (const row of (gstOverridesResult.data ?? []) as { menu_item_id: string; gst_rate: number | null }[]) {
    if (row.gst_rate !== null && Number.isFinite(Number(row.gst_rate))) {
      overrideMap.set(row.menu_item_id, Number(row.gst_rate))
    }
  }

  const items = ((itemsResult.data ?? []) as {
    menu_item_id: string | null
    item_name: string
    unit_price: number | string
    quantity: number
  }[]).map((item) => ({
    item_name: item.item_name,
    unit_price: item.unit_price,
    quantity: item.quantity,
    gst_rate: item.menu_item_id && overrideMap.has(item.menu_item_id)
      ? overrideMap.get(item.menu_item_id)!
      : defaultGst,
  }))
  const query = await searchParams
  const error = query.error
    ? errors[query.error] ?? 'Something went wrong. Please try again.'
    : null

  return (
    <BillForm
      orderId={orderId}
      tableName={(tableResult.data as { name: string } | null)?.name ?? 'Table'}
      items={items}
      gstRate={defaultGst}
      notice={null}
      error={error}
    />
  )
}
