'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function requireStaff() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  return session
}

function redirectError(code: string, message?: string): never {
  const params = new URLSearchParams({ error: code })
  if (message) params.set('detail', message.slice(0, 180))
  redirect(`/operations?${params.toString()}`)
}

export async function shiftTable(formData: FormData) {
  const { supabase } = await requireStaff()
  const fromId = String(formData.get('from_table_id') ?? '')
  const toId = String(formData.get('to_table_id') ?? '')
  if (!fromId || !toId || fromId === toId) redirectError('shift-invalid')

  const { error } = await supabase.rpc('shift_table_order', {
    p_from_table_id: fromId,
    p_to_table_id: toId,
  })
  if (error) {
    redirectError(
      error.message.includes('target_occupied') ? 'target-occupied' : 'shift-failed',
      error.message,
    )
  }

  revalidatePath('/operations')
  revalidatePath('/tables')
  redirect('/operations?notice=shifted')
}

export async function createQuickOrder(formData: FormData) {
  const session = await requireStaff()
  const orderType = String(formData.get('order_type') ?? 'takeaway')
  const customerName = String(formData.get('customer_name') ?? '').trim().slice(0, 80)
  const phone = String(formData.get('phone') ?? '').trim().slice(0, 20)
  const address = String(formData.get('address') ?? '').trim().slice(0, 240)
  const discountType = String(formData.get('discount_type') ?? 'amount')
  const rawDiscount = String(formData.get('discount_value') ?? '0').trim()
  const discountValue = Number(rawDiscount)
  const paymentMode = String(formData.get('payment_mode') ?? 'cash')
  const sendKot = formData.get('send_kot') === 'on'
  const itemsRaw = String(formData.get('items_json') ?? '[]')
  const overridePin = String(formData.get('override_pin') ?? '').trim() || null
  const discountReason = String(formData.get('discount_reason') ?? '').trim().slice(0, 240)

  if (!customerName) redirectError('quick-invalid', 'Customer name is required.')
  if (!['takeaway', 'delivery'].includes(orderType)) redirectError('quick-invalid')
  if (!['amount', 'percent'].includes(discountType)) redirectError('quick-discount')
  if (!Number.isFinite(discountValue) || discountValue < 0) redirectError('quick-discount')
  if (!['cash', 'upi', 'card'].includes(paymentMode)) redirectError('quick-invalid')

  let items: { menu_item_id: string; variant_id?: string; variant_name?: string; notes?: string; quantity: number }[] = []
  try {
    const parsed = JSON.parse(itemsRaw)
    if (Array.isArray(parsed)) items = parsed
  } catch {
    redirectError('quick-invalid', 'Invalid items payload.')
  }

  if (items.length === 0) redirectError('quick-empty')

  const outletCtx = await resolveActiveOutlet(session)

  const { error } = await session.supabase.rpc('create_quick_order_unified', {
    p_order_type: orderType,
    p_customer_name: customerName,
    p_phone: phone,
    p_address: address,
    p_discount_type: discountType,
    p_discount_value: Math.round(discountValue * 100) / 100,
    p_payment_mode: paymentMode,
    p_items: items,
    p_send_kot: sendKot,
    p_override_pin: overridePin,
    p_discount_reason: discountReason,
    p_outlet_id: outletCtx.activeOutletId,
  })

  if (error) {
    const msg = error.message ?? ''
    if (msg.includes('discount_override_required')) redirectError('override-required')
    if (msg.includes('pin_locked')) redirectError('pin-locked')
    if (msg.includes('invalid_manager_pin')) {
      await session.supabase.rpc('record_failed_pin_attempt', { p_context: 'quick_order' })
      redirectError('invalid-pin')
    }
    if (msg.includes('reason_required')) redirectError('reason-required')
    if (msg.includes('invalid_discount')) redirectError('quick-discount')
    if (msg.includes('empty_order')) redirectError('quick-empty')
    if (msg.includes('item_unavailable')) redirectError('quick-item-unavailable')
    if (msg.includes('invalid_variant')) redirectError('quick-invalid', 'Selected variant is no longer valid.')
    redirectError('save', msg)
  }

  revalidatePath('/operations')
  revalidatePath('/kitchen')
  revalidatePath('/tables')
  revalidatePath('/billing')
  revalidatePath('/dashboard')
  revalidatePath('/audit')
  redirect(`/operations?notice=${sendKot ? 'quick-created-kot' : 'quick-created'}`)
}

export async function sendQuickKot(formData: FormData) {
  const { supabase } = await requireStaff()
  const orderId = String(formData.get('order_id') ?? '').trim()
  if (!UUID_RE.test(orderId)) redirectError('save', 'Invalid order ID.')

  const { error } = await supabase.rpc('create_kot', {
    p_order_id: orderId,
  })
  if (error) {
    const msg = error.message ?? ''
    if (msg.includes('nothing_to_send')) redirectError('kot-empty')
    redirectError('kot-failed', msg)
  }

  revalidatePath('/operations')
  revalidatePath('/kitchen')
  redirect('/operations?notice=kot-sent')
}

export async function updateQuickOrderStatus(formData: FormData) {
  const { supabase } = await requireStaff()
  const id = String(formData.get('id') ?? '')
  const status = String(formData.get('status') ?? '')
  if (!UUID_RE.test(id) || !['preparing', 'ready', 'completed', 'cancelled'].includes(status)) {
    redirectError('save', 'Invalid status update.')
  }
  const { error } = await supabase.rpc('update_unified_quick_order_status', {
    p_order_id: id,
    p_status: status,
  })
  if (error) {
    if (error.message.includes('void_approval_required')) redirectError('void-approval-required')
    redirectError('save', error.message)
  }
  revalidatePath('/operations')
  revalidatePath('/dashboard')
  revalidatePath('/audit')
  redirect('/operations?notice=updated')
}

export async function updateQrStatus(formData: FormData) {
  const { supabase } = await requireStaff()
  const id = String(formData.get('id') ?? '')
  const status = String(formData.get('status') ?? '')
  if (!UUID_RE.test(id) || !['accepted', 'dismissed'].includes(status)) redirectError('save')

  const { error } = await supabase.from('qr_order_requests').update({ status }).eq('id', id)
  if (error) redirectError('save', error.message)
  revalidatePath('/operations')
  redirect('/operations?notice=qr-updated')
}

export async function mergeTables(formData: FormData) {
  const { supabase } = await requireStaff()
  const fromId = String(formData.get('from_table_id') ?? '')
  const toId = String(formData.get('to_table_id') ?? '')
  if (!fromId || !toId || fromId === toId) redirectError('shift-invalid')

  const { error } = await supabase.rpc('merge_table_orders', {
    p_from_table_id: fromId,
    p_to_table_id: toId,
  })
  if (error) redirectError('merge-failed', error.message)

  revalidatePath('/operations')
  revalidatePath('/tables')
  revalidatePath('/kitchen')
  redirect('/operations?notice=merged')
}

export async function acceptQrToOrder(formData: FormData) {
  const { supabase } = await requireStaff()
  const requestId = String(formData.get('request_id') ?? '')
  if (!UUID_RE.test(requestId)) redirectError('save')

  const { data: orderId, error } = await supabase.rpc('accept_qr_order_to_table', {
    p_request_id: requestId,
  })
  if (error || !orderId) redirectError('qr-accept-failed', error?.message)

  revalidatePath('/operations')
  revalidatePath('/tables')
  revalidatePath('/kitchen')
  redirect('/operations?notice=qr-accepted')
}

export async function generateQuickBill(formData: FormData) {
  const { supabase } = await requireStaff()
  const orderId = String(formData.get('order_id') ?? '')
  const paymentMode = String(formData.get('payment_mode') ?? 'cash')
  const discountType = String(formData.get('discount_type') ?? 'amount')
  const discountValue = Number(String(formData.get('discount_value') ?? '0'))
  if (
    !UUID_RE.test(orderId) ||
    !['cash', 'upi', 'card'].includes(paymentMode) ||
    !['amount', 'percent'].includes(discountType) ||
    !Number.isFinite(discountValue) ||
    discountValue < 0
  ) {
    redirectError('save', 'Invalid bill request.')
  }

  // Calls the exact same create_bill() RPC used for dine-in orders (identical GST + stock deduction).
  const { data: billId, error } = await supabase.rpc('create_bill', {
    p_order_id: orderId,
    p_discount_type: discountType,
    p_discount_value: Math.round(discountValue * 100) / 100,
    p_payment_mode: paymentMode,
  })
  if (error || !billId) {
    const msg = error?.message ?? ''
    if (msg.includes('discount_override_required')) {
      redirect(`/billing/${orderId}?error=discount_override_required`)
    }
    if (msg.includes('insufficient_stock')) redirectError('insufficient-stock')
    if (msg.includes('invalid_discount')) redirectError('quick-discount')
    redirectError('quick-bill-failed', msg)
  }

  revalidatePath('/operations')
  revalidatePath('/billing')
  revalidatePath('/inventory')
  revalidatePath('/reports')
  revalidatePath('/dashboard')
  redirect(`/bills/${billId}`)
}

export async function addTask(formData: FormData) {
  const session = await requireStaff()
  const outletCtx = await resolveActiveOutlet(session)
  const title = String(formData.get('title') ?? '').trim().slice(0, 120)
  const shift = String(formData.get('shift') ?? 'opening')
  const assignedTo = String(formData.get('assigned_to') ?? '').trim().slice(0, 60)
  if (!title || !['opening', 'service', 'closing'].includes(shift)) {
    redirectError('save', 'Task title and shift are required.')
  }
  const { error } = await session.supabase.from('daily_tasks').insert(
    outletCtx.activeOutletId
      ? { title, shift, assigned_to: assignedTo, outlet_id: outletCtx.activeOutletId }
      : { title, shift, assigned_to: assignedTo },
  )
  if (error) redirectError('save', error.message)
  revalidatePath('/operations')
  redirect('/operations?notice=task-added')
}

export async function toggleTask(formData: FormData) {
  const { supabase } = await requireStaff()
  const id = String(formData.get('id') ?? '')
  const completed = formData.get('completed') === 'true'
  const { error } = await supabase.from('daily_tasks').update({ completed: !completed }).eq('id', id)
  if (error) redirectError('save', error.message)
  revalidatePath('/operations')
  redirect('/operations')
}

export async function deleteTask(formData: FormData) {
  const { supabase } = await requireStaff()
  const id = String(formData.get('id') ?? '')
  const { error } = await supabase.from('daily_tasks').delete().eq('id', id)
  if (error) redirectError('save', error.message)
  revalidatePath('/operations')
  redirect('/operations')
}
