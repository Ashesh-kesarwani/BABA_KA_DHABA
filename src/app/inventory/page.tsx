import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { saveStock } from './actions'
import { cardClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'

export const metadata: Metadata = { title: 'Inventory' }

type StockItem = {
  id: string
  name: string
  unit: string
  quantity: number
  low_stock_limit: number
}

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session || session.profile.role !== 'admin') redirect('/dashboard')
  const m = MESSAGES[lang]

  const { supabase } = session
  const outletCtx = await resolveActiveOutlet(session)
  let stocksQuery = supabase.from('stock_items').select('*').order('name')
  if (outletCtx.activeOutletId) {
    stocksQuery = stocksQuery.eq('outlet_id', outletCtx.activeOutletId)
  }
  const { data: stocks } = await stocksQuery
  const { data: menuItems } = await supabase.from('menu_items').select('id, name')

  return (
    <>
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
          {outletCtx.activeOutletName}
        </p>
        <h1 className="font-serif text-4xl font-semibold">{m.inventoryTitle}</h1>
        <p className="mt-2 text-ink/65">Manage stock levels and monitor low-stock alerts.</p>
      </header>

      <section className={`${cardClass} mb-8`}>
        <h2 className="mb-4 font-serif text-xl font-semibold">New stock item</h2>
        <form action={saveStock} className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          <input name="name" placeholder="Item name" className={inputClass} required />
          <select name="unit" className={inputClass} required>
            {['kg', 'gm', 'ltr', 'ml', 'pcs'].map(u => <option key={u} value={u}>{u}</option>)}
          </select>
          <input name="quantity" type="number" step="0.001" placeholder="Quantity" className={inputClass} required />
          <input name="low_stock_limit" type="number" step="0.001" placeholder="Low limit" className={inputClass} required />
          <button className={`${primaryButtonClass} md:col-span-4`}>Add Stock</button>
        </form>
      </section>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {(stocks ?? []).map((s: StockItem) => {
          const isLow = s.quantity <= s.low_stock_limit
          return (
            <article key={s.id} className={`${cardClass} ${isLow ? 'border-red-400 bg-red-50' : ''}`}>
              <div className="flex justify-between items-start">
                <h3 className="font-bold text-lg">{s.name}</h3>
                {isLow && <span className="bg-red-200 text-red-800 text-xs px-2 py-1 rounded">Low Stock!</span>}
              </div>
              <p>Quantity: {s.quantity} {s.unit} (Limit: {s.low_stock_limit})</p>
              <Link href={`/inventory/recipe/${s.id}`} className="text-ember text-sm hover:underline mt-2 block">Recipes</Link>
            </article>
          )
        })}
      </section>
    </>
  )
}
