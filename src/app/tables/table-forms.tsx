import { createTable, updateTable } from './actions'
import { inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'
import type { DiningTable } from './types'

const SECTION_SUGGESTIONS = ['Main Hall', 'AC Hall', 'Family Room', 'Garden', 'Rooftop', 'Outdoor']

export function AddTableForm() {
  return (
    <form action={createTable} className="grid gap-3 sm:grid-cols-[1.2fr_1fr_100px_auto] sm:items-end">
      <label className="space-y-1.5">
        <span className={labelClass}>Table name</span>
        <input
          name="name"
          required
          maxLength={60}
          placeholder="e.g. T-01, Garden 2"
          className={inputClass}
        />
      </label>
      <label className="space-y-1.5">
        <span className={labelClass}>Floor / Section</span>
        <input
          name="section"
          list="table-section-options"
          maxLength={40}
          defaultValue="Main Hall"
          placeholder="AC Hall / Garden"
          className={inputClass}
        />
        <datalist id="table-section-options">
          {SECTION_SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </label>
      <label className="space-y-1.5">
        <span className={labelClass}>Seats</span>
        <input
          name="seats"
          type="number"
          min="1"
          max="30"
          defaultValue="4"
          className={inputClass}
        />
      </label>
      <button type="submit" className={`${primaryButtonClass} sm:shrink-0`}>
        Add table
      </button>
    </form>
  )
}

export function TableEditForm({ table }: { table: DiningTable }) {
  return (
    <form action={updateTable} className="grid gap-2 rounded-xl bg-[#f8f9fa] p-3 ring-1 ring-[#e5e7eb]">
      <input type="hidden" name="id" value={table.id} />
      <input name="name" required maxLength={60} defaultValue={table.name} placeholder="Table name" className={inputClass} />
      <div className="grid grid-cols-[1fr_76px] gap-2">
        <input
          name="section"
          list="table-section-options"
          maxLength={40}
          defaultValue={table.section ?? 'Main Hall'}
          placeholder="Section"
          className={inputClass}
        />
        <input
          name="seats"
          type="number"
          min="1"
          max="30"
          defaultValue={table.seats ?? 4}
          className={inputClass}
        />
      </div>
      <button type="submit" className={primaryButtonClass}>Save</button>
    </form>
  )
}
