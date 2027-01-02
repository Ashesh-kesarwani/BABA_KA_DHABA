'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'

const TABLES_PATH = '/tables'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function fail(code: string): never {
  redirect(`${TABLES_PATH}?error=${code}`)
}

function done(notice: string): never {
  revalidatePath(TABLES_PATH)
  redirect(`${TABLES_PATH}?notice=${notice}`)
}

async function requireAdminSession() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') fail('forbidden')
  return session
}

function readText(value: FormDataEntryValue | null) {
  return String(value ?? '').trim()
}

function readTableName(value: FormDataEntryValue | null) {
  const name = readText(value)
  return name.length > 0 && name.length <= 60 ? name : null
}

function tableError(code?: string) {
  if (code === '23505') return 'table_exists'
  if (code === '42501') return 'forbidden'
  if (code === '23503') return 'table_in_use'
  return 'failed'
}

export async function createTable(formData: FormData) {
  const session = await requireAdminSession()
  const name = readTableName(formData.get('name'))
  if (!name) fail('table_name')
  const section = readText(formData.get('section')).slice(0, 40) || 'Main Hall'
  const seatsRaw = Math.floor(Number(formData.get('seats') ?? 4))
  const seats = Number.isFinite(seatsRaw) ? Math.min(30, Math.max(1, seatsRaw)) : 4

  const outletCtx = await resolveActiveOutlet(session)
  let { error } = await session.supabase
    .from('tables')
    .insert(
      outletCtx.activeOutletId
        ? { name, section, seats, outlet_id: outletCtx.activeOutletId }
        : { name, section, seats },
    )
  if (error?.code === '42703') {
    const fb = await session.supabase
      .from('tables')
      .insert(outletCtx.activeOutletId ? { name, outlet_id: outletCtx.activeOutletId } : { name })
    error = fb.error
  }
  if (error) fail(tableError(error.code))
  done('table_added')
}

export async function updateTable(formData: FormData) {
  const { supabase } = await requireAdminSession()
  const id = readText(formData.get('id'))
  const name = readTableName(formData.get('name'))
  if (!UUID_RE.test(id)) fail('table_missing')
  if (!name) fail('table_name')
  const section = readText(formData.get('section')).slice(0, 40) || 'Main Hall'
  const seatsRaw = Math.floor(Number(formData.get('seats') ?? 4))
  const seats = Number.isFinite(seatsRaw) ? Math.min(30, Math.max(1, seatsRaw)) : 4

  let { data, error } = await supabase
    .from('tables')
    .update({ name, section, seats })
    .eq('id', id)
    .select('id')
  if (error?.code === '42703') {
    const fb = await supabase.from('tables').update({ name }).eq('id', id).select('id')
    data = fb.data
    error = fb.error
  }
  if (error) fail(tableError(error.code))
  if (!data?.length) fail('table_missing')
  done('table_updated')
}

export async function deleteTable(formData: FormData) {
  const { supabase } = await requireAdminSession()
  const id = readText(formData.get('id'))
  if (!UUID_RE.test(id)) fail('table_missing')

  const { data, error } = await supabase
    .from('tables')
    .delete()
    .eq('id', id)
    .select('id')
  if (error) fail(tableError(error.code))
  if (!data?.length) fail('table_missing')
  done('table_deleted')
}

type CartLine = {
  menu_item_id: string
  quantity: number
  variant_id?: string
  variant_name?: string
  notes?: string
}

function parseCart(raw: FormDataEntryValue | null): CartLine[] | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(String(raw ?? ''))
  } catch {
    return null
  }
  if (!Array.isArray(parsed) || parsed.length > 200) return null

  const seen = new Set<string>()
  const lines: CartLine[] = []
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') return null
    const item = entry as {
      menu_item_id?: unknown
      quantity?: unknown
      variant_id?: unknown
      variant_name?: unknown
      notes?: unknown
    }
    const id = typeof item.menu_item_id === 'string' ? item.menu_item_id : ''
    const variantId =
      typeof item.variant_id === 'string' && UUID_RE.test(item.variant_id) ? item.variant_id : ''
    const variantName =
      typeof item.variant_name === 'string' ? item.variant_name.trim().slice(0, 40) : ''
    const notes = typeof item.notes === 'string' ? item.notes.trim().slice(0, 200) : ''
    const quantity = typeof item.quantity === 'number' ? item.quantity : NaN
    if (!UUID_RE.test(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 999) return null
    const key = `${id}::${variantName}`
    if (seen.has(key)) return null
    seen.add(key)
    const line: CartLine = { menu_item_id: id, quantity }
    if (variantId) line.variant_id = variantId
    if (variantName) line.variant_name = variantName
    if (notes) line.notes = notes
    lines.push(line)
  }
  return lines
}

export async function saveOrder(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const tableId = readText(formData.get('table_id'))
  if (!UUID_RE.test(tableId)) redirect(`${TABLES_PATH}?error=table_missing`)

  const items = parseCart(formData.get('items'))
  if (!items) redirect(`/tables/${tableId}?error=invalid_items`)

  const { error } = await session.supabase.rpc('save_table_order', {
    p_table_id: tableId,
    p_items: items,
  })

  if (error) {
    const message = error.message ?? ''
    if (error.code === 'P0002' || message.includes('table_not_found')) {
      redirect(`${TABLES_PATH}?error=table_missing`)
    }
    if (error.code === '42501' || message.includes('login_required')) {
      redirect(`/tables/${tableId}?error=forbidden`)
    }
    if (message.includes('item_unavailable')) {
      redirect(`/tables/${tableId}?error=item_unavailable`)
    }
    if (message.includes('invalid_items') || error.code === '22023') {
      redirect(`/tables/${tableId}?error=invalid_items`)
    }
    redirect(`/tables/${tableId}?error=failed`)
  }

  revalidatePath(TABLES_PATH)
  revalidatePath(`/tables/${tableId}`)
  redirect(`/tables/${tableId}?notice=${items.length ? 'saved' : 'cleared'}`)
}

export async function sendToKitchen(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const tableId = readText(formData.get('table_id'))
  if (!UUID_RE.test(tableId)) redirect(`${TABLES_PATH}?error=table_missing`)

  const orderId = readText(formData.get('order_id'))
  if (!UUID_RE.test(orderId)) redirect(`/tables/${tableId}?error=order_missing`)

  const { error } = await session.supabase.rpc('create_kot', {
    p_order_id: orderId,
  })

  if (error) {
    const message = error.message ?? ''
    if (message.includes('nothing_to_send')) {
      redirect(`/tables/${tableId}?error=nothing_to_send`)
    }
    if (message.includes('order_not_open')) {
      redirect(`/tables/${tableId}?error=order_not_open`)
    }
    if (error.code === 'P0002' || message.includes('order_not_found') || message.includes('table_not_found')) {
      redirect(`/tables/${tableId}?error=order_missing`)
    }
    if (error.code === '42501' || message.includes('login_required')) {
      redirect(`/tables/${tableId}?error=forbidden`)
    }
    redirect(`/tables/${tableId}?error=failed`)
  }

  revalidatePath('/kitchen')
  revalidatePath('/tables')
  revalidatePath(`/tables/${tableId}`)
  redirect(`/tables/${tableId}?notice=kot_sent`)
}
