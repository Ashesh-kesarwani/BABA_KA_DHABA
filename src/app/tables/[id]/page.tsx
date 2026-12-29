import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { OrderScreen } from './order-screen'
import type { AvailableMenuItem, OrderItem } from '../types'

export const metadata: Metadata = { title: 'Order' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const notices: Record<string, string> = {
  saved: 'Order save ho gaya.',
  cleared: 'Order hata diya gaya, table ab khaali hai.',
  kot_sent: 'KOT kitchen bhej diya gaya.',
}

const errors: Record<string, string> = {
  forbidden: 'Login dobara karein.',
  invalid_items: 'Order items galat hain. Page refresh karke dobara try karein.',
  item_unavailable: 'Koi item abhi available nahi hai. Page refresh karein.',
  table_missing: 'Table nahi mila.',
  order_missing: 'Order nahi mila. Page refresh karke dobara try karein.',
  nothing_to_send: 'Kitchen ke liye koi naya item nahi hai.',
  order_not_open: 'Is order ka bill ban chuka hai ya order open nahi hai.',
  failed: 'Order save nahi hua. Dobara try karein.',
}

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { supabase } = session
  const { data: table } = await supabase
    .from('tables')
    .select('id, name')
    .eq('id', id)
    .maybeSingle()
  if (!table) notFound()

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('id')
    .eq('table_id', id)
    .eq('status', 'open')
    .maybeSingle()

  let initialItems: OrderItem[] = []
  let pendingKotQty = 0
  let itemsError = false
  if (order) {
    const { data, error } = await supabase
      .from('order_items')
      .select('menu_item_id, item_name, unit_price, quantity, sent_quantity')
      .eq('order_id', order.id)
      .order('created_at')
    const savedItems = (data ?? []) as (OrderItem & { sent_quantity: number | null })[]
    initialItems = savedItems.map((item) => ({
      menu_item_id: item.menu_item_id,
      item_name: item.item_name,
      unit_price: item.unit_price,
      quantity: item.quantity,
    }))
    pendingKotQty = savedItems.reduce(
      (sum, item) => sum + Math.max(0, item.quantity - (item.sent_quantity ?? 0)),
      0,
    )
    itemsError = Boolean(error)
  }

  const [itemsResult, categoriesResult] = await Promise.all([
    supabase.from('menu_items').select('id, name, price, category_id').eq('available', true).order('name'),
    supabase.from('menu_categories').select('id, name'),
  ])

  const categoryNames = new Map(
    ((categoriesResult.data ?? []) as { id: string; name: string }[]).map((category) => [
      category.id,
      category.name,
    ]),
  )
  const menuItems: AvailableMenuItem[] = (
    (itemsResult.data ?? []) as { id: string; name: string; price: number | string; category_id: string }[]
  ).map((item) => ({
    id: item.id,
    name: item.name,
    price: item.price,
    category: categoryNames.get(item.category_id) ?? 'Other',
  }))

  const query = await searchParams
  const notice = query.notice ? notices[query.notice] ?? null : null
  const error = query.error
    ? errors[query.error] ?? 'Kuch galat ho gaya. Dobara try karein.'
    : null

  const orderKey = `${order?.id ?? 'draft'}:${initialItems
    .map((item) => `${item.menu_item_id}:${item.quantity}:${item.unit_price}:${item.item_name}`)
    .join('|')}`

  return (
    <OrderScreen
      key={orderKey}
      tableId={(table as { id: string }).id}
      tableName={(table as { name: string }).name}
      initialItems={initialItems}
      hasSavedOrder={Boolean(order)}
      orderId={order ? (order as { id: string }).id : null}
      pendingKotQty={pendingKotQty}
      menuItems={menuItems}
      notice={notice}
      error={error}
      loadError={Boolean(orderError || itemsError || itemsResult.error || categoriesResult.error)}
    />
  )
}
