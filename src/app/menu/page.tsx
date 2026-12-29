import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { MenuScreen } from './menu-screen'
import type { Category, MenuItem } from './types'

export const metadata: Metadata = { title: 'Menu' }

const notices: Record<string, string> = {
  category_added: 'Category add ho gayi.',
  category_updated: 'Category update ho gayi.',
  category_deleted: 'Category delete ho gayi.',
  item_added: 'Item add ho gaya.',
  item_updated: 'Item update ho gaya.',
  item_deleted: 'Item delete ho gaya.',
}

const errors: Record<string, string> = {
  forbidden: 'Sirf Admin menu change kar sakta hai.',
  category_name: 'Category ka naam 1 se 80 characters ke beech rakhein.',
  category_exists: 'Yeh category pehle se maujood hai.',
  category_missing: 'Category nahi mili. Page refresh karein.',
  category_in_use: 'Category mein items hain. Pehle items delete ya move karein.',
  item_name: 'Item ka naam 1 se 100 characters ke beech rakhein.',
  item_category: 'Category select karein.',
  item_price: 'Price 0 ya usse zyada valid number hona chahiye.',
  item_exists: 'Is category mein yeh item pehle se hai.',
  item_missing: 'Item nahi mila. Page refresh karein.',
  failed: 'Kuch galat ho gaya. Dobara try karein.',
}

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { supabase, profile } = session
  const isAdmin = profile.role === 'admin'
  const [categoriesResult, itemsResult] = await Promise.all([
    supabase.from('menu_categories').select('id, name').order('name'),
    supabase.from('menu_items').select('id, category_id, name, price, available').order('name'),
  ])
  const query = await searchParams
  const notice = query.notice ? notices[query.notice] ?? null : null
  const error = query.error
    ? errors[query.error] ?? 'Kuch galat ho gaya. Dobara try karein.'
    : null

  return (
    <MenuScreen
      categories={(categoriesResult.data ?? []) as Category[]}
      items={(itemsResult.data ?? []) as MenuItem[]}
      isAdmin={isAdmin}
      notice={notice}
      error={error}
      loadError={Boolean(categoriesResult.error || itemsResult.error)}
    />
  )
}
