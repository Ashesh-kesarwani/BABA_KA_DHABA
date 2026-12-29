import { createTable, updateTable } from './actions'
import {
  inputClass,
  labelClass,
  primaryButtonClass,
} from '@/app/menu/styles'
import type { DiningTable } from './types'

export function AddTableForm() {
  return (
    <form action={createTable} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="flex-1 space-y-2">
        <span className={labelClass}>Table ka naam</span>
        <input
          name="name"
          required
          maxLength={60}
          placeholder="Jaise: T-01, Garden 2"
          className={inputClass}
        />
      </label>
      <button type="submit" className={`${primaryButtonClass} sm:shrink-0`}>
        Table add karein
      </button>
    </form>
  )
}

export function TableEditForm({ table }: { table: DiningTable }) {
  return (
    <form action={updateTable} className="flex flex-col gap-2 rounded-2xl bg-cream/60 p-3 sm:flex-row sm:items-center">
      <input type="hidden" name="id" value={table.id} />
      <label className="flex-1">
        <span className="sr-only">Table ka naam</span>
        <input name="name" required maxLength={60} defaultValue={table.name} className={inputClass} />
      </label>
      <button type="submit" className={primaryButtonClass}>Save</button>
    </form>
  )
}
