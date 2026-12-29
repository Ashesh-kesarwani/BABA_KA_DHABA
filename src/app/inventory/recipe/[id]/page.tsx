import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { saveRecipe } from '../../actions'
import { cardClass, inputClass, primaryButtonClass } from '@/app/menu/styles'

export default async function RecipePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionProfile()
  if (!session || session.profile.role !== 'admin') redirect('/dashboard')
  const { id } = await params
  
  const { data: stock } = await session.supabase.from('stock_items').select('name').eq('id', id).single()
  const { data: items } = await session.supabase.from('menu_items').select('id, name')
  const { data: recipes } = await session.supabase.from('recipes').select('menu_item_id, quantity').eq('stock_item_id', id)

  return (
    <>
      <h1 className="font-serif text-3xl mb-6">Recipe for {stock?.name}</h1>
      <section className={cardClass}>
        <form action={saveRecipe} className="flex gap-3">
          <input type="hidden" name="stock_item_id" value={id} />
          <select name="menu_item_id" className={inputClass} required>
            {items?.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
          <input name="quantity" type="number" step="0.001" placeholder="Qty" className={inputClass} required />
          <button className={primaryButtonClass}>Add Recipe</button>
        </form>
      </section>
    </>
  )
}
