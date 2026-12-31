'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { isStockUnit } from '@/lib/inventory-units'
import { resolveActiveOutlet } from '@/lib/outlet'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function requireManagerOrAdmin() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (!isAdminOrManagerRole(session.profile.role)) redirect('/dashboard')
  return session
}

function recipePath(menuItemId: string, variantId?: string | null, query = '') {
  const base = `/menu/${menuItemId}/recipe`
  const params = new URLSearchParams()
  if (variantId) params.set('variant', variantId)
  if (query) {
    const [k, v] = query.split('=')
    if (k && v) params.set(k, v)
  }
  const qs = params.toString()
  return qs ? `${base}?${qs}` : base
}

export async function saveRecipeIngredient(formData: FormData) {
  const session = await requireManagerOrAdmin()
  const outletCtx = await resolveActiveOutlet(session)

  const menuItemId = String(formData.get('menu_item_id') ?? '').trim()
  const rawVariantId = String(formData.get('variant_id') ?? '').trim()
  const variantId = rawVariantId && UUID_RE.test(rawVariantId) ? rawVariantId : null
  const stockItemId = String(formData.get('stock_item_id') ?? '').trim()
  const quantity = Number(String(formData.get('quantity') ?? '0'))
  const unit = String(formData.get('unit') ?? '').trim()

  if (!UUID_RE.test(menuItemId)) redirect('/menu')
  if (!outletCtx.activeOutletId) redirect(recipePath(menuItemId, variantId, 'error=outlet'))
  if (!UUID_RE.test(stockItemId) || !Number.isFinite(quantity) || quantity <= 0 || !isStockUnit(unit)) {
    redirect(recipePath(menuItemId, variantId, 'error=invalid'))
  }

  const { error } = await session.supabase.rpc('upsert_recipe_ingredient', {
    p_outlet_id: outletCtx.activeOutletId,
    p_menu_item_id: menuItemId,
    p_variant_id: variantId,
    p_stock_item_id: stockItemId,
    p_quantity: Math.round(quantity * 1000) / 1000,
    p_unit: unit,
  })

  if (error) {
    const msg = error.message ?? ''
    if (msg.includes('incompatible_unit')) redirect(recipePath(menuItemId, variantId, 'error=unit'))
    redirect(recipePath(menuItemId, variantId, 'error=save'))
  }

  revalidatePath(`/menu/${menuItemId}/recipe`)
  revalidatePath('/inventory')
  revalidatePath('/audit')
  redirect(recipePath(menuItemId, variantId, 'notice=saved'))
}

export async function removeRecipeIngredient(formData: FormData) {
  const session = await requireManagerOrAdmin()
  const menuItemId = String(formData.get('menu_item_id') ?? '').trim()
  const rawVariantId = String(formData.get('variant_id') ?? '').trim()
  const variantId = rawVariantId && UUID_RE.test(rawVariantId) ? rawVariantId : null
  const recipeId = String(formData.get('recipe_id') ?? '').trim()

  if (!UUID_RE.test(menuItemId) || !UUID_RE.test(recipeId)) {
    redirect(recipePath(menuItemId || 'unknown', variantId, 'error=invalid'))
  }

  const { error } = await session.supabase.rpc('delete_recipe_ingredient', {
    p_recipe_id: recipeId,
  })
  if (error) redirect(recipePath(menuItemId, variantId, 'error=save'))

  revalidatePath(`/menu/${menuItemId}/recipe`)
  revalidatePath('/inventory')
  revalidatePath('/audit')
  redirect(recipePath(menuItemId, variantId, 'notice=deleted'))
}

export async function copyRecipeAction(formData: FormData) {
  const session = await requireManagerOrAdmin()
  const outletCtx = await resolveActiveOutlet(session)

  const menuItemId = String(formData.get('menu_item_id') ?? '').trim()
  const fromRaw = String(formData.get('from_variant_id') ?? '').trim()
  const toRaw = String(formData.get('to_variant_id') ?? '').trim()
  const fromVariantId = fromRaw && UUID_RE.test(fromRaw) ? fromRaw : null
  const toVariantId = toRaw && UUID_RE.test(toRaw) ? toRaw : null
  const multiplier = Number(String(formData.get('multiplier') ?? '1'))

  if (!UUID_RE.test(menuItemId)) redirect('/menu')
  if (!outletCtx.activeOutletId) redirect(recipePath(menuItemId, toVariantId, 'error=outlet'))
  if (!Number.isFinite(multiplier) || multiplier <= 0 || multiplier > 100) {
    redirect(recipePath(menuItemId, toVariantId, 'error=invalid'))
  }

  const { error } = await session.supabase.rpc('copy_recipe', {
    p_outlet_id: outletCtx.activeOutletId,
    p_menu_item_id: menuItemId,
    p_from_variant_id: fromVariantId,
    p_to_variant_id: toVariantId,
    p_multiplier: multiplier,
  })

  if (error) {
    const msg = error.message ?? ''
    if (msg.includes('source_recipe_empty')) redirect(recipePath(menuItemId, toVariantId, 'error=source-empty'))
    if (msg.includes('same_source_target')) redirect(recipePath(menuItemId, toVariantId, 'error=same-copy'))
    redirect(recipePath(menuItemId, toVariantId, 'error=save'))
  }

  revalidatePath(`/menu/${menuItemId}/recipe`)
  revalidatePath('/inventory')
  revalidatePath('/audit')
  redirect(recipePath(menuItemId, toVariantId, 'notice=copied'))
}
