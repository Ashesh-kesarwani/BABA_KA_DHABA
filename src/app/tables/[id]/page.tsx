import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { getOutletMenuAvailabilityMap, resolveActiveOutlet } from '@/lib/outlet'
import { resolveItemStation } from '@/lib/kitchen-stations'
import { OrderScreen } from './order-screen'
import type { AvailableMenuItem, AvailableMenuVariant, OrderItem } from '../types'

export const metadata: Metadata = { title: 'Order' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const notices: Record<string, string> = {
  saved: 'Order saved.',
  cleared: 'Order cleared. The table is now free.',
  kot_sent: 'KOTs routed to kitchen stations.',
}

const errors: Record<string, string> = {
  forbidden: 'Please sign in again.',
  invalid_items: 'Invalid order items. Refresh the page and try again.',
  item_unavailable: 'An item is currently unavailable at this outlet. Please refresh.',
  table_missing: 'Table not found.',
  order_missing: 'Order not found. Refresh the page and try again.',
  nothing_to_send: 'No new items to send to the kitchen.',
  order_not_open: 'This order is already billed or no longer open.',
  failed: 'Could not save order. Please try again.',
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
  const outletCtx = await resolveActiveOutlet(session)

  let { data: table } = await supabase
    .from('tables')
    .select('id, name, outlet_id')
    .eq('id', id)
    .maybeSingle()

  if (!table) {
    const fb = await supabase.from('tables').select('id, name').eq('id', id).maybeSingle()
    table = fb.data ? { ...fb.data, outlet_id: outletCtx.activeOutletId } : null
  }
  if (!table) notFound()

  const tableOutletId = (table as { outlet_id?: string | null }).outlet_id ?? outletCtx.activeOutletId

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
    const withNotes = await supabase
      .from('order_items')
      .select('menu_item_id, variant_id, variant_name, item_name, notes, unit_price, quantity, sent_quantity')
      .eq('order_id', order.id)
      .order('created_at')

    let rawData: (OrderItem & { sent_quantity: number | null })[] = []
    if (withNotes.error?.code === '42703') {
      const fallback = await supabase
        .from('order_items')
        .select('menu_item_id, variant_name, item_name, unit_price, quantity, sent_quantity')
        .eq('order_id', order.id)
        .order('created_at')
      rawData = (fallback.data ?? []) as (OrderItem & { sent_quantity: number | null })[]
      itemsError = Boolean(fallback.error)
    } else {
      rawData = (withNotes.data ?? []) as (OrderItem & { sent_quantity: number | null })[]
      itemsError = Boolean(withNotes.error)
    }

    initialItems = rawData.map((item) => ({
      menu_item_id: item.menu_item_id,
      variant_id: item.variant_id ?? '',
      variant_name: item.variant_name ?? '',
      item_name: item.item_name,
      notes: item.notes ?? '',
      unit_price: item.unit_price,
      quantity: item.quantity,
    }))
    pendingKotQty = rawData.reduce(
      (sum, item) => sum + Math.max(0, item.quantity - (item.sent_quantity ?? 0)),
      0,
    )
  }

  const [itemsResult, categoriesResult, metaResult, variantsWithStation, stationsResult, availMap] =
    await Promise.all([
      supabase.from('menu_items').select('id, name, price, category_id, available').order('name'),
      supabase.from('menu_categories').select('id, name'),
      supabase.from('menu_item_meta').select('menu_item_id, dietary_type'),
      supabase.from('menu_variants').select('id, menu_item_id, name, price, kitchen_station').order('price'),
      supabase.from('menu_item_gst_stations').select('menu_item_id, station'),
      getOutletMenuAvailabilityMap(supabase, tableOutletId),
    ])

  let variantRows = (variantsWithStation.data ?? []) as (AvailableMenuVariant & { menu_item_id: string })[]
  if (variantsWithStation.error?.code === '42703') {
    const fb = await supabase.from('menu_variants').select('id, menu_item_id, name, price').order('price')
    variantRows = (fb.data ?? []) as (AvailableMenuVariant & { menu_item_id: string })[]
  }

  const categoryNames = new Map(
    ((categoriesResult.data ?? []) as { id: string; name: string }[]).map((category) => [
      category.id,
      category.name,
    ]),
  )
  const metaMap = new Map(
    ((metaResult.data ?? []) as { menu_item_id: string; dietary_type: string }[]).map((m) => [
      m.menu_item_id,
      m.dietary_type,
    ]),
  )
  const stationMap = new Map(
    ((stationsResult.data ?? []) as { menu_item_id: string; station: string }[]).map((s) => [
      s.menu_item_id,
      s.station,
    ]),
  )
  const variantMap = new Map<string, AvailableMenuVariant[]>()
  for (const v of variantRows) {
    const parentStation = stationMap.get(v.menu_item_id)
    const arr = variantMap.get(v.menu_item_id) ?? []
    arr.push({
      id: v.id,
      name: v.name,
      price: Number(v.price),
      kitchen_station: resolveItemStation(v.kitchen_station, parentStation),
    })
    variantMap.set(v.menu_item_id, arr)
  }

  const menuItems: AvailableMenuItem[] = (
    (itemsResult.data ?? []) as {
      id: string
      name: string
      price: number | string
      category_id: string
      available: boolean
    }[]
  )
    .filter((item) => (availMap.has(item.id) ? availMap.get(item.id)! : item.available))
    .map((item) => ({
      id: item.id,
      name: item.name,
      price: item.price,
      category: categoryNames.get(item.category_id) ?? 'Other',
      dietary_type: metaMap.get(item.id),
      station: stationMap.get(item.id) ?? 'kitchen',
      variants: variantMap.get(item.id),
    }))

  const query = await searchParams
  const notice = query.notice ? notices[query.notice] ?? null : null
  const error = query.error
    ? errors[query.error] ?? 'Something went wrong. Please try again.'
    : null

  const orderKey = `${order?.id ?? 'draft'}:${initialItems
    .map((item) => `${item.menu_item_id}:${item.variant_name ?? ''}:${item.quantity}:${item.notes ?? ''}:${item.unit_price}:${item.item_name}`)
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
