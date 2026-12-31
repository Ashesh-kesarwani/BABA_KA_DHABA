import Link from 'next/link'
import { deleteCategory, deleteItem, toggleOutletMenuAvailability } from './actions'
import { CategoryEditForm, EditItemForm } from './menu-forms'
import { cardClass, dangerButtonClass, detailsSummaryClass } from './styles'
import type { Category, MenuItem } from './types'

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

function formatPrice(value: number | string) {
  const price = Number(value)
  return priceFormatter.format(Number.isFinite(price) ? price : 0)
}

function EmptyMenu({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="rounded-[1.75rem] border border-dashed border-ink/15 bg-white/60 px-6 py-12 text-center">
      <p className="font-serif text-2xl font-semibold">Menu is empty.</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink/65">
        {isAdmin
          ? 'Add your first category above, then add dishes inside it.'
          : 'Items will appear here once an Admin adds them.'}
      </p>
    </div>
  )
}

function ItemCard({
  item,
  categories,
  isAdmin,
  canManageRecipes,
  hasOutlet,
  activeOutletName,
}: {
  item: MenuItem
  categories: Category[]
  isAdmin: boolean
  canManageRecipes?: boolean
  hasOutlet?: boolean
  activeOutletName?: string
}) {
  const outletAvailable = item.outletAvailable ?? item.available
  return (
    <li className="rounded-2xl border border-ink/10 bg-cream/35 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-ink">{item.name}</p>
          <p className="mt-1 text-sm font-bold text-moss">{formatPrice(item.price)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={
              outletAvailable
                ? 'rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 ring-1 ring-inset ring-amber-600/25'
                : 'rounded-full bg-ink/5 px-2.5 py-1 text-[11px] font-bold text-ink/65 ring-1 ring-inset ring-ink/10'
            }
          >
            {hasOutlet && activeOutletName
              ? `${activeOutletName}: ${outletAvailable ? 'In Stock' : 'Out'}`
              : outletAvailable
                ? 'Available: Yes'
                : 'Available: No'}
          </span>
          {isAdmin && hasOutlet && (
            <form action={toggleOutletMenuAvailability}>
              <input type="hidden" name="menu_item_id" value={item.id} />
              <input type="hidden" name="available" value={String(!outletAvailable)} />
              <button
                type="submit"
                className="rounded-xl border border-ink/15 bg-white px-2.5 py-1 text-[11px] font-bold text-ink transition hover:border-ember hover:text-ember"
              >
                {outletAvailable ? 'Pause Here' : 'Enable Here'}
              </button>
            </form>
          )}
          {canManageRecipes && (
            <Link
              href={`/menu/${item.id}/recipe`}
              className="rounded-xl border border-moss/25 bg-moss/10 px-2.5 py-1 text-[11px] font-bold text-moss transition hover:bg-moss hover:text-cream"
            >
              Manage Recipe
            </Link>
          )}
          {isAdmin && (
            <form action={deleteItem}>
              <input type="hidden" name="id" value={item.id} />
              <button type="submit" className={dangerButtonClass} aria-label={`Delete ${item.name}`}>
                Delete
              </button>
            </form>
          )}
        </div>
      </div>
      {isAdmin && (
        <details className="mt-3 border-t border-dashed border-ink/10 pt-3">
          <summary className={detailsSummaryClass}>Edit item</summary>
          <div className="mt-4">
            <EditItemForm categories={categories} item={item} />
          </div>
        </details>
      )}
    </li>
  )
}

function CategoryCard({
  category,
  categories,
  items,
  isAdmin,
  canManageRecipes,
  hasOutlet,
  activeOutletName,
}: {
  category: Category
  categories: Category[]
  items: MenuItem[]
  isAdmin: boolean
  canManageRecipes?: boolean
  hasOutlet?: boolean
  activeOutletName?: string
}) {
  return (
    <section className={cardClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-serif text-2xl font-semibold tracking-tight">{category.name}</h2>
          <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-ink/65">
            {items.length} {items.length === 1 ? 'item' : 'items'}
          </span>
        </div>
        {isAdmin &&
          (items.length === 0 ? (
            <form action={deleteCategory}>
              <input type="hidden" name="id" value={category.id} />
              <button
                type="submit"
                className={dangerButtonClass}
                aria-label={`Delete ${category.name} category`}
              >
                Delete category
              </button>
            </form>
          ) : (
            <span className="text-[11px] font-medium text-ink/65">
              Remove all items first to delete this category.
            </span>
          ))}
      </div>
      {isAdmin && (
        <details className="mt-3">
          <summary className={detailsSummaryClass}>Edit category</summary>
          <CategoryEditForm category={category} />
        </details>
      )}
      {items.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-ink/15 bg-cream/40 px-4 py-5 text-sm text-ink/65">
          No items in this category yet.
        </p>
      ) : (
        <ul className="mt-5 space-y-3">
          {items.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              categories={categories}
              isAdmin={isAdmin}
              canManageRecipes={canManageRecipes}
              hasOutlet={hasOutlet}
              activeOutletName={activeOutletName}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

export function MenuList({
  categories,
  items,
  isAdmin,
  canManageRecipes,
  hasOutlet,
  activeOutletName,
}: {
  categories: Category[]
  items: MenuItem[]
  isAdmin: boolean
  canManageRecipes?: boolean
  hasOutlet?: boolean
  activeOutletName?: string
}) {
  if (categories.length === 0) return <EmptyMenu isAdmin={isAdmin} />

  return (
    <div className="space-y-5">
      {categories.map((category) => (
        <CategoryCard
          key={category.id}
          category={category}
          categories={categories}
          items={items.filter((item) => item.category_id === category.id)}
          isAdmin={isAdmin}
          canManageRecipes={canManageRecipes}
          hasOutlet={hasOutlet}
          activeOutletName={activeOutletName}
        />
      ))}
    </div>
  )
}
