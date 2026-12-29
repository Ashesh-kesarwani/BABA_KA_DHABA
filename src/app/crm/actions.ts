'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'

async function requireStaff() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  return session
}

export async function saveCustomer(formData: FormData) {
  const { supabase } = await requireStaff()
  const name = String(formData.get('name') ?? '').trim().slice(0, 80)
  const phone = String(formData.get('phone') ?? '').trim().slice(0, 20)
  const email = String(formData.get('email') ?? '').trim().slice(0, 100)
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 200)
  if (!name || phone.length < 7) redirect('/crm?error=invalid')

  const { error } = await supabase
    .from('customers')
    .upsert({ name, phone, email, notes }, { onConflict: 'phone' })

  if (error) redirect('/crm?error=save')
  revalidatePath('/crm')
  redirect('/crm?notice=saved')
}

export async function adjustLoyalty(formData: FormData) {
  const { supabase } = await requireStaff()
  const id = String(formData.get('id') ?? '')
  const current = Number(formData.get('current_points') ?? 0)
  const delta = Math.floor(Number(formData.get('delta') ?? 0))
  if (!id || !Number.isFinite(delta)) redirect('/crm?error=save')

  const nextPoints = Math.max(0, current + delta)
  await supabase.from('customers').update({ loyalty_points: nextPoints }).eq('id', id)
  revalidatePath('/crm')
  redirect('/crm?notice=points')
}

export async function deleteFeedback(formData: FormData) {
  const { supabase, profile } = await requireStaff()
  if (profile.role !== 'admin') redirect('/crm?error=forbidden')
  const id = String(formData.get('id') ?? '')
  await supabase.from('customer_feedback').delete().eq('id', id)
  revalidatePath('/crm')
  redirect('/crm?notice=deleted')
}
