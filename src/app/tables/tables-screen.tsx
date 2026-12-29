import Link from 'next/link'
import { deleteTable } from './actions'
import { AddTableForm, TableEditForm } from './table-forms'
import {
  cardClass,
  dangerButtonClass,
  detailsSummaryClass,
} from '@/app/menu/styles'
import type { DiningTable } from './types'

type TablesScreenProps = {
  tables: DiningTable[]
  occupiedTableIds: string[]
  isAdmin: boolean
  notice: string | null
  error: string | null
  loadError: boolean
}

const successClass =
  'mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800'
const errorClass =
  'mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700'

export function TablesScreen({
  tables,
  occupiedTableIds,
  isAdmin,
  notice,
  error,
  loadError,
}: TablesScreenProps) {
  const occupied = new Set(occupiedTableIds)

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Tables</p>
          <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            Table view
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/65">
            {isAdmin
              ? 'Tables add, edit ya delete karein. Table par click karke order lein.'
              : 'Table par click karke order lein. Tables change sirf Admin kar sakta hai.'}
          </p>
        </div>
        <span
          className={
            isAdmin
              ? 'rounded-full bg-moss px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-cream'
              : 'rounded-full border border-ink/15 bg-white/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink/65'
          }
        >
          {isAdmin ? 'Admin access' : 'Order access'}
        </span>
      </header>

      {loadError ? (
        <p role="alert" className={errorClass}>
          Tables load nahi hue. Supabase mein tables/orders SQL migration run karein, phir page refresh karein.
        </p>
      ) : (
        <>
          {notice && <p role="status" className={successClass}>{notice}</p>}
          {error && <p role="alert" className={errorClass}>{error}</p>}

          {isAdmin && (
            <section className={`${cardClass} mb-8`}>
              <h2 className="font-serif text-xl font-semibold">Naya table add karein</h2>
              <p className="mt-1 text-xs leading-relaxed text-ink/65">
                Har table ka naam unique hona chahiye.
              </p>
              <div className="mt-5">
                <AddTableForm />
              </div>
            </section>
          )}

          {tables.length === 0 ? (
            <div className="rounded-[1.75rem] border border-dashed border-ink/15 bg-white/60 px-6 py-12 text-center">
              <p className="font-serif text-2xl font-semibold">Abhi koi table nahi hai.</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink/65">
                {isAdmin
                  ? 'Upar se pehla table add karein, phir us par click karke order lein.'
                  : 'Admin jab tables add karega, wo yahan dikhne lagenge.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {tables.map((table) => {
                const isOccupied = occupied.has(table.id)
                return (
                  <article key={table.id} className={cardClass}>
                    <Link
                      href={`/tables/${table.id}`}
                      className="group block rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink/50">
                            Table
                          </p>
                          <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight transition group-hover:text-ember">
                            {table.name}
                          </h2>
                        </div>
                        <span
                          className={
                            isOccupied
                              ? 'rounded-full bg-ember/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ember ring-1 ring-inset ring-ember/25'
                              : 'rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800 ring-1 ring-inset ring-emerald-600/20'
                          }
                        >
                          {isOccupied ? 'Occupied' : 'Khaali'}
                        </span>
                      </div>
                      <p className="mt-4 text-sm font-semibold text-ink/70 transition group-hover:text-ember">
                        {isOccupied ? 'Order dekhein / update karein' : 'Order shuru karein'} →
                      </p>
                    </Link>

                    {isAdmin && (
                      <div className="mt-4 border-t border-dashed border-ink/10 pt-3">
                        <details>
                          <summary className={detailsSummaryClass}>Table edit karein</summary>
                          <div className="mt-3">
                            <TableEditForm table={table} />
                          </div>
                        </details>
                        <div className="mt-3">
                          {isOccupied ? (
                            <p className="text-[11px] font-medium text-ink/65">
                              Table delete karne ke liye pehle order hata dein.
                            </p>
                          ) : (
                            <form action={deleteTable}>
                              <input type="hidden" name="id" value={table.id} />
                              <button
                                type="submit"
                                className={dangerButtonClass}
                                aria-label={`${table.name} table delete karein`}
                              >
                                Delete table
                              </button>
                            </form>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}
    </>
  )
}
