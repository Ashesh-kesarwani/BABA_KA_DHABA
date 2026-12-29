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

  const { data, error } = await session.supabase
    .from('settings')
    .update({ gst_rate: rounded, updated_at: new Date().toISOString() })
    .eq('id', 1)
    .select('id')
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

  const { data, error } = await session.supabase.rpc('create_bill', {
    p_order_id: orderId,
    p_discount_type: discountType,
    p_discount_value: roundedDiscount,
    p_payment_mode: paymentMode,
  })

  if (error) {
    const message = error.message ?? ''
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
  redirect(`/bills/${data}`)
}
