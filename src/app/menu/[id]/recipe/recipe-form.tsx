'use client'

import { useMemo, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { computeIngredientCost, getCompatibleUnits } from '@/lib/inventory-units'
import { inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'
import { saveRecipeIngredient } from './actions'

type StockOption = {
  id: string
  name: string
  unit: string
  quantity: number
  unitCost: number
}

function SaveBtn({ disabled }: { disabled?: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className={`w-full ${primaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {pending ? 'Saving...' : 'Save Ingredient'}
    </button>
  )
}

export function RecipeIngredientForm({
  menuItemId,
  variantId,
  stocks,
  disabled,
}: {
  menuItemId: string
  variantId: string | null
  stocks: StockOption[]
  disabled?: boolean
}) {
  const [stockId, setStockId] = useState(stocks[0]?.id ?? '')
  const selectedStock = useMemo(
    () => stocks.find((s) => s.id === stockId) ?? stocks[0],
    [stocks, stockId],
  )
  const units = useMemo(
    () => (selectedStock ? getCompatibleUnits(selectedStock.unit) : ['gm']),
    [selectedStock],
  )
  const [unit, setUnit] = useState(units[0] ?? 'gm')
  const [qty, setQty] = useState('100')

  const estCost = selectedStock
    ? computeIngredientCost(Number(qty), unit, selectedStock.unit, selectedStock.unitCost)
    : null

  return (
    <form action={saveRecipeIngredient} className="mt-4 space-y-3.5">
      <input type="hidden" name="menu_item_id" value={menuItemId} />
      <input type="hidden" name="variant_id" value={variantId ?? ''} />

      <div>
        <label htmlFor="rec-stock" className={labelClass}>
          Raw Material
        </label>
        <select
          id="rec-stock"
          name="stock_item_id"
          value={stockId}
          onChange={(e) => {
            const nextId = e.target.value
            setStockId(nextId)
            const nextStock = stocks.find((s) => s.id === nextId)
            if (nextStock) setUnit(getCompatibleUnits(nextStock.unit)[0])
          }}
          className={`mt-1.5 ${inputClass}`}
          required
        >
          {stocks.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.quantity} {s.unit} in stock
              {s.unitCost > 0 ? ` · ₹${s.unitCost.toFixed(2)}/${s.unit}` : ''})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="rec-qty" className={labelClass}>
            Qty / Serving
          </label>
          <input
            id="rec-qty"
            name="quantity"
            type="number"
            step="0.001"
            min="0.001"
            required
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className={`mt-1.5 ${inputClass}`}
          />
        </div>
        <div>
          <label htmlFor="rec-unit" className={labelClass}>
            Unit
          </label>
          <select
            id="rec-unit"
            name="unit"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className={`mt-1.5 ${inputClass}`}
            required
          >
            {units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
      </div>

      {estCost !== null && (
        <p className="rounded-xl bg-moss/10 px-3 py-2 text-xs font-semibold text-moss">
          Estimated ingredient cost: ₹{estCost.toFixed(2)} / serving
        </p>
      )}

      <SaveBtn disabled={disabled} />
    </form>
  )
}
