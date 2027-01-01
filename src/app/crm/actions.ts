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
  const id = String(formData.get('id') ?? '').trim()
  const delta = Math.floor(Number(formData.get('delta') ?? 0))
  if (!id || !Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 100000) {
    redirect('/crm?error=save')
  }

  const { error } = await supabase.rpc('adjust_customer_loyalty', {
    p_customer_id: id,
    p_delta: delta,
  })
  if (error) redirect('/crm?error=save')

  revalidatePath('/crm')
  redirect('/crm?notice=points')
}

export async function deleteFeedback(formData: FormData) {
  const { supabase, profile } = await requireStaff()
  if (profile.role !== 'admin') redirect('/crm?error=forbidden')
  const id = String(formData.get('id') ?? '').trim()
  if (!id) redirect('/crm?error=save')
  const { error } = await supabase.from('customer_feedback').delete().eq('id', id)
  if (error) redirect('/crm?error=save')
  revalidatePath('/crm')
  redirect('/crm?notice=deleted')
}
