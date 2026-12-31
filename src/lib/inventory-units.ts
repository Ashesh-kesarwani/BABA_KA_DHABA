export const STOCK_UNITS = ['kg', 'gm', 'ltr', 'ml', 'pcs'] as const
export type StockUnit = (typeof STOCK_UNITS)[number]

export function isStockUnit(value: string): value is StockUnit {
  return (STOCK_UNITS as readonly string[]).includes(value)
}

export function getCompatibleUnits(baseUnit: string): StockUnit[] {
  if (baseUnit === 'kg' || baseUnit === 'gm') return ['gm', 'kg']
  if (baseUnit === 'ltr' || baseUnit === 'ml') return ['ml', 'ltr']
  return ['pcs']
}

export function convertUnitQty(qty: number, fromUnit: string, toUnit: string): number | null {
  if (!Number.isFinite(qty) || qty < 0) return null
  if (fromUnit === toUnit) return qty
  if (fromUnit === 'gm' && toUnit === 'kg') return qty / 1000
  if (fromUnit === 'kg' && toUnit === 'gm') return qty * 1000
  if (fromUnit === 'ml' && toUnit === 'ltr') return qty / 1000
  if (fromUnit === 'ltr' && toUnit === 'ml') return qty * 1000
  return null
}

export function computeIngredientCost(
  qty: number,
  recipeUnit: string,
  stockUnit: string,
  stockUnitCost: number,
): number | null {
  if (!Number.isFinite(stockUnitCost) || stockUnitCost <= 0) return null
  const converted = convertUnitQty(qty, recipeUnit, stockUnit)
  if (converted === null) return null
  return Math.round(converted * stockUnitCost * 100) / 100
}
