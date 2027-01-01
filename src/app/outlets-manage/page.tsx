import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SetupNotice } from '@/components/setup-notice'
import { getSessionProfile } from '@/lib/auth'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import {
  cardClass,
  dangerButtonClass,
  ghostButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from '@/app/menu/styles'
import { addOutlet, deleteOutlet, toggleOutlet } from './actions'

export const metadata: Metadata = { title: 'Outlets' }

type OutletRow = {
  id: string
  name: string
  city: string
  address: string
  phone: string
  gstin: string
  active: boolean
}

export default async function OutletsManagePage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') redirect('/dashboard')
  const { supabase } = session
  const m = MESSAGES[lang]

  const query = await searchParams
  const { data, error } = await supabase.from('outlets').select('*').order('created_at')
  const missingSchema = isMissingSchemaError(error)
  const outlets = (data ?? []) as OutletRow[]

  return (
    <>
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Chains</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
          {m.outletsManageTitle}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">
          Manage restaurant branches, addresses, phone numbers, and GSTIN details.
        </p>
      </header>

      {missingSchema && <SetupNotice moduleName="Multi-Outlet Directory" />}
      {query.notice && (
        <p className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss">
          Outlet directory updated.
        </p>
      )}
      {query.error && (
        <p className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {query.error === 'in-use'
            ? 'Cannot delete this outlet because it has linked tables, orders, bills, or staff. Pause it instead.'
            : query.error === 'invalid'
              ? 'Could not save. Outlet name is required.'
              : 'Could not update outlet. Please try again.'}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Add Outlet</h2>
          <form action={addOutlet} className="mt-4 space-y-3">
            <div>
              <label htmlFor="o-name" className={labelClass}>Branch Name</label>
              <input id="o-name" name="name" required placeholder="Baba Ka Dhaba — Civil Lines" className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="o-city" className={labelClass}>City</label>
              <input id="o-city" name="city" placeholder="Prayagraj" className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="o-address" className={labelClass}>Address</label>
              <input id="o-address" name="address" placeholder="MG Marg, Near Chowk" className={`mt-1.5 ${inputClass}`} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="o-phone" className={labelClass}>Phone</label>
                <input id="o-phone" name="phone" placeholder="9876543210" className={`mt-1.5 ${inputClass}`} />
              </div>
              <div>
                <label htmlFor="o-gstin" className={labelClass}>GSTIN</label>
                <input id="o-gstin" name="gstin" placeholder="09AAAAA..." className={`mt-1.5 ${inputClass}`} />
              </div>
            </div>
            <button type="submit" disabled={missingSchema} className={`w-full ${primaryButtonClass} disabled:opacity-50`}>
              Save Outlet
            </button>
          </form>
        </section>

        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Branches ({outlets.length})</h2>
          <div className="mt-4 divide-y divide-ink/10">
            {outlets.length === 0 ? (
              <p className="text-sm text-ink/55">No outlets added yet.</p>
            ) : (
              outlets.map((o) => (
                <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-1">
                  <div>
                    <p className="font-semibold text-ink">
                      {o.name}{' '}
                      <span
                        className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          o.active ? 'bg-moss/10 text-moss' : 'bg-ink/10 text-ink/50'
                        }`}
                      >
                        {o.active ? 'Active' : 'Paused'}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-ink/65">
                      {[o.city, o.address, o.phone].filter(Boolean).join(' · ')}
                    </p>
                    {o.gstin && <p className="font-mono text-[11px] text-ink/45">GSTIN: {o.gstin}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <form action={toggleOutlet}>
                      <input type="hidden" name="id" value={o.id} />
                      <input type="hidden" name="active" value={String(o.active)} />
                      <button type="submit" className={ghostButtonClass}>
                        {o.active ? 'Pause' : 'Activate'}
                      </button>
                    </form>
                    <form action={deleteOutlet}>
                      <input type="hidden" name="id" value={o.id} />
                      <button type="submit" className={dangerButtonClass}>Delete</button>
                    </form>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </>
  )
}
