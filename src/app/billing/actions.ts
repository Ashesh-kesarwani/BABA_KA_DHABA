'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'

const BILLING_PATH = '/billing'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function readText(value: FormDataEntryValue | null) {
  return String(value ?? '').trim()
}

export async function updateGstRate(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') redirect(`${BILLING_PATH}?error=forbidden`)

  const raw = readText(formData.get('gst_rate'))
  const rate = Number(raw)
  if (!raw || !Number.isFinite(rate) || rate < 0 || rate > 100) {
    redirect(`${BILLING_PATH}?error=gst_rate`)
  }
  const rounded = Math.round(rate * 100) / 100
  const upiId = readText(formData.get('upi_id')).slice(0, 100)
  const patch: Record<string, unknown> = { gst_rate: rounded, updated_at: new Date().toISOString() }
  if (formData.has('upi_id')) patch.upi_id = upiId

  let { data, error } = await session.supabase
    .from('settings')
    .update(patch)
    .eq('id', 1)
    .select('id')
  if (error?.code === '42703') {
    const fb = await session.supabase
      .from('settings')
      .update({ gst_rate: rounded, updated_at: new Date().toISOString() })
      .eq('id', 1)
      .select('id')
    data = fb.data
    error = fb.error
  }
  if (error) {
    if (error.code === '42501') redirect(`${BILLING_PATH}?error=forbidden`)
    redirect(`${BILLING_PATH}?error=failed`)
  }
  if (!data?.length) redirect(`${BILLING_PATH}?error=failed`)

  revalidatePath(BILLING_PATH)
  redirect(`${BILLING_PATH}?notice=gst_updated`)
}

export async function createBill(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const orderId = readText(formData.get('order_id'))
  if (!UUID_RE.test(orderId)) redirect(`${BILLING_PATH}?error=order_missing`)

  const discountType = readText(formData.get('discount_type'))
  if (discountType !== 'amount' && discountType !== 'percent') {
    redirect(`/billing/${orderId}?error=invalid_discount`)
  }

  const rawDiscount = readText(formData.get('discount_value'))
  const discountValue = Number(rawDiscount)
  if (
    !rawDiscount ||
    !Number.isFinite(discountValue) ||
    discountValue < 0 ||
    discountValue > 999999999999.99
  ) {
    redirect(`/billing/${orderId}?error=invalid_discount`)
  }
  const roundedDiscount = Math.round(discountValue * 100) / 100

  const paymentMode = readText(formData.get('payment_mode'))
  if (paymentMode !== 'cash' && paymentMode !== 'upi' && paymentMode !== 'card') {
    redirect(`/billing/${orderId}?error=invalid_payment`)
  }

  const overridePin = readText(formData.get('override_pin')) || null
  const discountReason = readText(formData.get('discount_reason')).slice(0, 240)
  const packagingCharge = Math.max(0, Number(readText(formData.get('packaging_charge')) || 0))
  const deliveryCharge = Math.max(0, Number(readText(formData.get('delivery_charge')) || 0))
  const serviceCharge = Math.max(0, Number(readText(formData.get('service_charge')) || 0))
  const autoRoundOff = formData.get('auto_round_off') === 'on'
  const customerPhone = readText(formData.get('customer_phone')).slice(0, 20)
  const customerName = readText(formData.get('customer_name')).slice(0, 80)
  const redeemPoints = Math.max(0, Math.floor(Number(readText(formData.get('redeem_points')) || 0)))
  const isComplimentary = formData.get('is_complimentary') === 'on'

  const safeNum = (n: number) => (Number.isFinite(n) ? Math.min(100000, Math.round(n * 100) / 100) : 0)

  let { data, error } = await session.supabase.rpc('create_bill', {
    p_order_id: orderId,
    p_discount_type: discountType,
    p_discount_value: roundedDiscount,
    p_payment_mode: paymentMode,
    p_override_pin: overridePin,
    p_discount_reason: discountReason,
    p_packaging_charge: safeNum(packagingCharge),
    p_delivery_charge: safeNum(deliveryCharge),
    p_service_charge: safeNum(serviceCharge),
    p_auto_round_off: autoRoundOff,
    p_customer_phone: customerPhone,
    p_customer_name: customerName,
    p_redeem_points: Number.isFinite(redeemPoints) ? redeemPoints : 0,
    p_is_complimentary: isComplimentary,
  })

  if (error?.code === 'PGRST202') {
    const fb = await session.supabase.rpc('create_bill', {
      p_order_id: orderId,
      p_discount_type: discountType,
      p_discount_value: roundedDiscount,
      p_payment_mode: paymentMode,
      p_override_pin: overridePin,
      p_discount_reason: discountReason,
    })
    data = fb.data
    error = fb.error
  }

  if (error) {
    const message = error.message ?? ''
    if (message.includes('discount_override_required')) {
      redirect(`/billing/${orderId}?error=discount_override_required`)
    }
    if (message.includes('pin_locked')) {
      redirect(`/billing/${orderId}?error=pin_locked`)
    }
    if (message.includes('invalid_manager_pin')) {
      await session.supabase.rpc('record_failed_pin_attempt', { p_context: 'create_bill' })
      redirect(`/billing/${orderId}?error=invalid_manager_pin`)
    }
    if (message.includes('reason_required')) {
      redirect(`/billing/${orderId}?error=reason_required`)
    }
    if (message.includes('already_billed') || error.code === '23505') {
      redirect(`${BILLING_PATH}?error=already_billed`)
    }
    if (error.code === 'P0002' || message.includes('order_not_found')) {
      redirect(`${BILLING_PATH}?error=order_missing`)
    }
    if (message.includes('empty_order')) {
      redirect(`/billing/${orderId}?error=empty_order`)
    }
    if (message.includes('insufficient_stock')) {
      redirect(`/billing/${orderId}?error=insufficient_stock`)
    }
    if (message.includes('invalid_discount')) {
      redirect(`/billing/${orderId}?error=invalid_discount`)
    }
    if (message.includes('invalid_payment')) {
      redirect(`/billing/${orderId}?error=invalid_payment`)
    }
    if (error.code === '42501' || message.includes('login_required')) {
      redirect(`/billing/${orderId}?error=forbidden`)
    }
    redirect(`/billing/${orderId}?error=failed`)
  }

  if (typeof data !== 'string' || !UUID_RE.test(data)) {
    redirect(`/billing/${orderId}?error=failed`)
  }

  revalidatePath(BILLING_PATH)
  revalidatePath('/tables')
  revalidatePath('/operations')
  revalidatePath('/crm')
  revalidatePath('/inventory')
  revalidatePath('/reports')
  revalidatePath('/accounting')
  revalidatePath('/accounting/gst')
  revalidatePath('/dashboard')
  revalidatePath('/audit')
  redirect(`/bills/${data}`)
}

function safeReturnPath(raw: string, fallback: string) {
  return raw.startsWith('/') && !raw.startsWith('//') ? raw : fallback
}

function withQuery(path: string, key: string, value: string) {
  const sep = path.includes('?') ? '&' : '?'
  return `${path}${sep}${key}=${encodeURIComponent(value)}`
}

export async function voidBillAction(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const billId = readText(formData.get('entity_id'))
  const reason = readText(formData.get('reason')).slice(0, 240)
  const overridePin = readText(formData.get('override_pin')) || null
  const returnTo = safeReturnPath(readText(formData.get('return_to')), `/bills/${billId}`)

  if (!UUID_RE.test(billId)) redirect(withQuery(returnTo, 'void_error', 'invalid'))
  if (!reason) redirect(withQuery(returnTo, 'void_error', 'reason'))

  const { data, error } = await session.supabase.rpc('void_bill', {
    p_bill_id: billId,
    p_reason: reason,
    p_override_pin: overridePin,
  })
  if (error) {
    const msg = error.message ?? ''
    if (msg.includes('pin_locked')) redirect(withQuery(returnTo, 'void_error', 'pin_locked'))
    if (msg.includes('invalid_manager_pin')) {
      await session.supabase.rpc('record_failed_pin_attempt', { p_context: 'void_bill' })
      redirect(withQuery(returnTo, 'void_error', 'pin'))
    }
    if (msg.includes('already_voided')) redirect(withQuery(returnTo, 'void_error', 'already'))
    redirect(withQuery(returnTo, 'void_error', 'failed'))
  }

  revalidatePath('/billing')
  revalidatePath(`/bills/${billId}`)
  revalidatePath('/operations')
  revalidatePath('/kitchen')
  revalidatePath('/inventory')
  revalidatePath('/reports')
  revalidatePath('/dashboard')
  revalidatePath('/audit')
  redirect(withQuery(returnTo, 'void_notice', String(data ?? 'updated')))
}

export async function voidOrderAction(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const orderId = readText(formData.get('entity_id'))
  const reason = readText(formData.get('reason')).slice(0, 240)
  const overridePin = readText(formData.get('override_pin')) || null
  const returnTo = safeReturnPath(readText(formData.get('return_to')), '/operations')

  if (!UUID_RE.test(orderId)) redirect(withQuery(returnTo, 'void_error', 'invalid'))
  if (!reason) redirect(withQuery(returnTo, 'void_error', 'reason'))

  const { data, error } = await session.supabase.rpc('void_order', {
    p_order_id: orderId,
    p_reason: reason,
    p_override_pin: overridePin,
  })
  if (error) {
    const msg = error.message ?? ''
    if (msg.includes('pin_locked')) redirect(withQuery(returnTo, 'void_error', 'pin_locked'))
    if (msg.includes('invalid_manager_pin')) {
      await session.supabase.rpc('record_failed_pin_attempt', { p_context: 'void_order' })
      redirect(withQuery(returnTo, 'void_error', 'pin'))
    }
    if (msg.includes('use_void_bill')) redirect(withQuery(returnTo, 'void_error', 'use_bill'))
    redirect(withQuery(returnTo, 'void_error', 'failed'))
  }

  revalidatePath('/operations')
  revalidatePath('/tables')
  revalidatePath('/kitchen')
  revalidatePath('/dashboard')
  revalidatePath('/audit')
  redirect(withQuery(returnTo, 'void_notice', String(data ?? 'updated')))
}

export async function rejectVoidRequestAction(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const entityType = readText(formData.get('entity_type'))
  const entityId = readText(formData.get('entity_id'))
  const reason = readText(formData.get('reason')).slice(0, 240) || 'Rejected by Admin/Manager'
  const returnTo = safeReturnPath(readText(formData.get('return_to')), '/audit')

  if (!UUID_RE.test(entityId) || (entityType !== 'bill' && entityType !== 'order')) {
    redirect(withQuery(returnTo, 'void_error', 'invalid'))
  }

  const { error } = await session.supabase.rpc('reject_void_request', {
    p_entity_type: entityType,
    p_entity_id: entityId,
    p_reason: reason,
  })
  if (error) redirect(withQuery(returnTo, 'void_error', 'forbidden'))

  revalidatePath('/billing')
  revalidatePath('/operations')
  revalidatePath('/audit')
  redirect(withQuery(returnTo, 'void_notice', 'rejected'))
}

export async function voidKotAction(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const kotId = readText(formData.get('entity_id'))
  const reason = readText(formData.get('reason')).slice(0, 240)
  const overridePin = readText(formData.get('override_pin')) || null
  const returnTo = safeReturnPath(readText(formData.get('return_to')), '/kitchen')

  if (!UUID_RE.test(kotId)) redirect(withQuery(returnTo, 'void_error', 'invalid'))
  if (!reason) redirect(withQuery(returnTo, 'void_error', 'reason'))

  const { error } = await session.supabase.rpc('void_kot', {
    p_kot_id: kotId,
    p_reason: reason,
    p_override_pin: overridePin,
  })
  if (error) {
    const msg = error.message ?? ''
    if (msg.includes('pin_locked')) redirect(withQuery(returnTo, 'void_error', 'pin_locked'))
    if (msg.includes('invalid_manager_pin')) {
      await session.supabase.rpc('record_failed_pin_attempt', { p_context: 'void_kot' })
      redirect(withQuery(returnTo, 'void_error', 'pin'))
    }
    if (msg.includes('approval_required')) redirect(withQuery(returnTo, 'void_error', 'pin_required'))
    redirect(withQuery(returnTo, 'void_error', 'failed'))
  }

  revalidatePath('/kitchen')
  revalidatePath(`/kots/${kotId}`)
  revalidatePath('/audit')
  redirect(withQuery(returnTo, 'void_notice', 'kot_voided'))
}
