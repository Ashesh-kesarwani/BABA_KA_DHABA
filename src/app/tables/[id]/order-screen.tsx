'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useFormStatus } from 'react-dom'
import { saveOrder, sendToKitchen } from '../actions'
import { cardClass } from '@/app/menu/styles'
import type { AvailableMenuItem, OrderItem } from '../types'

type CartLine = {
  key: string
  menuItemId: string
  variantName: string
  name: string
  price: number
  quantity: number
}

type OrderScreenProps = {
  tableId: string
  tableName: string
  initialItems: OrderItem[]
  hasSavedOrder: boolean
  orderId: string | null
  pendingKotQty: number
  menuItems: AvailableMenuItem[]
  notice: string | null
  error: string | null
  loadError: boolean
}

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

function formatPrice(value: number) {
  return priceFormatter.format(Number.isFinite(value) ? value : 0)
}

const successClass =
  'mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800'
const errorClass =
  'mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700'

const qtyButtonClass =
  'inline-flex h-8 w-8 items-center justify-center rounded-full border border-ink/15 bg-white text-base font-bold text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20'

function SubmitButton({ disabled, label }: { disabled: boolean; label: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="inline-flex w-full items-center justify-center rounded-xl bg-ink px-4 py-3 text-sm font-bold text-cream transition hover:bg-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25 disabled:cursor-not-allowed disabled:bg-ink/30"
    >
      {pending ? 'Saving...' : label}
    </button>
  )
}

function KitchenSubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex w-full items-center justify-center rounded-xl bg-moss px-4 py-3 text-sm font-bold text-cream transition hover:bg-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-moss/25 disabled:cursor-not-allowed disabled:bg-ink/30"
    >
      {pending ? 'Sending to kitchen...' : 'Send to Kitchen'}
    </button>
  )
}

export function OrderScreen({
  tableId,
  tableName,
  initialItems,
  hasSavedOrder,
  orderId,
  pendingKotQty,
  menuItems,
  notice,
  error,
  loadError,
}: OrderScreenProps) {
  const [cart, setCart] = useState<CartLine[]>(() =>
    initialItems.flatMap((item) =>
      item.menu_item_id
        ? [
            {
              key: `${item.menu_item_id}::${item.variant_name ?? ''}`,
              menuItemId: item.menu_item_id,
              variantName: item.variant_name ?? '',
              name: item.item_name,
              price: Number(item.unit_price),
              quantity: item.quantity,
            },
          ]
        : [],
    ),
  )

  function addItem(item: AvailableMenuItem, variant?: { name: string; price: number }) {
    const variantName = variant?.name ?? ''
    const key = `${item.id}::${variantName}`
    const label = variantName ? `${item.name} (${variantName})` : item.name
    const price = variant ? Number(variant.price) : Number(item.price)

    setCart((prev) => {
      const existing = prev.find((line) => line.key === key)
      if (existing) {
        return prev.map((line) =>
          line.key === key ? { ...line, quantity: Math.min(999, line.quantity + 1) } : line,
        )
      }
      return [...prev, { key, menuItemId: item.id, variantName, name: label, price, quantity: 1 }]
    })
  }

  function changeQty(key: string, delta: number) {
    setCart((prev) =>
      prev.flatMap((line) => {
        if (line.key !== key) return [line]
        const next = line.quantity + delta
        if (next < 1) return []
        return [{ ...line, quantity: Math.min(999, next) }]
      }),
    )
  }

  const grouped = new Map<string, AvailableMenuItem[]>()
  for (const item of menuItems) {
    const list = grouped.get(item.category) ?? []
    list.push(item)
    grouped.set(item.category, list)
  }

  const payload = JSON.stringify(
    cart.map((line) =>
      line.variantName
        ? { menu_item_id: line.menuItemId, variant_name: line.variantName, quantity: line.quantity }
        : { menu_item_id: line.menuItemId, quantity: line.quantity },
    ),
  )
  const emptyNewOrder = cart.length === 0 && !hasSavedOrder

  return (
    <>
      <div className="mb-6">
        <Link
          href="/tables"
          className="text-sm font-bold text-ember hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ember/30"
        >
          ← Back to Tables
        </Link>
      </div>

      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Order</p>
          <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            {tableName}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/65">
            Add available items, adjust quantities, then save the order.
          </p>
        </div>
        <span
          className={
            hasSavedOrder
              ? 'rounded-full bg-ember/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ember ring-1 ring-inset ring-ember/25'
              : 'rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800 ring-1 ring-inset ring-emerald-600/20'
          }
        >
          {hasSavedOrder ? 'Occupied' : 'Free'}
        </span>
      </header>

      {loadError && (
        <p role="alert" className={errorClass}>
          Could not load data. Run the required SQL migrations in Supabase and refresh the page.
        </p>
      )}
      {notice && <p role="status" className={successClass}>{notice}</p>}
      {error && <p role="alert" className={errorClass}>{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold">Available menu items</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink/65">
            Only available items appear here. Prices are saved when items are added.
          </p>

          {menuItems.length === 0 ? (
            <p className="mt-5 rounded-2xl border border-dashed border-ink/15 bg-cream/40 px-4 py-5 text-sm text-ink/65">
              No available items yet. An Admin can add or enable items on the Menu page.
            </p>
          ) : (
            <div className="mt-5 space-y-5">
              {[...grouped.entries()].map(([category, items]) => (
                <div key={category}>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink/50">
                    {category}
                  </h3>
                  <ul className="mt-2 divide-y divide-dashed divide-ink/10">
                    {items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            {item.dietary_type && (
                              <span
                                className={`inline-block h-2 w-2 rounded-full ${
                                  item.dietary_type === 'non_veg'
                                    ? 'bg-red-600'
                                    : item.dietary_type === 'egg'
                                      ? 'bg-amber-500'
                                      : 'bg-green-600'
                                }`}
                              />
                            )}
                            <p className="text-sm font-semibold text-ink">{item.name}</p>
                            {item.station && item.station !== 'kitchen' && (
                              <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold uppercase text-ember">
                                {item.station}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold text-moss">{formatPrice(Number(item.price))}</p>
                          {item.variants && item.variants.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {item.variants.map((v) => (
                                <button
                                  key={v.name}
                                  type="button"
                                  onClick={() => addItem(item, v)}
                                  className="rounded-lg border border-moss/25 bg-moss/5 px-2.5 py-1 text-[11px] font-bold text-moss transition hover:bg-moss hover:text-white"
                                >
                                  + {v.name} {formatPrice(v.price)}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => addItem(item)}
                          aria-label={`Add ${item.name}`}
                          className="rounded-xl border border-ink/15 bg-white px-3.5 py-2 text-xs font-bold text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
                        >
                          + Add
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className={`${cardClass} lg:sticky lg:top-6`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-semibold">Order</h2>
              <p className="mt-1 text-xs text-ink/65">
                {cart.length === 0 ? 'No items added.' : `${cart.length} item line${cart.length === 1 ? '' : 's'}`}
              </p>
            </div>
            {hasSavedOrder && (
              <span className="rounded-full bg-ember/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-ember">
                Open order
              </span>
            )}
          </div>

          {orderId && (
            <Link
              href={`/billing/${orderId}`}
              className="mt-4 flex items-center justify-between rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-cream transition hover:bg-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25"
            >
              Create bill
              <span aria-hidden="true">→</span>
            </Link>
          )}

          {cart.length > 0 && (
            <ul className="mt-5 space-y-3">
              {cart.map((line) => (
                <li key={line.key} className="rounded-2xl border border-ink/10 bg-cream/35 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-ink">{line.name}</p>
                      <p className="mt-0.5 text-xs font-bold text-moss">
                        {formatPrice(line.price)} each
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => changeQty(line.key, -1)}
                        aria-label={`Decrease ${line.name} quantity`}
                        className={qtyButtonClass}
                      >
                        −
                      </button>
                      <span className="min-w-6 text-center text-sm font-bold" aria-label={`${line.name} quantity`}>
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => changeQty(line.key, 1)}
                        aria-label={`Increase ${line.name} quantity`}
                        className={qtyButtonClass}
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 text-right text-xs font-bold text-ink/60">
                    {formatPrice(line.price * line.quantity)}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <form action={saveOrder} className="mt-5 space-y-3">
            <input type="hidden" name="table_id" value={tableId} />
            <input type="hidden" name="items" value={payload} />
            <SubmitButton
              disabled={emptyNewOrder}
              label={
                cart.length === 0 && hasSavedOrder
                  ? 'Clear order'
                  : 'Save order'
              }
            />
            {emptyNewOrder && (
              <p className="text-center text-xs text-ink/60">
                Add an item first before saving.
              </p>
            )}
          </form>

          {orderId && (
            <div className="mt-4 border-t border-dashed border-ink/10 pt-4">
              {pendingKotQty > 0 ? (
                <>
                  <form action={sendToKitchen}>
                    <input type="hidden" name="table_id" value={tableId} />
                    <input type="hidden" name="order_id" value={orderId} />
                    <KitchenSubmitButton />
                  </form>
                  <p className="mt-2 text-center text-xs text-ink/60">
                    {pendingKotQty} item{pendingKotQty === 1 ? '' : 's'} pending for the kitchen.
                  </p>
                </>
              ) : (
                <p className="rounded-xl border border-dashed border-ink/15 bg-cream/35 px-3 py-2.5 text-center text-xs font-medium text-ink/60">
                  All items have been sent to the kitchen.
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
