import { deleteCategory, deleteItem } from './actions'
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
      <p className="font-serif text-2xl font-semibold">Menu abhi khali hai.</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink/65">
        {isAdmin
          ? 'Upar se pehli category add karein, phir usme items jodein.'
          : 'Admin jab items add karega, wo yahan dikhne lagenge.'}
      </p>
    </div>
  )
}

function ItemCard({
  item,
  categories,
  isAdmin,
}: {
  item: MenuItem
  categories: Category[]
  isAdmin: boolean
}) {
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
              item.available
                ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 ring-1 ring-inset ring-emerald-600/20'
                : 'rounded-full bg-ink/5 px-2.5 py-1 text-[11px] font-bold text-ink/65 ring-1 ring-inset ring-ink/10'
            }
          >
            {item.available ? 'Available: Haan' : 'Available: Nahi'}
          </span>
          {isAdmin && (
            <form action={deleteItem}>
              <input type="hidden" name="id" value={item.id} />
              <button type="submit" className={dangerButtonClass} aria-label={`${item.name} delete karein`}>
                Delete
              </button>
            </form>
          )}
        </div>
      </div>
      {isAdmin && (
        <details className="mt-3 border-t border-dashed border-ink/10 pt-3">
          <summary className={detailsSummaryClass}>Item edit karein</summary>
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
}: {
  category: Category
  categories: Category[]
  items: MenuItem[]
  isAdmin: boolean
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
                aria-label={`${category.name} category delete karein`}
              >
                Delete category
              </button>
            </form>
          ) : (
            <span className="text-[11px] font-medium text-ink/65">
              Category delete karne ke liye pehle items hatayein.
            </span>
          ))}
      </div>
      {isAdmin && (
        <details className="mt-3">
          <summary className={detailsSummaryClass}>Category edit karein</summary>
          <CategoryEditForm category={category} />
        </details>
      )}
      {items.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-ink/15 bg-cream/40 px-4 py-5 text-sm text-ink/65">
          Is category mein abhi koi item nahi hai.
        </p>
      ) : (
        <ul className="mt-5 space-y-3">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} categories={categories} isAdmin={isAdmin} />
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
}: {
  categories: Category[]
  items: MenuItem[]
  isAdmin: boolean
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
        />
      ))}
    </div>
  )
}
