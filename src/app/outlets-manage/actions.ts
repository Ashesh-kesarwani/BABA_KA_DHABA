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

export async function addOutlet(formData: FormData) {
  const { supabase } = await requireAdmin()
  const name = String(formData.get('name') ?? '').trim().slice(0, 100)
  const city = String(formData.get('city') ?? '').trim().slice(0, 60)
  const address = String(formData.get('address') ?? '').trim().slice(0, 200)
  const phone = String(formData.get('phone') ?? '').trim().slice(0, 20)
  const gstin = String(formData.get('gstin') ?? '').trim().slice(0, 20)
  if (!name) redirect('/outlets-manage?error=invalid')

  const { error } = await supabase.from('outlets').insert({ name, city, address, phone, gstin })
  if (error) redirect('/outlets-manage?error=save')
  revalidatePath('/outlets-manage')
  redirect('/outlets-manage?notice=saved')
}

export async function toggleOutlet(formData: FormData) {
  const { supabase } = await requireAdmin()
  const id = String(formData.get('id') ?? '').trim()
  const active = formData.get('active') === 'true'
  if (!id) redirect('/outlets-manage?error=invalid')
  const { error } = await supabase.from('outlets').update({ active: !active }).eq('id', id)
  if (error) redirect('/outlets-manage?error=save')
  revalidatePath('/outlets-manage')
  redirect('/outlets-manage?notice=updated')
}

export async function deleteOutlet(formData: FormData) {
  const { supabase } = await requireAdmin()
  const id = String(formData.get('id') ?? '').trim()
  if (!id) redirect('/outlets-manage?error=invalid')
  const { error } = await supabase.from('outlets').delete().eq('id', id)
  if (error) {
    redirect(
      error.code === '23503'
        ? '/outlets-manage?error=in-use'
        : '/outlets-manage?error=save',
    )
  }
  revalidatePath('/outlets-manage')
  redirect('/outlets-manage?notice=deleted')
}
