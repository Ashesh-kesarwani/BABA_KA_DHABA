'use client'

import { useState } from 'react'
import { submitSplitBill } from './actions'
import { cardClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'

export type SplitOrderItem = {
  id: string
  item_name: string
  unit_price: number
  quantity: number
}

export function SplitForm({
  orderId,
  items,
}: {
  orderId: string
  items: SplitOrderItem[]
}) {
  const [selected, setSelected] = useState<Record<string, number>>({})
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'card'>('cash')

  function setQty(id: string, max: number, next: number) {
    const clamped = Math.max(0, Math.min(max, Math.floor(next || 0)))
    setSelected((prev) => {
      const copy = { ...prev }
      if (clamped === 0) delete copy[id]
      else copy[id] = clamped
      return copy
    })
  }

  const payload = Object.entries(selected).map(([order_item_id, quantity]) => ({
    order_item_id,
    quantity,
  }))
  const subtotal = items.reduce(
    (sum, item) => sum + (selected[item.id] ?? 0) * Number(item.unit_price),
    0,
  )

  return (
    <form action={submitSplitBill} className={`${cardClass} space-y-5`}>
      <input type="hidden" name="order_id" value={orderId} />
      <input type="hidden" name="items_json" value={JSON.stringify(payload)} />

      <div className="divide-y divide-ink/10">
        {items.map((item) => {
          const qty = selected[item.id] ?? 0
          return (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-semibold text-ink">{item.item_name}</p>
                <p className="text-xs text-ink/60">
                  ₹{Number(item.unit_price).toFixed(2)} each · {item.quantity} available
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQty(item.id, item.quantity, qty - 1)}
                  className="h-8 w-8 rounded-full border border-ink/15 bg-cream font-bold"
                >
                  −
                </button>
                <span className="w-6 text-center font-mono text-sm font-bold">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty(item.id, item.quantity, qty + 1)}
                  className="h-8 w-8 rounded-full bg-ember font-bold text-white"
                >
                  +
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid gap-4 border-t border-dashed border-ink/15 pt-4 sm:grid-cols-2">
        <div>
          <label htmlFor="payment_mode" className={labelClass}>Payment Mode</label>
          <select
            id="payment_mode"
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
        <div className="flex flex-col justify-end text-right">
          <p className="text-xs font-bold uppercase text-ink/50">Selected Subtotal (before GST)</p>
          <p className="font-serif text-3xl font-semibold text-moss">₹{subtotal.toFixed(2)}</p>
        </div>
      </div>

      <button
        type="submit"
        disabled={payload.length === 0}
        className={`w-full ${primaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
      >
        Generate Split GST Bill
      </button>
    </form>
  )
}
