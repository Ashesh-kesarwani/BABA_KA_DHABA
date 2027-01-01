'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'

async function requireStaff() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  return session
}

export async function createReservation(formData: FormData) {
  const session = await requireStaff()
  const { supabase, profile } = session
  const outletCtx = await resolveActiveOutlet(session)
  const guestName = String(formData.get('guest_name') ?? '').trim().slice(0, 80)
  const phone = String(formData.get('phone') ?? '').trim().slice(0, 20)
  const partySize = Math.floor(Number(formData.get('party_size') ?? 0))
  const reservedAtRaw = String(formData.get('reserved_at') ?? '')
  const tableId = String(formData.get('table_id') ?? '').trim() || null
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 200)

  if (!guestName || partySize < 1 || partySize > 50 || !reservedAtRaw || !outletCtx.activeOutletId) {
    redirect('/reservations?error=invalid')
  }

  // Interpret datetime-local input in IST (+05:30).
  const reservedAt = new Date(`${reservedAtRaw}:00+05:30`)
  if (Number.isNaN(reservedAt.getTime())) redirect('/reservations?error=invalid')

  const { error } = await supabase.from('reservations').insert({
    outlet_id: outletCtx.activeOutletId,
    guest_name: guestName,
    phone,
    party_size: partySize,
    reserved_at: reservedAt.toISOString(),
    table_id: tableId,
    notes,
    created_by: profile.id,
  })

  if (error) redirect('/reservations?error=save')
  revalidatePath('/reservations')
  redirect('/reservations?notice=created')
}

export async function updateReservationStatus(formData: FormData) {
  const session = await requireStaff()
  const outletCtx = await resolveActiveOutlet(session)
  const id = String(formData.get('id') ?? '').trim()
  const status = String(formData.get('status') ?? '').trim()
  if (!id || !['booked', 'seated', 'completed', 'cancelled'].includes(status)) {
    redirect('/reservations?error=save')
  }
  let q = session.supabase.from('reservations').update({ status }).eq('id', id)
  if (outletCtx.activeOutletId) q = q.eq('outlet_id', outletCtx.activeOutletId)
  const { error } = await q
  if (error) redirect('/reservations?error=save')
  revalidatePath('/reservations')
  redirect('/reservations?notice=updated')
}

export async function deleteReservation(formData: FormData) {
  const session = await requireStaff()
  const outletCtx = await resolveActiveOutlet(session)
  const id = String(formData.get('id') ?? '').trim()
  if (!id) redirect('/reservations?error=save')
  let q = session.supabase.from('reservations').delete().eq('id', id)
  if (outletCtx.activeOutletId) q = q.eq('outlet_id', outletCtx.activeOutletId)
  const { error } = await q
  if (error) redirect('/reservations?error=save')
  revalidatePath('/reservations')
  redirect('/reservations?notice=deleted')
}
