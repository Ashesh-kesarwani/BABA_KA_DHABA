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

export async function saveItemMeta(formData: FormData) {
  const { supabase } = await requireAdmin()
  const menuItemId = String(formData.get('menu_item_id') ?? '').trim()
  const dietaryType = String(formData.get('dietary_type') ?? 'veg')
  const description = String(formData.get('description') ?? '').trim().slice(0, 300)
  const hsnCode = String(formData.get('hsn_code') ?? '').trim().slice(0, 20)
  const prepRaw = String(formData.get('prep_minutes') ?? '').trim()
  const prepMinutes = prepRaw ? Math.min(240, Math.max(1, Math.floor(Number(prepRaw)))) : null

  if (!menuItemId || !['veg', 'non_veg', 'egg', 'vegan'].includes(dietaryType)) {
    redirect('/menu-extras?error=save')
  }

  const { error } = await supabase.from('menu_item_meta').upsert({
    menu_item_id: menuItemId,
    dietary_type: dietaryType,
    description,
    hsn_code: hsnCode,
    prep_minutes: Number.isFinite(prepMinutes ?? NaN) ? prepMinutes : null,
    updated_at: new Date().toISOString(),
  })
  if (error) redirect('/menu-extras?error=save')

  revalidatePath('/menu-extras')
  redirect('/menu-extras?notice=meta')
}

export async function addVariant(formData: FormData) {
  const { supabase } = await requireAdmin()
  const menuItemId = String(formData.get('menu_item_id') ?? '').trim()
  const name = String(formData.get('name') ?? '').trim().slice(0, 40)
  const price = Math.max(0, Number(formData.get('price') ?? 0))
  if (!menuItemId || !name || !Number.isFinite(price)) redirect('/menu-extras?error=save')

  const { error } = await supabase.from('menu_variants').insert({
    menu_item_id: menuItemId,
    name,
    price,
  })
  if (error) redirect('/menu-extras?error=save')

  revalidatePath('/menu-extras')
  redirect('/menu-extras?notice=variant')
}

export async function deleteVariant(formData: FormData) {
  const { supabase } = await requireAdmin()
  const id = String(formData.get('id') ?? '')
  await supabase.from('menu_variants').delete().eq('id', id)
  revalidatePath('/menu-extras')
  redirect('/menu-extras?notice=deleted')
}

export async function saveItemGstStation(formData: FormData) {
  const { supabase } = await requireAdmin()
  const menuItemId = String(formData.get('menu_item_id') ?? '').trim()
  const station = String(formData.get('station') ?? 'kitchen')
  const gstRaw = String(formData.get('gst_rate') ?? '').trim()
  const gstRate = gstRaw === '' ? null : Math.min(100, Math.max(0, Number(gstRaw)))

  if (!menuItemId || !['kitchen', 'bar', 'dessert', 'bakery'].includes(station)) {
    redirect('/menu-extras?error=save')
  }

  const { error } = await supabase.from('menu_item_gst_stations').upsert({
    menu_item_id: menuItemId,
    station,
    gst_rate: gstRate !== null && Number.isFinite(gstRate) ? gstRate : null,
    updated_at: new Date().toISOString(),
  })
  if (error) redirect('/menu-extras?error=save')

  revalidatePath('/menu-extras')
  revalidatePath('/kitchen')
  revalidatePath('/tables')
  redirect('/menu-extras?notice=meta')
}
