'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'

async function requireStaff() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  return session
}

export async function createReservation(formData: FormData) {
  const { supabase, profile } = await requireStaff()
  const guestName = String(formData.get('guest_name') ?? '').trim().slice(0, 80)
  const phone = String(formData.get('phone') ?? '').trim().slice(0, 20)
  const partySize = Math.floor(Number(formData.get('party_size') ?? 0))
  const reservedAtRaw = String(formData.get('reserved_at') ?? '')
  const tableId = String(formData.get('table_id') ?? '').trim() || null
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 200)

  if (!guestName || partySize < 1 || partySize > 50 || !reservedAtRaw) {
    redirect('/reservations?error=invalid')
  }

  // Interpret datetime-local input in IST (+05:30).
  const reservedAt = new Date(`${reservedAtRaw}:00+05:30`)
  if (Number.isNaN(reservedAt.getTime())) redirect('/reservations?error=invalid')

  const { error } = await supabase.from('reservations').insert({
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
  const { supabase } = await requireStaff()
  const id = String(formData.get('id') ?? '')
  const status = String(formData.get('status') ?? '')
  if (!id || !['booked', 'seated', 'completed', 'cancelled'].includes(status)) {
    redirect('/reservations?error=save')
  }
  await supabase.from('reservations').update({ status }).eq('id', id)
  revalidatePath('/reservations')
  redirect('/reservations?notice=updated')
}

export async function deleteReservation(formData: FormData) {
  const { supabase } = await requireStaff()
  const id = String(formData.get('id') ?? '')
  await supabase.from('reservations').delete().eq('id', id)
  revalidatePath('/reservations')
  redirect('/reservations?notice=deleted')
}
