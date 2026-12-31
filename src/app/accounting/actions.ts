'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import {
  isExpenseCategory,
  isExpensePaymentMode,
  isIsoDate,
} from '@/lib/accounting'
import { resolveActiveOutlet } from '@/lib/outlet'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function requireAdminOrManager() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (!isAdminOrManagerRole(session.profile.role)) redirect('/dashboard')
  return session
}

export async function saveExpenseAction(formData: FormData) {
  const session = await requireAdminOrManager()
  const outletCtx = await resolveActiveOutlet(session)

  const rawId = String(formData.get('expense_id') ?? '').trim()
  const expenseId = rawId && UUID_RE.test(rawId) ? rawId : null
  const category = String(formData.get('category') ?? '').trim()
  const amount = Number(String(formData.get('amount') ?? '0'))
  const gstAmount = Number(String(formData.get('gst_amount') ?? '0') || '0')
  const paymentMode = String(formData.get('payment_mode') ?? '').trim()
  const vendorName = String(formData.get('vendor_name') ?? '').trim().slice(0, 100)
  const receiptRef = String(formData.get('receipt_ref') ?? '').trim().slice(0, 60)
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 300)
  const expenseDate = String(formData.get('expense_date') ?? '').trim()

  if (
    !outletCtx.activeOutletId ||
    !isExpenseCategory(category) ||
    !isExpensePaymentMode(paymentMode) ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !Number.isFinite(gstAmount) ||
    gstAmount < 0 ||
    gstAmount > amount ||
    (expenseDate && !isIsoDate(expenseDate))
  ) {
    redirect('/accounting?error=invalid')
  }

  const { error } = await session.supabase.rpc('save_expense', {
    p_expense_id: expenseId,
    p_outlet_id: outletCtx.activeOutletId,
    p_category: category,
    p_amount: Math.round(amount * 100) / 100,
    p_gst_amount: Math.round(gstAmount * 100) / 100,
    p_payment_mode: paymentMode,
    p_vendor_name: vendorName,
    p_receipt_ref: receiptRef,
    p_notes: notes,
    p_expense_date: expenseDate || null,
  })
  if (error) redirect('/accounting?error=save')

  revalidatePath('/accounting')
  revalidatePath('/accounting/gst')
  revalidatePath('/audit')
  redirect(`/accounting?notice=${expenseId ? 'updated' : 'saved'}`)
}

export async function archiveExpenseAction(formData: FormData) {
  const session = await requireAdminOrManager()
  const expenseId = String(formData.get('expense_id') ?? '').trim()
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 200) || 'Archived by Admin/Manager'

  if (!UUID_RE.test(expenseId)) redirect('/accounting?error=invalid')

  const { error } = await session.supabase.rpc('archive_expense', {
    p_expense_id: expenseId,
    p_reason: reason,
  })
  if (error) redirect('/accounting?error=save')

  revalidatePath('/accounting')
  revalidatePath('/accounting/gst')
  revalidatePath('/audit')
  redirect('/accounting?notice=archived')
}
