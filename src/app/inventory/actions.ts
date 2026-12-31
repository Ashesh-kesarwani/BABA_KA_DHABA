'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'

export async function saveStock(formData: FormData) {
  const session = await getSessionProfile()
  if (!session || session.profile.role !== 'admin') redirect('/login')

  const outletCtx = await resolveActiveOutlet(session)
  const id = formData.get('id')
  const data = {
    name: String(formData.get('name')),
    unit: String(formData.get('unit')),
    quantity: Number(formData.get('quantity')),
    low_stock_limit: Number(formData.get('low_stock_limit')),
    ...(outletCtx.activeOutletId ? { outlet_id: outletCtx.activeOutletId } : {}),
  }

  if (id) await session.supabase.from('stock_items').update(data).eq('id', id)
  else await session.supabase.from('stock_items').insert(data)

  revalidatePath('/inventory')
  redirect('/inventory?notice=saved')
}

export async function saveRecipe(formData: FormData) {
  const session = await getSessionProfile()
  if (!session || session.profile.role !== 'admin') redirect('/login')

  const menu_item_id = String(formData.get('menu_item_id'))
  const stock_item_id = String(formData.get('stock_item_id'))
  const quantity = Number(formData.get('quantity'))

  await session.supabase
    .from('recipes')
    .upsert({ menu_item_id, stock_item_id, quantity }, { onConflict: 'menu_item_id, stock_item_id' })
  revalidatePath(`/inventory/recipe/${stock_item_id}`)
  redirect(`/inventory/recipe/${stock_item_id}?notice=saved`)
}
