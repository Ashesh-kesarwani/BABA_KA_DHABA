'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'

async function requireAdmin() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') redirect('/dashboard')
  return session
}

export async function addVendor(formData: FormData) {
  const { supabase } = await requireAdmin()
  const name = String(formData.get('name') ?? '').trim().slice(0, 100)
  const phone = String(formData.get('phone') ?? '').trim().slice(0, 20)
  const gstin = String(formData.get('gstin') ?? '').trim().slice(0, 20)
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 200)
  if (!name) redirect('/purchases?error=invalid')

  const { error } = await supabase.from('vendors').insert({ name, phone, gstin, notes })
  if (error) redirect('/purchases?error=save')
  revalidatePath('/purchases')
  redirect('/purchases?notice=vendor')
}

export async function createPurchaseOrder(formData: FormData) {
  const { supabase } = await requireAdmin()
  const vendorId = String(formData.get('vendor_id') ?? '').trim() || null
  const stockItemId = String(formData.get('stock_item_id') ?? '').trim()
  const quantity = Number(formData.get('quantity') ?? 0)
  const totalCost = Math.max(0, Number(formData.get('total_cost') ?? 0))
  const gstAmountRaw = Math.max(0, Number(formData.get('gst_amount') ?? 0))
  const invoiceRef = String(formData.get('invoice_ref') ?? '').trim().slice(0, 60)

  if (!stockItemId || !Number.isFinite(quantity) || quantity <= 0) {
    redirect('/purchases?error=invalid')
  }

  const safeCost = Number.isFinite(totalCost) ? Math.round(totalCost * 100) / 100 : 0
  const safeGst = Number.isFinite(gstAmountRaw)
    ? Math.min(safeCost, Math.round(gstAmountRaw * 100) / 100)
    : 0

  let { error } = await supabase.rpc('record_purchase_order', {
    p_vendor_id: vendorId,
    p_stock_item_id: stockItemId,
    p_quantity: quantity,
    p_total_cost: safeCost,
    p_invoice_ref: invoiceRef,
    p_gst_amount: safeGst,
  })
  if (error?.code === 'PGRST202') {
    const fb = await supabase.rpc('record_purchase_order', {
      p_vendor_id: vendorId,
      p_stock_item_id: stockItemId,
      p_quantity: quantity,
      p_total_cost: safeCost,
      p_invoice_ref: invoiceRef,
    })
    error = fb.error
  }
  if (error) redirect('/purchases?error=save')

  revalidatePath('/purchases')
  revalidatePath('/inventory')
  revalidatePath('/accounting/gst')
  redirect('/purchases?notice=po')
}

export async function logWastage(formData: FormData) {
  const { supabase } = await requireAdmin()
  const stockItemId = String(formData.get('stock_item_id') ?? '').trim()
  const quantity = Number(formData.get('quantity') ?? 0)
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 200)

  if (!stockItemId || !Number.isFinite(quantity) || quantity <= 0) {
    redirect('/purchases?error=invalid')
  }

  const { error } = await supabase.rpc('record_wastage', {
    p_stock_item_id: stockItemId,
    p_quantity: quantity,
    p_reason: reason,
  })
  if (error) {
    redirect(
      error.message.includes('insufficient_stock')
        ? '/purchases?error=stock'
        : '/purchases?error=save',
    )
  }

  revalidatePath('/purchases')
  revalidatePath('/inventory')
  redirect('/purchases?notice=wastage')
}
