'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'

export async function saveStock(formData: FormData) {
  const session = await getSessionProfile()
  if (!session || session.profile.role !== 'admin') redirect('/login')

  const outletCtx = await resolveActiveOutlet(session)
  const id = String(formData.get('id') ?? '').trim()
  const unitCostRaw = Number(formData.get('unit_cost') ?? 0)
  const unitCost = Number.isFinite(unitCostRaw) && unitCostRaw >= 0 ? Math.round(unitCostRaw * 100) / 100 : 0
  const data = {
    name: String(formData.get('name') ?? '').trim().slice(0, 100),
    unit: String(formData.get('unit') ?? 'kg'),
    quantity: Math.max(0, Number(formData.get('quantity') ?? 0)),
    low_stock_limit: Math.max(0, Number(formData.get('low_stock_limit') ?? 0)),
    unit_cost: unitCost,
    ...(outletCtx.activeOutletId ? { outlet_id: outletCtx.activeOutletId } : {}),
  }

  if (id) {
    const { error } = await session.supabase.rpc('adjust_stock_item', {
      p_stock_item_id: id,
      p_new_quantity: data.quantity,
      p_reason: 'Updated via Inventory form',
      p_low_stock_limit: data.low_stock_limit,
      p_unit_cost: data.unit_cost,
    })
    if (error) {
      if (error.code === 'PGRST202') {
        const fb = await session.supabase.from('stock_items').update(data).eq('id', id)
        if (fb.error) redirect('/inventory?error=save')
      } else {
        redirect('/inventory?error=save')
      }
    }
    revalidatePath('/inventory')
    revalidatePath('/audit')
    redirect('/inventory?notice=saved')
  }

  let { error } = await session.supabase.from('stock_items').insert(data)

  if (error?.code === '42703') {
    const { unit_cost: _ignored, ...fallback } = data
    const fb = await session.supabase.from('stock_items').insert(fallback)
    error = fb.error
  }

  if (error) redirect('/inventory?error=save')
  revalidatePath('/inventory')
  redirect('/inventory?notice=saved')
}

export async function adjustStockAction(formData: FormData) {
  const session = await getSessionProfile()
  if (!session || !isAdminOrManagerRole(session.profile.role)) redirect('/dashboard')

  const stockItemId = String(formData.get('stock_item_id') ?? '').trim()
  const newQty = Number(formData.get('new_quantity') ?? 0)
  const limitRaw = String(formData.get('low_stock_limit') ?? '').trim()
  const costRaw = String(formData.get('unit_cost') ?? '').trim()
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 200)

  if (!stockItemId || !reason || !Number.isFinite(newQty) || newQty < 0) {
    redirect('/inventory?error=invalid')
  }

  const { error } = await session.supabase.rpc('adjust_stock_item', {
    p_stock_item_id: stockItemId,
    p_new_quantity: newQty,
    p_reason: reason,
    p_low_stock_limit: limitRaw !== '' ? Number(limitRaw) : null,
    p_unit_cost: costRaw !== '' ? Number(costRaw) : null,
  })
  if (error) redirect('/inventory?error=save')

  revalidatePath('/inventory')
  revalidatePath('/audit')
  redirect('/inventory?notice=adjusted')
}

export async function saveRecipe(formData: FormData) {
  const session = await getSessionProfile()
  if (!session || !isAdminOrManagerRole(session.profile.role)) redirect('/login')

  const outletCtx = await resolveActiveOutlet(session)
  const menu_item_id = String(formData.get('menu_item_id'))
  const stock_item_id = String(formData.get('stock_item_id'))
  const quantity = Number(formData.get('quantity'))

  if (!outletCtx.activeOutletId) redirect('/inventory?error=save')
  const { data: st } = await session.supabase
    .from('stock_items')
    .select('unit')
    .eq('id', stock_item_id)
    .maybeSingle()
  if (!st?.unit) redirect('/inventory?error=save')

  const { error } = await session.supabase.rpc('upsert_recipe_ingredient', {
    p_outlet_id: outletCtx.activeOutletId,
    p_menu_item_id: menu_item_id,
    p_variant_id: null,
    p_stock_item_id: stock_item_id,
    p_quantity: quantity,
    p_unit: String(st.unit),
  })
  if (error) redirect(`/inventory/recipe/${stock_item_id}?error=save`)
  revalidatePath(`/inventory/recipe/${stock_item_id}`)
  revalidatePath(`/menu/${menu_item_id}/recipe`)
  redirect(`/inventory/recipe/${stock_item_id}?notice=saved`)
}
