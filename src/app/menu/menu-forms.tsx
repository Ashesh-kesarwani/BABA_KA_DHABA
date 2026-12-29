import { createCategory, createItem, updateCategory, updateItem } from './actions'
import { inputClass, labelClass, primaryButtonClass } from './styles'
import type { Category, MenuItem } from './types'

function ItemFields({ categories, item }: { categories: Category[]; item?: MenuItem }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block space-y-2 sm:col-span-2">
        <span className={labelClass}>Item ka naam</span>
        <input
          name="name"
          required
          maxLength={100}
          defaultValue={item?.name}
          placeholder="Jaise: Paneer Tikka"
          className={inputClass}
        />
      </label>
      <label className="block space-y-2">
        <span className={labelClass}>Category</span>
        <select name="category_id" required defaultValue={item?.category_id} className={inputClass}>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
      </label>
      <label className="block space-y-2">
        <span className={labelClass}>Price (₹)</span>
        <input
          name="price"
          type="number"
          required
          min="0"
          max="99999999.99"
          step="0.01"
          defaultValue={item ? Number(item.price) : ''}
          placeholder="0.00"
          className={inputClass}
        />
      </label>
      <label className="block space-y-2 sm:col-span-2">
        <span className={labelClass}>Available</span>
        <select name="available" defaultValue={item ? String(item.available) : 'true'} className={inputClass}>
          <option value="true">Haan</option>
          <option value="false">Nahi</option>
        </select>
      </label>
    </div>
  )
}

export function AddCategoryForm() {
  return (
    <form action={createCategory} className="space-y-4">
      <label className="block space-y-2">
        <span className={labelClass}>Category ka naam</span>
        <input
          name="name"
          required
          maxLength={80}
          placeholder="Jaise: Starters, Main Course"
          className={inputClass}
        />
      </label>
      <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`}>
        Category add karein
      </button>
    </form>
  )
}

export function CategoryEditForm({ category }: { category: Category }) {
  return (
    <form action={updateCategory} className="mt-4 flex flex-col gap-2 rounded-2xl bg-cream/60 p-3 sm:flex-row sm:items-center">
      <input type="hidden" name="id" value={category.id} />
      <label className="flex-1">
        <span className="sr-only">Category ka naam</span>
        <input name="name" required maxLength={80} defaultValue={category.name} className={inputClass} />
      </label>
      <button type="submit" className={primaryButtonClass}>Save</button>
    </form>
  )
}

export function AddItemForm({ categories }: { categories: Category[] }) {
  return (
    <form action={createItem} className="space-y-4">
      <ItemFields categories={categories} />
      <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`}>
        Item add karein
      </button>
    </form>
  )
}

export function EditItemForm({ categories, item }: { categories: Category[]; item: MenuItem }) {
  return (
    <form action={updateItem} className="space-y-4">
      <input type="hidden" name="id" value={item.id} />
      <ItemFields categories={categories} item={item} />
      <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`}>
        Changes save karein
      </button>
    </form>
  )
}
