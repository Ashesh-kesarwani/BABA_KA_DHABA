'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'

async function requireStaff() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  return session
}

export async function shiftTable(formData: FormData) {
  const { supabase } = await requireStaff()
  const fromId = String(formData.get('from_table_id') ?? '')
  const toId = String(formData.get('to_table_id') ?? '')
  if (!fromId || !toId || fromId === toId) redirect('/operations?error=shift-invalid')

  const { error } = await supabase.rpc('shift_table_order', {
    p_from_table_id: fromId,
    p_to_table_id: toId,
  })
  if (error) {
    redirect(
      error.message.includes('target_occupied')
        ? '/operations?error=target-occupied'
        : '/operations?error=shift-failed',
    )
  }

  revalidatePath('/operations')
  revalidatePath('/tables')
  redirect('/operations?notice=shifted')
}

export async function createQuickOrder(formData: FormData) {
  const { supabase, profile } = await requireStaff()
  const orderType = String(formData.get('order_type') ?? 'takeaway')
  const customerName = String(formData.get('customer_name') ?? '').trim().slice(0, 80)
  const phone = String(formData.get('phone') ?? '').trim().slice(0, 20)
  const address = String(formData.get('address') ?? '').trim().slice(0, 240)
  const itemsSummary = String(formData.get('items_summary') ?? '').trim().slice(0, 1000)
  const totalAmount = Math.max(0, Number(formData.get('total_amount') ?? 0))
  const paymentMode = String(formData.get('payment_mode') ?? 'cash')

  if (!customerName || !itemsSummary) redirect('/operations?error=quick-invalid')
  if (!['takeaway', 'delivery'].includes(orderType)) redirect('/operations?error=quick-invalid')
  if (!['cash', 'upi', 'card'].includes(paymentMode)) redirect('/operations?error=quick-invalid')

  const orderNumber = `${orderType === 'delivery' ? 'DL' : 'TW'}-${Date.now().toString().slice(-6)}`
  const { error } = await supabase.from('quick_orders').insert({
    order_number: orderNumber,
    order_type: orderType,
    customer_name: customerName,
    phone,
    address,
    items_summary: itemsSummary,
    total_amount: Number.isFinite(totalAmount) ? totalAmount : 0,
    payment_mode: paymentMode,
    created_by: profile.id,
  })

  if (error) redirect('/operations?error=save')
  revalidatePath('/operations')
  redirect('/operations?notice=quick-created')
}

export async function updateQuickOrderStatus(formData: FormData) {
  const { supabase } = await requireStaff()
  const id = String(formData.get('id') ?? '')
  const status = String(formData.get('status') ?? '')
  if (!id || !['preparing', 'ready', 'completed', 'cancelled'].includes(status)) {
    redirect('/operations?error=save')
  }
  await supabase.from('quick_orders').update({ status }).eq('id', id)
  revalidatePath('/operations')
  redirect('/operations?notice=updated')
}

export async function updateQrStatus(formData: FormData) {
  const { supabase } = await requireStaff()
  const id = String(formData.get('id') ?? '')
  const status = String(formData.get('status') ?? '')
  if (!id || !['accepted', 'dismissed'].includes(status)) redirect('/operations?error=save')

  await supabase.from('qr_order_requests').update({ status }).eq('id', id)
  revalidatePath('/operations')
  redirect('/operations?notice=qr-updated')
}

export async function mergeTables(formData: FormData) {
  const { supabase } = await requireStaff()
  const fromId = String(formData.get('from_table_id') ?? '')
  const toId = String(formData.get('to_table_id') ?? '')
  if (!fromId || !toId || fromId === toId) redirect('/operations?error=shift-invalid')

  const { error } = await supabase.rpc('merge_table_orders', {
    p_from_table_id: fromId,
    p_to_table_id: toId,
  })
  if (error) redirect('/operations?error=merge-failed')

  revalidatePath('/operations')
  revalidatePath('/tables')
  revalidatePath('/kitchen')
  redirect('/operations?notice=merged')
}

export async function acceptQrToOrder(formData: FormData) {
  const { supabase } = await requireStaff()
  const requestId = String(formData.get('request_id') ?? '')
  if (!requestId) redirect('/operations?error=save')

  const { data: orderId, error } = await supabase.rpc('accept_qr_order_to_table', {
    p_request_id: requestId,
  })
  if (error || !orderId) redirect('/operations?error=qr-accept-failed')

  revalidatePath('/operations')
  revalidatePath('/tables')
  revalidatePath('/kitchen')
  redirect('/operations?notice=qr-accepted')
}

export async function generateQuickBill(formData: FormData) {
  const { supabase } = await requireStaff()
  const quickOrderId = String(formData.get('quick_order_id') ?? '')
  const paymentMode = String(formData.get('payment_mode') ?? 'cash')
  const discountPct = Math.max(0, Math.min(100, Number(formData.get('discount_pct') ?? 0)))
  if (!quickOrderId || !['cash', 'upi', 'card'].includes(paymentMode)) {
    redirect('/operations?error=save')
  }

  const { data: billId, error } = await supabase.rpc('create_quick_bill', {
    p_quick_order_id: quickOrderId,
    p_discount_pct: Number.isFinite(discountPct) ? discountPct : 0,
    p_payment_mode: paymentMode,
  })
  if (error || !billId) redirect('/operations?error=quick-bill-failed')

  revalidatePath('/operations')
  redirect(`/quick-bills/${billId}`)
}

export async function addTask(formData: FormData) {
  const { supabase } = await requireStaff()
  const title = String(formData.get('title') ?? '').trim().slice(0, 120)
  const shift = String(formData.get('shift') ?? 'opening')
  const assignedTo = String(formData.get('assigned_to') ?? '').trim().slice(0, 60)
  if (!title || !['opening', 'service', 'closing'].includes(shift)) {
    redirect('/operations?error=save')
  }
  await supabase.from('daily_tasks').insert({ title, shift, assigned_to: assignedTo })
  revalidatePath('/operations')
  redirect('/operations?notice=task-added')
}

export async function toggleTask(formData: FormData) {
  const { supabase } = await requireStaff()
  const id = String(formData.get('id') ?? '')
  const completed = formData.get('completed') === 'true'
  await supabase.from('daily_tasks').update({ completed: !completed }).eq('id', id)
  revalidatePath('/operations')
  redirect('/operations')
}

export async function deleteTask(formData: FormData) {
  const { supabase } = await requireStaff()
  const id = String(formData.get('id') ?? '')
  await supabase.from('daily_tasks').delete().eq('id', id)
  revalidatePath('/operations')
  redirect('/operations')
}
