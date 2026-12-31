import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { computeIngredientCost } from '@/lib/inventory-units'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import {
  cardClass,
  dangerButtonClass,
  ghostButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from '@/app/menu/styles'
import { RecipeIngredientForm } from './recipe-form'
import { copyRecipeAction, removeRecipeIngredient } from './actions'

export const metadata: Metadata = { title: 'Manage Recipe' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const NOTICES: Record<string, string> = {
  saved: 'Recipe ingredient saved.',
  deleted: 'Ingredient removed from recipe.',
  copied: 'Recipe copied successfully.',
}

const ERRORS: Record<string, string> = {
  invalid: 'Enter a valid raw material, quantity (> 0), and compatible unit.',
  unit: 'Unit is incompatible with the raw material unit (use kg↔gm, ltr↔ml, or pcs).',
  outlet: 'Select an outlet first.',
  'source-empty': 'Source recipe has no ingredients to copy.',
  'same-copy': 'Choose a different source recipe to copy from.',
  save: 'Could not update recipe. Make sure Step 4 SQL migration has been run.',
}

type VariantRow = { id: string; name: string; price: number | string }
type StockRow = {
  id: string
  name: string
  unit: string
  quantity: number | string
  low_stock_limit: number | string
  unit_cost?: number | string | null
}
type RecipeRow = {
  id: string
  variant_id: string | null
  stock_item_id: string
  quantity: number | string
  unit: string
}

export default async function ManageRecipePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ variant?: string; notice?: string; error?: string }>
}) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (!isAdminOrManagerRole(session.profile.role)) redirect('/menu')

  const { supabase } = session
  const outletCtx = await resolveActiveOutlet(session)
  const query = await searchParams
  const selectedVariantId =
    typeof query.variant === 'string' && UUID_RE.test(query.variant) ? query.variant : null

  const [itemRes, variantsRes, stocksRes, recipesRes] = await Promise.all([
    supabase.from('menu_items').select('id, name, price').eq('id', id).maybeSingle(),
    supabase.from('menu_variants').select('id, name, price').eq('menu_item_id', id).order('price'),
    outletCtx.activeOutletId
      ? supabase
          .from('stock_items')
          .select('id, name, unit, quantity, low_stock_limit, unit_cost')
          .eq('outlet_id', outletCtx.activeOutletId)
          .order('name')
      : supabase
          .from('stock_items')
          .select('id, name, unit, quantity, low_stock_limit, unit_cost')
          .order('name'),
    outletCtx.activeOutletId
      ? supabase
          .from('recipes')
          .select('id, variant_id, stock_item_id, quantity, unit')
          .eq('menu_item_id', id)
          .eq('outlet_id', outletCtx.activeOutletId)
      : supabase
          .from('recipes')
          .select('id, variant_id, stock_item_id, quantity, unit')
          .eq('menu_item_id', id),
  ])

  if (!itemRes.data) notFound()
  const item = itemRes.data as { id: string; name: string; price: number | string }
  const variants = (variantsRes.data ?? []) as VariantRow[]
  const validVariant = selectedVariantId
    ? variants.find((v) => v.id === selectedVariantId) ?? null
    : null
  const activeVariantId = validVariant?.id ?? null

  const missingMigration =
    Boolean(recipesRes.error?.code === '42703' || isMissingSchemaError(recipesRes.error)) ||
    Boolean(stocksRes.error?.code === '42703')

  const stocks = (stocksRes.error?.code === '42703' ? [] : (stocksRes.data ?? [])) as StockRow[]
  const stockMap = new Map(stocks.map((s) => [s.id, s]))
  const allRecipes = (missingMigration ? [] : (recipesRes.data ?? [])) as RecipeRow[]

  const baseCount = allRecipes.filter((r) => !r.variant_id).length
  const currentRecipes = allRecipes.filter((r) =>
    activeVariantId ? r.variant_id === activeVariantId : !r.variant_id,
  )

  const sellingPrice = Number(validVariant ? validVariant.price : item.price)
  let totalCost = 0
  let hasAnyCost = false
  for (const r of currentRecipes) {
    const s = stockMap.get(r.stock_item_id)
    if (!s) continue
    const c = computeIngredientCost(Number(r.quantity), r.unit, s.unit, Number(s.unit_cost ?? 0))
    if (c !== null) {
      totalCost += c
      hasAnyCost = true
    }
  }
  const margin = sellingPrice - totalCost
  const marginPct = sellingPrice > 0 ? Math.round((margin / sellingPrice) * 1000) / 10 : 0

  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined
  const errorMsg = typeof query.error === 'string' ? ERRORS[query.error] : undefined

  const copySources = [
    { id: '', label: `Base Dish (${baseCount} items)` },
    ...variants.map((v) => ({
      id: v.id,
      label: `${v.name} (${allRecipes.filter((r) => r.variant_id === v.id).length} items)`,
    })),
  ].filter((src) => (src.id || null) !== activeVariantId)

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <Link href="/menu" className="text-sm font-bold text-ember hover:underline">
          ← Back to Menu
        </Link>
        <Link href="/inventory" className="text-sm font-bold text-moss hover:underline">
          Inventory &amp; Stock →
        </Link>
      </div>

      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Recipe Mapping · {outletCtx.activeOutletName}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
            {item.name}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/65">
            Define exact raw material quantities per serving. Variant recipes override the base dish recipe during auto stock deduction.
          </p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-white px-4 py-3 text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-ink/50">
            Selling Price ({validVariant ? validVariant.name : 'Base'})
          </p>
          <p className="font-serif text-2xl font-semibold text-ink">{money.format(sellingPrice)}</p>
        </div>
      </header>

      {missingMigration && (
        <div className="mb-6 rounded-2xl border border-ember/30 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          <p className="font-bold">Step 4 migration required</p>
          <p className="mt-1">
            Run <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">supabase/migrations/20261231030000_recipes_auto_deduct.sql</code> in Supabase SQL Editor.
          </p>
        </div>
      )}
      {notice && (
        <p role="status" className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss">
          {notice}
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errorMsg}
        </p>
      )}

      {/* Base / Variant tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        <Link
          href={`/menu/${item.id}/recipe`}
          className={
            !activeVariantId
              ? 'rounded-full bg-ink px-4 py-2 text-xs font-bold text-cream'
              : 'rounded-full border border-ink/15 bg-white px-4 py-2 text-xs font-bold text-ink/70 hover:border-ember hover:text-ember'
          }
        >
          Base Dish ({baseCount})
        </Link>
        {variants.map((v) => {
          const count = allRecipes.filter((r) => r.variant_id === v.id).length
          return (
            <Link
              key={v.id}
              href={`/menu/${item.id}/recipe?variant=${v.id}`}
              className={
                activeVariantId === v.id
                  ? 'rounded-full bg-ink px-4 py-2 text-xs font-bold text-cream'
                  : 'rounded-full border border-ink/15 bg-white px-4 py-2 text-xs font-bold text-ink/70 hover:border-ember hover:text-ember'
              }
            >
              {v.name} ({count})
            </Link>
          )
        })}
      </div>

      {/* Cost summary */}
      <section className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className={cardClass}>
          <p className={labelClass}>Ingredients Linked</p>
          <p className="mt-1 font-serif text-3xl font-semibold text-ink">{currentRecipes.length}</p>
          {activeVariantId && currentRecipes.length === 0 && (
            <p className="mt-1 text-xs text-amber-800">Falls back to Base Dish recipe ({baseCount})</p>
          )}
        </div>
        <div className={cardClass}>
          <p className={labelClass}>Est. Recipe Cost / Serving</p>
          <p className="mt-1 font-serif text-3xl font-semibold text-ember">
            {hasAnyCost ? money.format(totalCost) : '—'}
          </p>
          <p className="mt-1 text-xs text-ink/55">
            {hasAnyCost ? 'Based on raw material unit cost' : 'Set unit cost in /inventory to calculate'}
          </p>
        </div>
        <div className={cardClass}>
          <p className={labelClass}>Est. Gross Margin</p>
          <p className="mt-1 font-serif text-3xl font-semibold text-moss">
            {hasAnyCost ? `${money.format(margin)} (${marginPct}%)` : '—'}
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-start">
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            {validVariant ? `${validVariant.name} Recipe` : 'Base Dish Recipe'}
          </h2>
          {currentRecipes.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-ink/15 bg-cream/40 px-4 py-6 text-sm text-ink/60">
              No ingredients mapped yet. Add raw materials on the right or copy from another variant below.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-ink/10">
              {currentRecipes.map((rec) => {
                const stock = stockMap.get(rec.stock_item_id)
                const isLow =
                  stock && Number(stock.quantity) <= Number(stock.low_stock_limit)
                const ingCost = stock
                  ? computeIngredientCost(
                      Number(rec.quantity),
                      rec.unit,
                      stock.unit,
                      Number(stock.unit_cost ?? 0),
                    )
                  : null
                return (
                  <div key={rec.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-ink">
                          {stock?.name ?? 'Raw Material'}
                        </p>
                        {isLow && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                            Low Stock
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-ink/60">
                        <span className="font-mono font-bold text-ink">
                          {Number(rec.quantity)} {rec.unit}
                        </span>{' '}
                        per serving
                        {ingCost !== null ? ` · Est. ${money.format(ingCost)}` : ''}
                        {stock ? ` · On hand: ${stock.quantity} ${stock.unit}` : ''}
                      </p>
                    </div>
                    <form action={removeRecipeIngredient}>
                      <input type="hidden" name="menu_item_id" value={item.id} />
                      <input type="hidden" name="variant_id" value={activeVariantId ?? ''} />
                      <input type="hidden" name="recipe_id" value={rec.id} />
                      <button type="submit" className={dangerButtonClass}>
                        Remove
                      </button>
                    </form>
                  </div>
                )
              })}
            </div>
          )}

          {copySources.length > 0 && !missingMigration && (
            <form
              action={copyRecipeAction}
              className="mt-6 flex flex-wrap items-end gap-3 border-t border-dashed border-ink/15 pt-5"
            >
              <input type="hidden" name="menu_item_id" value={item.id} />
              <input type="hidden" name="to_variant_id" value={activeVariantId ?? ''} />
              <div className="min-w-44 flex-1">
                <label htmlFor="copy_from" className={labelClass}>
                  Copy recipe from
                </label>
                <select id="copy_from" name="from_variant_id" className={`mt-1.5 ${inputClass}`}>
                  {copySources.map((src) => (
                    <option key={src.id || 'base'} value={src.id}>
                      {src.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-28">
                <label htmlFor="copy_mult" className={labelClass}>
                  Multiplier
                </label>
                <input
                  id="copy_mult"
                  name="multiplier"
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="100"
                  defaultValue="1"
                  className={`mt-1.5 ${inputClass}`}
                />
              </div>
              <button type="submit" className={ghostButtonClass}>
                Copy Here
              </button>
            </form>
          )}
        </section>

        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Add / Update Ingredient</h2>
          <p className="mt-1 text-xs text-ink/60">
            Re-adding the same raw material updates its quantity for this serving.
          </p>
          {stocks.length === 0 ? (
            <p className="mt-4 rounded-xl bg-cream/60 px-4 py-4 text-sm text-ink/65">
              No raw materials in this outlet yet. Add stock items on{' '}
              <Link href="/inventory" className="font-bold text-ember hover:underline">
                /inventory
              </Link>
              .
            </p>
          ) : (
            <RecipeIngredientForm
              menuItemId={item.id}
              variantId={activeVariantId}
              stocks={stocks.map((s) => ({
                id: s.id,
                name: s.name,
                unit: s.unit,
                quantity: Number(s.quantity),
                unitCost: Number(s.unit_cost ?? 0),
              }))}
              disabled={missingMigration}
            />
          )}
        </section>
      </div>
    </>
  )
}
