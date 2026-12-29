import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SetupNotice } from '@/components/setup-notice'
import { getSessionProfile } from '@/lib/auth'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { cardClass, dangerButtonClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'
import { addVariant, deleteVariant, saveItemMeta } from './actions'

export const metadata: Metadata = { title: 'Menu Tags & Variants' }

const NOTICES: Record<string, string> = {
  meta: 'Item tag, description & HSN save ho gaya.',
  variant: 'Variant add ho gaya.',
  deleted: 'Variant delete ho gaya.',
}

type MenuItem = { id: string; name: string; price: number }
type MetaRow = {
  menu_item_id: string
  dietary_type: string
  description: string
  hsn_code: string
  prep_minutes: number | null
}
type VariantRow = { id: string; menu_item_id: string; name: string; price: number }

export default async function MenuExtrasPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') redirect('/dashboard')
  const { supabase } = session

  const query = await searchParams
  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined
  const hasError = Boolean(query.error)

  const [itemsRes, metaRes, varRes] = await Promise.all([
    supabase.from('menu_items').select('id, name, price').order('name'),
    supabase.from('menu_item_meta').select('*'),
    supabase.from('menu_variants').select('*').order('price'),
  ])

  const missingSchema = isMissingSchemaError(metaRes.error) || isMissingSchemaError(varRes.error)
  const items = (itemsRes.data ?? []) as MenuItem[]
  const metas = new Map(((metaRes.data ?? []) as MetaRow[]).map((m) => [m.menu_item_id, m]))
  const variantsByItem = new Map<string, VariantRow[]>()
  for (const v of (varRes.data ?? []) as VariantRow[]) {
    const arr = variantsByItem.get(v.menu_item_id) ?? []
    arr.push(v)
    variantsByItem.set(v.menu_item_id, arr)
  }

  return (
    <>
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Menu Control</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
          Menu tags &amp; variants
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">
          Veg/Non-Veg tags, HSN code, prep time, description (QR menu par dikhta hai) aur
          Half/Full variants configure karein.
        </p>
      </header>

      {missingSchema && <SetupNotice moduleName="Menu Tags & Variants" />}
      {notice && (
        <p className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss">
          {notice}
        </p>
      )}
      {hasError && (
        <p className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          Save nahi ho saka. Inputs check karke dobara try karein.
        </p>
      )}

      <div className="space-y-5">
        {items.length === 0 ? (
          <p className="text-sm text-ink/60">Pehle /menu mein dishes add karein.</p>
        ) : (
          items.map((item) => {
            const meta = metas.get(item.id)
            const variants = variantsByItem.get(item.id) ?? []
            return (
              <section key={item.id} className={cardClass}>
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-serif text-2xl font-semibold text-ink">{item.name}</h2>
                  <span className="font-mono text-sm font-semibold text-ink/65">
                    Base ₹{Number(item.price).toFixed(2)}
                  </span>
                </div>

                <form action={saveItemMeta} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input type="hidden" name="menu_item_id" value={item.id} />
                  <div>
                    <label className={labelClass}>Dietary Type</label>
                    <select name="dietary_type" defaultValue={meta?.dietary_type ?? 'veg'} className={`mt-1.5 ${inputClass}`}>
                      <option value="veg">Veg</option>
                      <option value="non_veg">Non-Veg</option>
                      <option value="egg">Egg</option>
                      <option value="vegan">Vegan</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>HSN Code</label>
                    <input name="hsn_code" defaultValue={meta?.hsn_code ?? ''} placeholder="996331" className={`mt-1.5 ${inputClass}`} />
                  </div>
                  <div>
                    <label className={labelClass}>Prep (mins)</label>
                    <input name="prep_minutes" type="number" min="1" max="240" defaultValue={meta?.prep_minutes ?? ''} placeholder="15" className={`mt-1.5 ${inputClass}`} />
                  </div>
                  <div className="flex items-end">
                    <button type="submit" disabled={missingSchema} className={`w-full ${primaryButtonClass} disabled:opacity-50`}>
                      Save Details
                    </button>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-4">
                    <input
                      name="description"
                      defaultValue={meta?.description ?? ''}
                      placeholder="Short description shown on QR menu"
                      className={inputClass}
                    />
                  </div>
                </form>

                <div className="mt-5 border-t border-ink/10 pt-4">
                  <p className={labelClass}>Variants (Half / Full / Large)</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {variants.map((v) => (
                      <form key={v.id} action={deleteVariant} className="inline-flex items-center gap-2 rounded-full border border-ink/12 bg-cream/60 px-3 py-1 text-xs">
                        <input type="hidden" name="id" value={v.id} />
                        <span className="font-semibold">{v.name}</span>
                        <span className="font-mono text-moss">₹{Number(v.price).toFixed(2)}</span>
                        <button type="submit" className={dangerButtonClass}>×</button>
                      </form>
                    ))}
                  </div>
                  <form action={addVariant} className="mt-3 flex flex-wrap items-center gap-2">
                    <input type="hidden" name="menu_item_id" value={item.id} />
                    <input name="name" required placeholder="Half / Full" className="w-36 rounded-xl border border-ink/15 bg-cream/40 px-3 py-2 text-xs" />
                    <input name="price" type="number" step="0.01" min="0" required placeholder="Price ₹" className="w-28 rounded-xl border border-ink/15 bg-cream/40 px-3 py-2 text-xs" />
                    <button type="submit" disabled={missingSchema} className={`${primaryButtonClass} px-3 py-2 text-xs disabled:opacity-50`}>
                      Add Variant
                    </button>
                  </form>
                </div>
              </section>
            )
          })
        )}
      </div>
    </>
  )
}
