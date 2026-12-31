import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { getOutletMenuAvailabilityMap, resolveActiveOutlet } from '@/lib/outlet'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { MenuScreen } from './menu-screen'
import type { Category, MenuItem } from './types'

export const metadata: Metadata = { title: 'Menu' }

const notices: Record<string, string> = {
  category_added: 'Category added.',
  category_updated: 'Category updated.',
  category_deleted: 'Category deleted.',
  item_added: 'Item added.',
  item_updated: 'Item updated.',
  item_deleted: 'Item deleted.',
}

const errors: Record<string, string> = {
  forbidden: 'Only Admins can modify the menu.',
  category_name: 'Category name must be between 1 and 80 characters.',
  category_exists: 'This category already exists.',
  category_missing: 'Category not found. Please refresh the page.',
  category_in_use: 'This category contains items. Delete or move them first.',
  item_name: 'Item name must be between 1 and 100 characters.',
  item_category: 'Please select a category.',
  item_price: 'Price must be a valid number greater than or equal to 0.',
  item_exists: 'This item already exists in the selected category.',
  item_missing: 'Item not found. Please refresh the page.',
  failed: 'Something went wrong. Please try again.',
}

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')

  const { supabase, profile } = session
  const isAdmin = profile.role === 'admin'
  const canManageRecipes = isAdminOrManagerRole(profile.role)
  const outletCtx = await resolveActiveOutlet(session)
  const [categoriesResult, itemsResult, availMap] = await Promise.all([
    supabase.from('menu_categories').select('id, name').order('name'),
    supabase.from('menu_items').select('id, category_id, name, price, available').order('name'),
    getOutletMenuAvailabilityMap(supabase, outletCtx.activeOutletId),
  ])
  const items = ((itemsResult.data ?? []) as MenuItem[]).map((item) => ({
    ...item,
    outletAvailable: availMap.has(item.id) ? availMap.get(item.id)! : item.available,
  }))
  const query = await searchParams
  const notice = query.notice ? notices[query.notice] ?? null : null
  const error = query.error
    ? errors[query.error] ?? 'Something went wrong. Please try again.'
    : null

  return (
    <MenuScreen
      categories={(categoriesResult.data ?? []) as Category[]}
      items={items}
      isAdmin={isAdmin}
      canManageRecipes={canManageRecipes}
      activeOutletName={outletCtx.activeOutletName}
      hasOutlet={Boolean(outletCtx.activeOutletId)}
      notice={notice}
      error={error}
      title={MESSAGES[lang].menuTitle}
      loadError={Boolean(categoriesResult.error || itemsResult.error)}
    />
  )
}
