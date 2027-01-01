'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function submitSplitBill(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const orderId = String(formData.get('order_id') ?? '').trim()
  const paymentMode = String(formData.get('payment_mode') ?? 'cash')
  const itemsRaw = String(formData.get('items_json') ?? '[]')

  if (!UUID_RE.test(orderId)) redirect('/billing?error=order_missing')
  if (!['cash', 'upi', 'card'].includes(paymentMode)) {
    redirect(`/billing/${orderId}/split?error=invalid`)
  }

  let items: { order_item_id: string; quantity: number }[] = []
  try {
    const parsed = JSON.parse(itemsRaw)
    if (Array.isArray(parsed)) items = parsed
  } catch {
    redirect(`/billing/${orderId}/split?error=invalid`)
  }

  if (items.length === 0) redirect(`/billing/${orderId}/split?error=empty`)

  const { data: billId, error } = await session.supabase.rpc('create_split_bill', {
    p_order_id: orderId,
    p_items: items,
    p_payment_mode: paymentMode,
  })

  if (error || typeof billId !== 'string') {
    const msg = error?.message ?? ''
    if (msg.includes('insufficient_stock')) {
      redirect(`/billing/${orderId}/split?error=insufficient_stock`)
    }
    if (error?.code === '42501' || msg.includes('forbidden')) {
      redirect(`/billing/${orderId}/split?error=forbidden`)
    }
    redirect(`/billing/${orderId}/split?error=failed`)
  }

  revalidatePath('/billing')
  revalidatePath('/tables')
  revalidatePath('/operations')
  revalidatePath('/kitchen')
  revalidatePath('/inventory')
  revalidatePath('/reports')
  revalidatePath('/dashboard')
  revalidatePath('/audit')
  redirect(`/bills/${billId}`)
}
