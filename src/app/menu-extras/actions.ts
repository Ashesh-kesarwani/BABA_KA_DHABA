'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { isValidKitchenStation } from '@/lib/kitchen-stations'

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
  const stationRaw = String(formData.get('kitchen_station') ?? '').trim()
  const kitchenStation = stationRaw && isValidKitchenStation(stationRaw) ? stationRaw : null

  if (!menuItemId || !name || !Number.isFinite(price)) redirect('/menu-extras?error=save')

  let { error } = await supabase.from('menu_variants').insert({
    menu_item_id: menuItemId,
    name,
    price,
    kitchen_station: kitchenStation,
  })

  if (error?.code === '42703') {
    const fallback = await supabase.from('menu_variants').insert({
      menu_item_id: menuItemId,
      name,
      price,
    })
    error = fallback.error
  }

  if (error) redirect('/menu-extras?error=save')

  revalidatePath('/menu-extras')
  revalidatePath('/tables')
  revalidatePath('/operations')
  redirect('/menu-extras?notice=variant')
}

export async function updateVariantStation(formData: FormData) {
  const { supabase } = await requireAdmin()
  const id = String(formData.get('id') ?? '').trim()
  const stationRaw = String(formData.get('kitchen_station') ?? '').trim()
  const kitchenStation = stationRaw && isValidKitchenStation(stationRaw) ? stationRaw : null

  if (!id) redirect('/menu-extras?error=save')
  if (stationRaw && !kitchenStation) redirect('/menu-extras?error=save')

  const { error } = await supabase
    .from('menu_variants')
    .update({ kitchen_station: kitchenStation })
    .eq('id', id)
  if (error) redirect('/menu-extras?error=save')

  revalidatePath('/menu-extras')
  revalidatePath('/tables')
  revalidatePath('/operations')
  revalidatePath('/kitchen')
  redirect('/menu-extras?notice=variant-station')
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

  if (!menuItemId || !isValidKitchenStation(station)) {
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
  revalidatePath('/operations')
  redirect('/menu-extras?notice=meta')
}
