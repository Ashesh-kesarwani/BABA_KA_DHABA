'use client'

import { useState } from 'react'
import { placeQrOrder } from './actions'

export type QrMenuItem = {
  id: string
  name: string
  price: number
  category: string
  dietary_type: string
  description: string
  prep_minutes: number | null
}

function dietDot(type: string) {
  if (type === 'non_veg') return 'bg-red-600'
  if (type === 'egg') return 'bg-amber-500'
  return 'bg-green-600'
}

export function QrMenuClient({ tableId, items }: { tableId: string; items: QrMenuItem[] }) {
  const [cart, setCart] = useState<Record<string, number>>({})

  function setQty(id: string, delta: number) {
    setCart((prev) => {
      const next = Math.max(0, Math.min(50, (prev[id] ?? 0) + delta))
      const copy = { ...prev }
      if (next === 0) delete copy[id]
      else copy[id] = next
      return copy
    })
  }

  const cartItems = Object.entries(cart).map(([menu_item_id, quantity]) => ({
    menu_item_id,
    quantity,
  }))
  const total = items.reduce((sum, item) => sum + (cart[item.id] ?? 0) * Number(item.price), 0)

  const grouped = new Map<string, QrMenuItem[]>()
  for (const item of items) {
    const arr = grouped.get(item.category) ?? []
    arr.push(item)
    grouped.set(item.category, arr)
  }

  return (
    <div className="space-y-8">
      {[...grouped.entries()].map(([category, groupItems]) => (
        <section key={category}>
          <h2 className="mb-3 font-serif text-2xl font-semibold text-ink">{category}</h2>
          <div className="space-y-3">
            {groupItems.map((item) => {
              const qty = cart[item.id] ?? 0
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-white p-4 shadow-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`inline-block h-2.5 w-2.5 rounded-full ${dietDot(item.dietary_type)}`} />
                      <p className="font-semibold text-ink">{item.name}</p>
                    </div>
                    {item.description && (
                      <p className="mt-0.5 text-xs text-ink/60">{item.description}</p>
                    )}
                    <p className="mt-1 font-mono text-sm font-bold text-moss">
                      ₹{Number(item.price).toFixed(2)}
                      {item.prep_minutes ? (
                        <span className="ml-2 font-sans text-[11px] font-normal text-ink/45">
                          · ~{item.prep_minutes} min
                        </span>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {qty > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setQty(item.id, -1)}
                          className="h-8 w-8 rounded-full border border-ink/15 bg-cream font-bold text-ink"
                        >
                          −
                        </button>
                        <span className="w-5 text-center font-mono text-sm font-bold">{qty}</span>
                        <button
                          type="button"
                          onClick={() => setQty(item.id, 1)}
                          className="h-8 w-8 rounded-full bg-ember font-bold text-white"
                        >
                          +
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setQty(item.id, 1)}
                        className="rounded-full border border-ember/40 bg-ember/10 px-4 py-1.5 text-xs font-bold text-ember hover:bg-ember hover:text-white"
                      >
                        Add
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ))}

      {cartItems.length > 0 && (
        <form
          action={placeQrOrder}
          className="sticky bottom-4 rounded-[1.75rem] border border-ink/15 bg-moss p-5 text-cream shadow-2xl"
        >
          <input type="hidden" name="table_id" value={tableId} />
          <input type="hidden" name="items_json" value={JSON.stringify(cartItems)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              name="guest_name"
              placeholder="Your name (optional)"
              className="rounded-xl border border-cream/20 bg-cream/10 px-3.5 py-2 text-sm text-white placeholder:text-cream/60"
            />
            <input
              name="notes"
              placeholder="Less spicy / notes (optional)"
              className="rounded-xl border border-cream/20 bg-cream/10 px-3.5 py-2 text-sm text-white placeholder:text-cream/60"
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-cream/70">{cartItems.reduce((a, b) => a + b.quantity, 0)} items selected</p>
              <p className="font-serif text-2xl font-semibold">Est. ₹{total.toFixed(2)}</p>
            </div>
            <button
              type="submit"
              className="rounded-full bg-ember px-6 py-3 text-sm font-bold text-white transition hover:bg-white hover:text-ink"
            >
              Send Order to Counter
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
