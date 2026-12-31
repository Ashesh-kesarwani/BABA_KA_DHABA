import { AddCategoryForm, AddItemForm } from './menu-forms'
import { MenuList } from './menu-list'
import { cardClass } from './styles'
import type { Category, MenuItem } from './types'

type MenuScreenProps = {
  categories: Category[]
  items: MenuItem[]
  isAdmin: boolean
  canManageRecipes?: boolean
  activeOutletName?: string
  hasOutlet?: boolean
  notice: string | null
  error: string | null
  loadError: boolean
  title?: string
}

const successClass =
  'mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900'
const errorClass =
  'mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700'

export function MenuScreen({
  categories,
  items,
  isAdmin,
  canManageRecipes,
  activeOutletName,
  hasOutlet,
  notice,
  error,
  loadError,
  title = 'Menu management',
}: MenuScreenProps) {
  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Menu{activeOutletName ? ` · ${activeOutletName}` : ''}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            {title}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/65">
            {isAdmin
              ? 'Add, edit, or delete menu categories and items.'
              : 'You can view the menu. Only Admins can make changes.'}
          </p>
        </div>
        <span
          className={
            isAdmin
              ? 'rounded-full bg-moss px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-cream'
              : 'rounded-full border border-ink/15 bg-white/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink/65'
          }
        >
          {isAdmin ? 'Admin access' : 'Read-only access'}
        </span>
      </header>

      {loadError ? (
        <p role="alert" className={errorClass}>
          Could not load menu. Run the menu SQL migration in Supabase and refresh the page.
        </p>
      ) : (
        <>
          {notice && <p role="status" className={successClass}>{notice}</p>}
          {error && <p role="alert" className={errorClass}>{error}</p>}

          {isAdmin && (
            <div className="mb-8 grid gap-5 lg:grid-cols-2">
              <section className={cardClass}>
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ember/10 text-sm font-bold text-ember">
                    1
                  </span>
                  <div>
                    <h2 className="font-serif text-xl font-semibold">Add category</h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink/65">
                      Create a menu group such as Starters or Desserts.
                    </p>
                  </div>
                </div>
                <div className="mt-5">
                  <AddCategoryForm />
                </div>
              </section>

              <section className={cardClass}>
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ember/10 text-sm font-bold text-ember">
                    2
                  </span>
                  <div>
                    <h2 className="font-serif text-xl font-semibold">Add item</h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink/65">
                      Enter the dish name, category, price, and availability.
                    </p>
                  </div>
                </div>
                <div className="mt-5">
                  {categories.length === 0 ? (
                    <p className="rounded-xl bg-cream/70 px-4 py-3 text-sm text-ink/65">
                      Add a category first before adding menu items.
                    </p>
                  ) : (
                    <AddItemForm categories={categories} />
                  )}
                </div>
              </section>
            </div>
          )}

          <MenuList
            categories={categories}
            items={items}
            isAdmin={isAdmin}
            canManageRecipes={canManageRecipes ?? isAdmin}
            hasOutlet={hasOutlet}
            activeOutletName={activeOutletName}
          />
        </>
      )}
    </>
  )
}
