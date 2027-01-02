'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function placeQrOrder(formData: FormData) {
  const tableId = String(formData.get('table_id') ?? '').trim()
  const guestName = String(formData.get('guest_name') ?? '').trim().slice(0, 80)
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 300)
  const itemsRaw = String(formData.get('items_json') ?? '[]')

  if (!tableId) redirect('/?error=invalid')

  let items: { menu_item_id: string; variant_id?: string; quantity: number }[] = []
  try {
    const parsed = JSON.parse(itemsRaw)
    if (Array.isArray(parsed)) items = parsed
  } catch {
    redirect(`/order/${tableId}?error=invalid`)
  }

  if (items.length === 0) redirect(`/order/${tableId}?error=empty`)

  const supabase = await createClient()
  const { error } = await supabase.rpc('submit_qr_order', {
    p_table_id: tableId,
    p_guest_name: guestName,
    p_notes: notes,
    p_items: items,
  })

  if (error) redirect(`/order/${tableId}?error=save`)
  redirect(`/order/${tableId}?placed=1`)
}
