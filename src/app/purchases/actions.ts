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

export async function saveDraftPurchaseOrder(formData: FormData) {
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

  const { error } = await supabase.rpc('create_draft_purchase_order', {
    p_vendor_id: vendorId,
    p_stock_item_id: stockItemId,
    p_quantity: quantity,
    p_total_cost: safeCost,
    p_invoice_ref: invoiceRef,
    p_gst_amount: safeGst,
  })
  if (error) {
    redirect(error.code === 'PGRST202' ? '/purchases?error=migration' : '/purchases?error=save')
  }

  revalidatePath('/purchases')
  redirect('/purchases?notice=draft')
}

export async function receivePurchaseOrderAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const poId = String(formData.get('po_id') ?? '').trim()
  const qtyRaw = String(formData.get('received_quantity') ?? '').trim()
  const costRaw = String(formData.get('total_cost') ?? '').trim()
  const gstRaw = String(formData.get('gst_amount') ?? '').trim()
  const invoiceRef = String(formData.get('invoice_ref') ?? '').trim().slice(0, 60)

  const qty = qtyRaw === '' ? null : Number(qtyRaw)
  const cost = costRaw === '' ? null : Math.max(0, Number(costRaw))
  const gst = gstRaw === '' ? null : Math.max(0, Number(gstRaw))

  if (!poId || (qty !== null && (!Number.isFinite(qty) || qty <= 0))) {
    redirect('/purchases?error=invalid')
  }

  const { error } = await supabase.rpc('receive_purchase_order', {
    p_po_id: poId,
    p_received_quantity: qty,
    p_invoice_ref: invoiceRef || null,
    p_total_cost: cost !== null && Number.isFinite(cost) ? Math.round(cost * 100) / 100 : null,
    p_gst_amount: gst !== null && Number.isFinite(gst) ? Math.round(gst * 100) / 100 : null,
  })
  if (error) {
    redirect(error.code === 'PGRST202' ? '/purchases?error=migration' : '/purchases?error=save')
  }

  revalidatePath('/purchases')
  revalidatePath('/inventory')
  revalidatePath('/accounting/gst')
  redirect('/purchases?notice=grn')
}

export async function cancelPurchaseOrderAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const poId = String(formData.get('po_id') ?? '').trim()
  if (!poId) redirect('/purchases?error=invalid')

  const { error } = await supabase.rpc('cancel_purchase_order', { p_po_id: poId })
  if (error) {
    redirect(error.code === 'PGRST202' ? '/purchases?error=migration' : '/purchases?error=save')
  }

  revalidatePath('/purchases')
  redirect('/purchases?notice=cancelled')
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
