'use client'

import { useMemo, useState } from 'react'
import { placeQrOrder } from './actions'

export type QrMenuVariant = {
  id: string
  name: string
  price: number
}

export type QrMenuItem = {
  id: string
  name: string
  price: number
  category: string
  dietary_type: string
  description: string
  prep_minutes: number | null
  variants?: QrMenuVariant[]
}

function dietDot(type: string) {
  if (type === 'non_veg') return 'bg-red-600'
  if (type === 'egg') return 'bg-amber-500'
  return 'bg-green-600'
}

function lineKey(menuItemId: string, variantId?: string) {
  return `${menuItemId}::${variantId ?? ''}`
}

export function QrMenuClient({ tableId, items }: { tableId: string; items: QrMenuItem[] }) {
  const [cart, setCart] = useState<Record<string, { menu_item_id: string; variant_id?: string; price: number; quantity: number }>>({})
  const [search, setSearch] = useState('')
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non_veg' | 'egg'>('all')

  function setQty(itemId: string, price: number, delta: number, variantId?: string) {
    const key = lineKey(itemId, variantId)
    setCart((prev) => {
      const curr = prev[key]?.quantity ?? 0
      const next = Math.max(0, Math.min(50, curr + delta))
      const copy = { ...prev }
      if (next === 0) {
        delete copy[key]
      } else {
        copy[key] = {
          menu_item_id: itemId,
          ...(variantId ? { variant_id: variantId } : {}),
          price: Number(price),
          quantity: next,
        }
      }
      return copy
    })
  }

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((item) => {
      const matchesDiet = dietFilter === 'all' || item.dietary_type === dietFilter
      const matchesQuery = !q || `${item.name} ${item.category} ${item.description}`.toLowerCase().includes(q)
      return matchesDiet && matchesQuery
    })
  }, [items, search, dietFilter])

  const cartLines = Object.values(cart)
  const payloadItems = cartLines.map((line) => ({
    menu_item_id: line.menu_item_id,
    ...(line.variant_id ? { variant_id: line.variant_id } : {}),
    quantity: line.quantity,
  }))
  const totalCount = cartLines.reduce((sum, l) => sum + l.quantity, 0)
  const total = cartLines.reduce((sum, l) => sum + l.price * l.quantity, 0)

  const grouped = new Map<string, QrMenuItem[]>()
  for (const item of filteredItems) {
    const arr = grouped.get(item.category) ?? []
    arr.push(item)
    grouped.set(item.category, arr)
  }

  return (
    <div className="space-y-6">
      {/* Search & Diet Filter */}
      <div className="space-y-3 rounded-xl border border-[#e5e7eb] bg-white p-4 shadow-sm">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search dishes or categories..."
          className="w-full rounded-[10px] border border-[#cbd5e1] bg-[#f1f5f9] px-3.5 py-2.5 text-sm text-[#1e293b] outline-none placeholder:text-[#7a8590] focus:border-[#c52031] focus:bg-white focus:ring-[3px] focus:ring-[#c52031]/15"
        />
        <div className="flex flex-wrap gap-2">
          {([
            ['all', 'All'],
            ['veg', 'Veg'],
            ['non_veg', 'Non-Veg'],
            ['egg', 'Egg'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setDietFilter(key)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                dietFilter === key
                  ? 'border-[#c52031] bg-[#c52031] text-white'
                  : 'border-[#d3dce6] bg-[#f8f9fa] text-[#4b5964] hover:border-[#c52031]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {grouped.size === 0 ? (
        <p className="rounded-xl border border-dashed border-[#cbd5e1] bg-white px-5 py-10 text-center text-sm text-[#64748b]">
          No dishes match your filter.
        </p>
      ) : (
        [...grouped.entries()].map(([category, groupItems]) => (
          <section key={category}>
            <h2 className="mb-3 font-serif text-xl font-semibold text-[#09151f]">{category}</h2>
            <div className="space-y-3">
              {groupItems.map((item) => {
                const variants = item.variants ?? []
                const baseQty = cart[lineKey(item.id)]?.quantity ?? 0

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#e5e7eb] bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${dietDot(item.dietary_type)}`} />
                          <p className="font-semibold text-[#09151f]">{item.name}</p>
                        </div>
                        {item.description && (
                          <p className="mt-1 text-xs text-[#64748b]">{item.description}</p>
                        )}
                        <p className="mt-1 font-mono text-sm font-bold text-[#09151f]">
                          ₹{Number(item.price).toFixed(2)}
                          {item.prep_minutes ? (
                            <span className="ml-2 font-sans text-[11px] font-normal text-[#64748b]">
                              · ~{item.prep_minutes} min
                            </span>
                          ) : null}
                        </p>
                      </div>

                      {variants.length === 0 && (
                        <div className="flex shrink-0 items-center gap-2">
                          {baseQty > 0 ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setQty(item.id, item.price, -1)}
                                className="h-8 w-8 rounded-lg border border-[#d3dce6] bg-[#f8f9fa] font-bold text-[#09151f]"
                              >
                                −
                              </button>
                              <span className="w-5 text-center font-mono text-sm font-bold">{baseQty}</span>
                              <button
                                type="button"
                                onClick={() => setQty(item.id, item.price, 1)}
                                className="h-8 w-8 rounded-lg bg-[#c52031] font-bold text-white"
                              >
                                +
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setQty(item.id, item.price, 1)}
                              className="rounded-lg border border-[#f8c6cd] bg-[#fdf5f6] px-4 py-1.5 text-xs font-semibold text-[#c52031] transition hover:bg-[#c52031] hover:text-white"
                            >
                              Add
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Variant Picker (Half / Full / Custom) */}
                    {variants.length > 0 && (
                      <div className="mt-3 divide-y divide-dashed divide-[#e5e7eb] rounded-lg border border-[#e5e7eb] bg-[#f8f9fa] px-3">
                        {variants.map((variant) => {
                          const vQty = cart[lineKey(item.id, variant.id)]?.quantity ?? 0
                          return (
                            <div key={variant.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                              <div>
                                <span className="font-semibold text-[#09151f]">{variant.name}</span>
                                <span className="ml-2 font-mono font-bold text-[#4b5964]">
                                  ₹{Number(variant.price).toFixed(2)}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {vQty > 0 ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setQty(item.id, variant.price, -1, variant.id)}
                                      className="h-7 w-7 rounded-md border border-[#d3dce6] bg-white font-bold text-[#09151f]"
                                    >
                                      −
                                    </button>
                                    <span className="w-5 text-center font-mono font-bold">{vQty}</span>
                                    <button
                                      type="button"
                                      onClick={() => setQty(item.id, variant.price, 1, variant.id)}
                                      className="h-7 w-7 rounded-md bg-[#c52031] font-bold text-white"
                                    >
                                      +
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setQty(item.id, variant.price, 1, variant.id)}
                                    className="rounded-md border border-[#f8c6cd] bg-white px-3 py-1 font-semibold text-[#c52031] hover:bg-[#c52031] hover:text-white"
                                  >
                                    + Add
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        ))
      )}

      {payloadItems.length > 0 && (
        <form
          action={placeQrOrder}
          className="sticky bottom-4 rounded-2xl border border-white/10 bg-[#09151f] p-5 text-white shadow-2xl"
        >
          <input type="hidden" name="table_id" value={tableId} />
          <input type="hidden" name="items_json" value={JSON.stringify(payloadItems)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              name="guest_name"
              placeholder="Your name (optional)"
              className="rounded-[10px] border border-white/20 bg-[#122333] px-3.5 py-2 text-sm text-white placeholder:text-[#9eaab4] outline-none focus:border-[#c52031]"
            />
            <input
              name="notes"
              placeholder="Less spicy / Jain / notes"
              className="rounded-[10px] border border-white/20 bg-[#122333] px-3.5 py-2 text-sm text-white placeholder:text-[#9eaab4] outline-none focus:border-[#c52031]"
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#9eaab4]">{totalCount} {totalCount === 1 ? 'item' : 'items'} selected</p>
              <p className="font-serif text-2xl font-semibold text-white">Est. ₹{total.toFixed(2)}</p>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[#c52031] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a51b29]"
            >
              Send Order to Counter
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
