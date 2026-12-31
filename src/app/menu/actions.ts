'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'

const MENU_PATH = '/menu'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function fail(code: string): never {
  redirect(`${MENU_PATH}?error=${code}`)
}

function done(notice: string): never {
  revalidatePath(MENU_PATH)
  redirect(`${MENU_PATH}?notice=${notice}`)
}

async function requireAdmin() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') fail('forbidden')
  return session.supabase
}

function readName(value: FormDataEntryValue | null, max: number) {
  const name = String(value ?? '').trim()
  return name.length > 0 && name.length <= max ? name : null
}

function readText(value: FormDataEntryValue | null) {
  return String(value ?? '').trim()
}

function readPrice(value: FormDataEntryValue | null) {
  const raw = readText(value)
  if (!raw) return null
  const price = Number(raw)
  if (!Number.isFinite(price) || price < 0 || price > 99999999.99) return null
  return Math.round(price * 100) / 100
}

function writeError(code?: string, duplicate?: string) {
  if (code === '23505') return duplicate ?? 'failed'
  if (code === '42501') return 'forbidden'
  return 'failed'
}

export async function createCategory(formData: FormData) {
  const supabase = await requireAdmin()
  const name = readName(formData.get('name'), 80)
  if (!name) fail('category_name')

  const { error } = await supabase.from('menu_categories').insert({ name })
  if (error) fail(writeError(error.code, 'category_exists'))
  done('category_added')
}

export async function updateCategory(formData: FormData) {
  const supabase = await requireAdmin()
  const id = readText(formData.get('id'))
  const name = readName(formData.get('name'), 80)
  if (!UUID_RE.test(id)) fail('category_missing')
  if (!name) fail('category_name')

  const { data, error } = await supabase
    .from('menu_categories')
    .update({ name })
    .eq('id', id)
    .select('id')
  if (error) fail(writeError(error.code, 'category_exists'))
  if (!data?.length) fail('category_missing')
  done('category_updated')
}

export async function deleteCategory(formData: FormData) {
  const supabase = await requireAdmin()
  const id = readText(formData.get('id'))
  if (!UUID_RE.test(id)) fail('category_missing')

  const { data, error } = await supabase
    .from('menu_categories')
    .delete()
    .eq('id', id)
    .select('id')
  if (error) {
    if (error.code === '23503') fail('category_in_use')
    fail(writeError(error.code))
  }
  if (!data?.length) fail('category_missing')
  done('category_deleted')
}

export async function createItem(formData: FormData) {
  const supabase = await requireAdmin()
  const name = readName(formData.get('name'), 100)
  const categoryId = readText(formData.get('category_id'))
  const price = readPrice(formData.get('price'))
  const available = formData.get('available') === 'true'
  if (!name) fail('item_name')
  if (!UUID_RE.test(categoryId)) fail('item_category')
  if (price === null) fail('item_price')

  const { error } = await supabase
    .from('menu_items')
    .insert({ name, category_id: categoryId, price, available })
  if (error) {
    if (error.code === '23503') fail('item_category')
    if (error.code === '23514') fail('item_price')
    fail(writeError(error.code, 'item_exists'))
  }
  done('item_added')
}

export async function updateItem(formData: FormData) {
  const supabase = await requireAdmin()
  const id = readText(formData.get('id'))
  const name = readName(formData.get('name'), 100)
  const categoryId = readText(formData.get('category_id'))
  const price = readPrice(formData.get('price'))
  const available = formData.get('available') === 'true'
  if (!UUID_RE.test(id)) fail('item_missing')
  if (!name) fail('item_name')
  if (!UUID_RE.test(categoryId)) fail('item_category')
  if (price === null) fail('item_price')

  const { data, error } = await supabase
    .from('menu_items')
    .update({ name, category_id: categoryId, price, available })
    .eq('id', id)
    .select('id')
  if (error) {
    if (error.code === '23503') fail('item_category')
    if (error.code === '23514') fail('item_price')
    fail(writeError(error.code, 'item_exists'))
  }
  if (!data?.length) fail('item_missing')
  done('item_updated')
}

export async function deleteItem(formData: FormData) {
  const supabase = await requireAdmin()
  const id = readText(formData.get('id'))
  if (!UUID_RE.test(id)) fail('item_missing')

  const { data, error } = await supabase
    .from('menu_items')
    .delete()
    .eq('id', id)
    .select('id')
  if (error) fail(writeError(error.code))
  if (!data?.length) fail('item_missing')
  done('item_deleted')
}

export async function toggleOutletMenuAvailability(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') fail('forbidden')

  const menuItemId = readText(formData.get('menu_item_id'))
  const nextAvailable = formData.get('available') === 'true'
  if (!UUID_RE.test(menuItemId)) fail('item_missing')

  const outletCtx = await resolveActiveOutlet(session)
  if (!outletCtx.activeOutletId) fail('failed')

  const { error } = await session.supabase
    .from('outlet_menu_items')
    .upsert({
      outlet_id: outletCtx.activeOutletId,
      menu_item_id: menuItemId,
      available: nextAvailable,
      updated_at: new Date().toISOString(),
    })

  if (error) fail(writeError(error.code))
  revalidatePath(MENU_PATH)
  revalidatePath('/tables')
  revalidatePath('/operations')
  redirect(`${MENU_PATH}?notice=item_updated`)
}
