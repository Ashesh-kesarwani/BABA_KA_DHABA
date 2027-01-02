'use client'

import { useMemo, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { ManagerOverrideModal } from '@/components/manager-override-modal'
import { getStationLabel } from '@/lib/kitchen-stations'
import { inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'
import { createQuickOrder } from './actions'

export type QuickMenuItem = {
  id: string
  name: string
  category: string
  price: number
  gstRate: number
  station: string
  dietaryType: string
  variants: { id: string; name: string; price: number; kitchenStation?: string }[]
}

type CartLine = {
  key: string
  menuItemId: string
  variantId: string
  variantName: string
  label: string
  notes: string
  unitPrice: number
  gstRate: number
  station: string
  quantity: number
}

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function SubmitBtn({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className={`w-full ${primaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {pending ? 'Creating Order...' : 'Create Order'}
    </button>
  )
}

export function QuickOrderForm({
  menuItems,
  defaultGstRate,
  isPriv,
  cashierMaxDiscountPct,
  hasManagerPin,
  disabled,
}: {
  menuItems: QuickMenuItem[]
  defaultGstRate: number
  isPriv: boolean
  cashierMaxDiscountPct: number
  hasManagerPin: boolean
  disabled?: boolean
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [orderType, setOrderType] = useState<'takeaway' | 'delivery'>('takeaway')
  const [search, setSearch] = useState('')
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non_veg' | 'egg'>('all')
  const [catFilter, setCatFilter] = useState('all')
  const [cart, setCart] = useState<CartLine[]>([])
  const [discountType, setDiscountType] = useState<'amount' | 'percent'>('amount')
  const [discountValue, setDiscountValue] = useState('0')
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'card'>('cash')
  const [sendKot, setSendKot] = useState(true)
  const [overridePin, setOverridePin] = useState('')
  const [discountReason, setDiscountReason] = useState('')
  const [overrideOpen, setOverrideOpen] = useState(false)

  function addLine(
    item: QuickMenuItem,
    variant?: { id: string; name: string; price: number; kitchenStation?: string },
  ) {
    const variantId = variant?.id ?? ''
    const variantName = variant?.name ?? ''
    const key = `${item.id}::${variantName.toLowerCase()}`
    const label = variantName ? `${item.name} (${variantName})` : item.name
    const unitPrice = variant ? Number(variant.price) : Number(item.price)
    const station = variant?.kitchenStation ?? item.station

    setCart((prev) => {
      const existing = prev.find((line) => line.key === key)
      if (existing) {
        return prev.map((line) =>
          line.key === key ? { ...line, quantity: Math.min(999, line.quantity + 1) } : line,
        )
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          variantId,
          variantName,
          label,
          notes: '',
          unitPrice,
          gstRate: item.gstRate,
          station,
          quantity: 1,
        },
      ]
    })
  }

  function updateNotes(key: string, notes: string) {
    setCart((prev) =>
      prev.map((line) => (line.key === key ? { ...line, notes: notes.slice(0, 200) } : line)),
    )
  }

  function changeQty(key: string, delta: number) {
    setCart((prev) =>
      prev.flatMap((line) => {
        if (line.key !== key) return [line]
        const next = line.quantity + delta
        return next < 1 ? [] : [{ ...line, quantity: Math.min(999, next) }]
      }),
    )
  }

  const categories = useMemo(
    () => Array.from(new Set(menuItems.map((i) => i.category))).sort((a, b) => a.localeCompare(b)),
    [menuItems],
  )

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return menuItems.filter((item) => {
      if (catFilter !== 'all' && item.category !== catFilter) return false
      if (dietFilter !== 'all' && (item.dietaryType || 'veg') !== dietFilter) return false
      if (!q) return true
      const variantText = item.variants.map((v) => v.name).join(' ')
      return `${item.name} ${item.category} ${item.station} ${variantText}`
        .toLowerCase()
        .includes(q)
    })
  }, [menuItems, search, dietFilter, catFilter])

  const grouped = useMemo(() => {
    const map = new Map<string, QuickMenuItem[]>()
    for (const item of filteredItems) {
      const list = map.get(item.category) ?? []
      list.push(item)
      map.set(item.category, list)
    }
    return [...map.entries()]
  }, [filteredItems])

  const subtotal = round2(cart.reduce((sum, line) => sum + round2(line.unitPrice * line.quantity), 0))
  const rawDisc = discountValue.trim()
  const numDisc = Number(rawDisc)
  const discountValid =
    rawDisc !== '' &&
    Number.isFinite(numDisc) &&
    numDisc >= 0 &&
    (discountType === 'percent' ? numDisc <= 100 : numDisc <= subtotal)

  const discountAmount = discountValid
    ? discountType === 'percent'
      ? round2((subtotal * numDisc) / 100)
      : round2(numDisc)
    : 0
  const effectiveDiscountPct = subtotal > 0 ? round2((discountAmount * 100) / subtotal) : 0
  const needsOverride = !isPriv && discountAmount > 0 && effectiveDiscountPct > cashierMaxDiscountPct
  const taxable = round2(subtotal - discountAmount)
  const ratio = subtotal > 0 ? taxable / subtotal : 0

  let cgst = 0
  let sgst = 0
  for (const line of cart) {
    const lineTaxable = round2(line.unitPrice * line.quantity * ratio)
    const lineCgst = round2((lineTaxable * line.gstRate) / 200)
    cgst = round2(cgst + lineCgst)
    sgst = round2(sgst + lineCgst)
  }
  const effectiveGst = taxable > 0 ? round2(((cgst + sgst) * 100) / taxable) : defaultGstRate
  const grandTotal = round2(taxable + cgst + sgst)

  const itemsJson = JSON.stringify(
    cart.map((line) => ({
      menu_item_id: line.menuItemId,
      ...(line.variantId ? { variant_id: line.variantId, variant_name: line.variantName } : {}),
      ...(line.notes.trim() ? { notes: line.notes.trim() } : {}),
      quantity: line.quantity,
    })),
  )

  return (
    <>
    <form
      ref={formRef}
      action={createQuickOrder}
      onSubmit={(e) => {
        if (needsOverride && (!overridePin || !discountReason)) {
          e.preventDefault()
          setOverrideOpen(true)
        }
      }}
      className="mt-5 grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-start"
    >
      <input type="hidden" name="items_json" value={itemsJson} />
      <input type="hidden" name="override_pin" value={overridePin} />
      <input type="hidden" name="discount_reason" value={discountReason} />

      <div className="space-y-4">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={labelClass}>Menu items ({filteredItems.length} / {menuItems.length})</p>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dish, variant, category, or station..."
              className="w-full rounded-xl border border-ink/15 bg-cream/40 px-3 py-2 text-xs text-ink outline-none focus:border-ember focus:bg-white sm:w-64"
            />
          </div>

          {menuItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['veg', 'Veg'],
                  ['non_veg', 'Non-Veg'],
                  ['egg', 'Egg'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDietFilter(key)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                    dietFilter === key
                      ? 'bg-[#c52031] text-white'
                      : 'border border-ink/15 bg-white text-ink/70 hover:border-[#c52031]'
                  }`}
                >
                  {label}
                </button>
              ))}
              {categories.length > 1 && (
                <>
                  <span className="mx-1 text-ink/25">|</span>
                  <button
                    type="button"
                    onClick={() => setCatFilter('all')}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      catFilter === 'all'
                        ? 'bg-ink text-cream'
                        : 'border border-ink/15 bg-cream/40 text-ink/70 hover:border-ember'
                    }`}
                  >
                    All Categories
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCatFilter(cat)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                        catFilter === cat
                          ? 'bg-ink text-cream'
                          : 'border border-ink/15 bg-cream/40 text-ink/70 hover:border-ember'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        {menuItems.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-ink/15 bg-cream/40 px-4 py-6 text-sm text-ink/60">
            No available menu items found. Add or enable dishes on /menu first.
          </p>
        ) : grouped.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-ink/15 bg-cream/40 px-4 py-6 text-sm text-ink/60">
            No dishes match your search/filter.
          </p>
        ) : (
          <div className="max-h-[420px] space-y-4 overflow-y-auto rounded-2xl border border-ink/10 bg-cream/30 p-4">
            {grouped.map(([category, items]) => (
              <div key={category}>
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-ink/55">
                  {category}
                </h3>
                <ul className="divide-y divide-dashed divide-ink/10 rounded-xl bg-white px-3">
                  {items.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-block h-2 w-2 rounded-full ${
                              item.dietaryType === 'non_veg'
                                ? 'bg-red-600'
                                : item.dietaryType === 'egg'
                                  ? 'bg-amber-500'
                                  : 'bg-green-600'
                            }`}
                          />
                          <p className="text-sm font-semibold text-ink">{item.name}</p>
                          {item.station !== 'kitchen' && (
                            <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold uppercase text-ember">
                              {item.station}
                            </span>
                          )}
                          <span className="rounded-full bg-moss/8 px-1.5 py-0.5 text-[10px] font-bold text-moss">
                            GST {item.gstRate}%
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-bold text-moss">
                          {money.format(item.price)}
                        </p>
                        {item.variants.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {item.variants.map((variant) => (
                              <button
                                key={variant.name}
                                type="button"
                                disabled={disabled}
                                onClick={() => addLine(item, variant)}
                                className="rounded-lg border border-moss/25 bg-moss/5 px-2 py-0.5 text-[11px] font-bold text-moss transition hover:bg-moss hover:text-white disabled:opacity-50"
                              >
                                + {variant.name} {money.format(variant.price)}
                                {variant.kitchenStation !== item.station
                                  ? ` · ${variant.kitchenStation}`
                                  : ''}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => addLine(item)}
                        className="shrink-0 rounded-xl border border-ink/15 bg-white px-3 py-1.5 text-xs font-bold text-ink transition hover:border-ember hover:text-ember disabled:opacity-50"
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
      </div>

      <div className="space-y-4 rounded-2xl border border-ink/10 bg-cream/35 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="qo_order_type" className={labelClass}>Order Type</label>
            <select
              id="qo_order_type"
              name="order_type"
              value={orderType}
              onChange={(e) => setOrderType(e.target.value as 'takeaway' | 'delivery')}
              className={`mt-1.5 ${inputClass}`}
            >
              <option value="takeaway">Takeaway</option>
              <option value="delivery">Delivery</option>
            </select>
          </div>
          <div>
            <label htmlFor="qo_payment_mode" className={labelClass}>Payment</label>
            <select
              id="qo_payment_mode"
              name="payment_mode"
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as 'cash' | 'upi' | 'card')}
              className={`mt-1.5 ${inputClass}`}
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
            </select>
          </div>
          <div>
            <label htmlFor="qo_customer_name" className={labelClass}>Customer Name</label>
            <input
              id="qo_customer_name"
              name="customer_name"
              required
              maxLength={80}
              placeholder="Amit Verma"
              className={`mt-1.5 ${inputClass}`}
            />
          </div>
          <div>
            <label htmlFor="qo_phone" className={labelClass}>Phone</label>
            <input
              id="qo_phone"
              name="phone"
              maxLength={20}
              placeholder="9876543210"
              className={`mt-1.5 ${inputClass}`}
            />
          </div>
          {orderType === 'delivery' && (
            <div className="sm:col-span-2">
              <label htmlFor="qo_address" className={labelClass}>Delivery Address</label>
              <input
                id="qo_address"
                name="address"
                maxLength={240}
                placeholder="Sector 14, Near Park"
                className={`mt-1.5 ${inputClass}`}
              />
            </div>
          )}
        </div>

        <div className="rounded-xl border border-ink/10 bg-white p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className={labelClass}>Selected Items</p>
            <span className="text-[11px] font-bold text-ink/55">
              {cart.reduce((sum, l) => sum + l.quantity, 0)} qty
            </span>
          </div>
          {cart.length === 0 ? (
            <p className="py-2 text-xs text-ink/55">Tap items from the menu to build the order.</p>
          ) : (
            <ul className="divide-y divide-dashed divide-ink/10">
              {cart.map((line) => (
                <li key={line.key} className="space-y-1.5 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{line.label}</p>
                      <p className="text-[11px] text-ink/55">
                        {money.format(line.unitPrice)} · GST {line.gstRate}% · {getStationLabel(line.station)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => changeQty(line.key, -1)}
                        aria-label={`Decrease ${line.label} quantity`}
                        className="h-6 w-6 rounded-full border border-ink/15 bg-cream font-bold text-ink"
                      >
                        −
                      </button>
                      <span className="w-5 text-center font-mono font-bold">{line.quantity}</span>
                      <button
                        type="button"
                        onClick={() => changeQty(line.key, 1)}
                        aria-label={`Increase ${line.label} quantity`}
                        className="h-6 w-6 rounded-full bg-ember font-bold text-white"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    maxLength={200}
                    value={line.notes}
                    onChange={(e) => updateNotes(line.key, e.target.value)}
                    placeholder="Add-ons / KOT note..."
                    className="w-full rounded-lg border border-ink/12 bg-cream/30 px-2.5 py-1 text-[11px] text-ink placeholder:text-ink/40 focus:border-ember focus:outline-none"
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="qo_discount_type" className={labelClass}>Discount Type</label>
            <select
              id="qo_discount_type"
              name="discount_type"
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'amount' | 'percent')}
              className={`mt-1.5 ${inputClass}`}
            >
              <option value="amount">Amount (₹)</option>
              <option value="percent">Percent (%)</option>
            </select>
          </div>
          <div>
            <label htmlFor="qo_discount_value" className={labelClass}>
              Discount {discountType === 'percent' ? '(%)' : '(₹)'}
            </label>
            <input
              id="qo_discount_value"
              name="discount_value"
              type="number"
              min="0"
              max={discountType === 'percent' ? '100' : undefined}
              step="0.01"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className={`mt-1.5 ${inputClass}`}
            />
          </div>
        </div>
        {!discountValid && (
          <p className="text-xs font-medium text-red-700">
            {discountType === 'percent'
              ? 'Discount percent must be between 0 and 100.'
              : `Discount amount must be between 0 and ${money.format(subtotal)}.`}
          </p>
        )}

        <div className="space-y-1.5 rounded-xl bg-white p-3 text-xs">
          <div className="flex justify-between">
            <span className="text-ink/60">Subtotal</span>
            <span className="font-semibold">{money.format(subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink/60">Discount</span>
            <span className="font-semibold text-moss">− {money.format(discountAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink/60">CGST ({Number((effectiveGst / 2).toFixed(2))}%)</span>
            <span className="font-semibold">{money.format(cgst)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink/60">SGST ({Number((effectiveGst / 2).toFixed(2))}%)</span>
            <span className="font-semibold">{money.format(sgst)}</span>
          </div>
          <div className="flex justify-between border-t border-dashed border-ink/15 pt-1.5 text-sm font-bold text-ink">
            <span>Grand Total</span>
            <span>{money.format(grandTotal)}</span>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-ink/80">
          <input
            type="checkbox"
            name="send_kot"
            checked={sendKot}
            onChange={(e) => setSendKot(e.target.checked)}
            className="h-4 w-4 rounded border-ink/25 accent-moss"
          />
          Send KOT to kitchen immediately
        </label>

        {needsOverride && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            Cashier discount limit is {cashierMaxDiscountPct}%. Creating this order will ask for Manager/Admin Override PIN.
          </p>
        )}

        <SubmitBtn disabled={Boolean(disabled) || cart.length === 0 || !discountValid} />
      </div>
    </form>

    <ManagerOverrideModal
      open={overrideOpen}
      title="Discount Override"
      description={`Cashier limit is ${cashierMaxDiscountPct}%. Enter Manager/Admin PIN and reason to approve ${money.format(discountAmount)} (${effectiveDiscountPct}%) off ${money.format(subtotal)}.`}
      hasManagerPin={hasManagerPin}
      confirmLabel="Approve & Create Order"
      onCancel={() => setOverrideOpen(false)}
      onConfirm={(pin, reason) => {
        setOverridePin(pin)
        setDiscountReason(reason)
        setOverrideOpen(false)
        window.requestAnimationFrame(() => formRef.current?.requestSubmit())
      }}
    />
    </>
  )
}
