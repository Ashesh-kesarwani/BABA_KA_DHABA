'use client'

import { useState } from 'react'
import { inputClass, labelClass } from '@/app/menu/styles'

export function BillSplitter() {
  const [total, setTotal] = useState('1200')
  const [guests, setGuests] = useState('4')

  const totalNum = Math.max(0, Number(total) || 0)
  const guestsNum = Math.max(1, Math.floor(Number(guests) || 1))
  const perGuest = totalNum / guestsNum

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="split-total" className={labelClass}>
            Bill Total (₹)
          </label>
          <input
            id="split-total"
            type="number"
            min="0"
            step="0.01"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            className={`mt-1.5 ${inputClass}`}
          />
        </div>
        <div>
          <label htmlFor="split-guests" className={labelClass}>
            Guests
          </label>
          <input
            id="split-guests"
            type="number"
            min="1"
            max="100"
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            className={`mt-1.5 ${inputClass}`}
          />
        </div>
      </div>

      <div className="rounded-2xl bg-cream/70 p-4 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink/55">Per Person</p>
        <p className="mt-1 font-serif text-3xl font-semibold text-moss">
          ₹{perGuest.toFixed(2)}
        </p>
      </div>
    </div>
  )
}
