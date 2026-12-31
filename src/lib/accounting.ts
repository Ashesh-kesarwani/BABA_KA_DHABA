export const EXPENSE_CATEGORIES = [
  'raw_material',
  'rent',
  'utilities',
  'salary',
  'maintenance',
  'misc',
] as const

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  raw_material: 'Raw Material',
  rent: 'Rent',
  utilities: 'Utilities',
  salary: 'Salary & Wages',
  maintenance: 'Maintenance',
  misc: 'Miscellaneous',
}

export const EXPENSE_PAYMENT_MODES = ['cash', 'upi', 'card', 'bank_transfer'] as const
export type ExpensePaymentMode = (typeof EXPENSE_PAYMENT_MODES)[number]

export const EXPENSE_PAYMENT_LABELS: Record<ExpensePaymentMode, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  bank_transfer: 'Bank Transfer',
}

export function isExpenseCategory(value: string): value is ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(value)
}

export function isExpensePaymentMode(value: string): value is ExpensePaymentMode {
  return (EXPENSE_PAYMENT_MODES as readonly string[]).includes(value)
}

export function getIndiaTodayDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function shiftIsoDate(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}
