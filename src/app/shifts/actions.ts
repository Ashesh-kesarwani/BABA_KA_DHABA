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

export async function openShiftAction(formData: FormData) {
  const session = await requireStaff()
  const outletCtx = await resolveActiveOutlet(session)
  const openingCash = Math.max(0, Number(formData.get('opening_cash') ?? 0))
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 300)

  if (!outletCtx.activeOutletId || !Number.isFinite(openingCash)) {
    redirect('/shifts?error=invalid')
  }

  const { error } = await session.supabase.rpc('open_shift', {
    p_outlet_id: outletCtx.activeOutletId,
    p_opening_cash: Math.round(openingCash * 100) / 100,
    p_notes: notes,
  })
  if (error) {
    redirect(error.message.includes('shift_already_open') ? '/shifts?error=already' : '/shifts?error=save')
  }

  revalidatePath('/shifts')
  redirect('/shifts?notice=opened')
}

export async function cashDrawerAction(formData: FormData) {
  const session = await requireStaff()
  const shiftId = String(formData.get('shift_id') ?? '').trim()
  const entryType = String(formData.get('entry_type') ?? '').trim()
  const amount = Number(formData.get('amount') ?? 0)
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 200)

  if (
    !UUID_RE.test(shiftId) ||
    (entryType !== 'cash_in' && entryType !== 'cash_out') ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !reason
  ) {
    redirect('/shifts?error=invalid')
  }

  const { error } = await session.supabase.rpc('record_cash_drawer_entry', {
    p_shift_id: shiftId,
    p_entry_type: entryType,
    p_amount: Math.round(amount * 100) / 100,
    p_reason: reason,
  })
  if (error) redirect('/shifts?error=save')

  revalidatePath('/shifts')
  redirect('/shifts?notice=drawer')
}

export async function closeShiftAction(formData: FormData) {
  const session = await requireStaff()
  const shiftId = String(formData.get('shift_id') ?? '').trim()
  const closingCash = Math.max(0, Number(formData.get('closing_cash') ?? 0))
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 300)

  if (!UUID_RE.test(shiftId) || !Number.isFinite(closingCash)) {
    redirect('/shifts?error=invalid')
  }

  const { error } = await session.supabase.rpc('close_shift', {
    p_shift_id: shiftId,
    p_closing_cash: Math.round(closingCash * 100) / 100,
    p_notes: notes,
  })
  if (error) redirect('/shifts?error=save')

  revalidatePath('/shifts')
  redirect('/shifts?notice=closed')
}
