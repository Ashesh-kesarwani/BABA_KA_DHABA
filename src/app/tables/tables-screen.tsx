import Link from 'next/link'
import { ElapsedTimer } from '@/components/elapsed-timer'
import { deleteTable } from './actions'
import { AddTableForm, TableEditForm } from './table-forms'
import { cardClass, dangerButtonClass, detailsSummaryClass } from '@/app/menu/styles'
import type { DiningTable } from './types'

type TablesScreenProps = {
  tables: DiningTable[]
  occupiedTableIds: string[]
  openedAtByTable?: Record<string, string>
  pendingKotTableIds?: string[]
  isAdmin: boolean
  notice: string | null
  error: string | null
  loadError: boolean
  title?: string
}

const successClass =
  'mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800'
const errorClass =
  'mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700'

export function TablesScreen({
  tables,
  occupiedTableIds,
  openedAtByTable = {},
  pendingKotTableIds = [],
  isAdmin,
  notice,
  error,
  loadError,
  title = 'Table view',
}: TablesScreenProps) {
  const occupied = new Set(occupiedTableIds)
  const kotPending = new Set(pendingKotTableIds)

  const freeCount = tables.filter((t) => !occupied.has(t.id)).length
  const runningCount = tables.filter((t) => occupied.has(t.id) && !kotPending.has(t.id)).length
  const kotCount = tables.filter((t) => occupied.has(t.id) && kotPending.has(t.id)).length

  const grouped = new Map<string, DiningTable[]>()
  for (const t of tables) {
    const sec = t.section?.trim() || 'Main Hall'
    const list = grouped.get(sec) ?? []
    list.push(t)
    grouped.set(sec, list)
  }

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c52031]">Tables</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {title}
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#64748b]">
            {isAdmin
              ? 'Group tables by floor section, monitor live elapsed timers, and click any table to take orders.'
              : 'Click any table to take orders. Colors reflect live order & KOT status.'}
          </p>
        </div>

        {/* Status Legend Strip */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#d3dce6] bg-white px-3 py-1.5 text-[#09151f]">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Free ({freeCount})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-amber-900">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Running ({runningCount})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#f8c6cd] bg-[#fdf5f6] px-3 py-1.5 text-[#c52031]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#c52031]" />
            KOT Pending ({kotCount})
          </span>
        </div>
      </header>

      {loadError ? (
        <p role="alert" className={errorClass}>
          Could not load tables. Run the tables/orders SQL migration in Supabase and refresh the page.
        </p>
      ) : (
        <>
          {notice && <p role="status" className={successClass}>{notice}</p>}
          {error && <p role="alert" className={errorClass}>{error}</p>}

          {isAdmin && (
            <section className={`${cardClass} mb-8`}>
              <h2 className="font-serif text-lg font-semibold text-ink">Add new table</h2>
              <div className="mt-4">
                <AddTableForm />
              </div>
            </section>
          )}

          {tables.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#cbd5e1] bg-white px-6 py-12 text-center">
              <p className="font-serif text-2xl font-semibold">No tables yet.</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#64748b]">
                {isAdmin
                  ? 'Add your first table above, then click it to start taking orders.'
                  : 'Tables will appear here once an Admin adds them.'}
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {[...grouped.entries()].map(([sectionName, sectionTables]) => (
                <section key={sectionName}>
                  <div className="mb-3 flex items-center justify-between border-b border-[#e5e7eb] pb-2">
                    <h2 className="font-serif text-lg font-semibold text-ink">{sectionName}</h2>
                    <span className="text-xs font-semibold text-[#64748b]">
                      {sectionTables.length} {sectionTables.length === 1 ? 'table' : 'tables'}
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {sectionTables.map((table) => {
                      const isOccupied = occupied.has(table.id)
                      const isKotPending = isOccupied && kotPending.has(table.id)
                      const openedAt = openedAtByTable[table.id]
                      const cardTone = isKotPending
                        ? 'border-[#c52031] bg-[#fdf5f6]/60'
                        : isOccupied
                          ? 'border-amber-300 bg-amber-50/40'
                          : 'border-[#e5e7eb] bg-white'

                      return (
                        <article
                          key={table.id}
                          className={`rounded-xl border p-4 shadow-sm transition hover:shadow-md ${cardTone}`}
                        >
                          <Link
                            href={`/tables/${table.id}`}
                            className="group block focus:outline-none"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                                  {table.seats ?? 4} Seats
                                </p>
                                <h3 className="mt-0.5 font-serif text-2xl font-semibold tracking-tight text-ink transition group-hover:text-[#c52031]">
                                  {table.name}
                                </h3>
                              </div>
                              <span
                                className={
                                  isKotPending
                                    ? 'rounded-full bg-[#c52031] px-2.5 py-0.5 text-[10px] font-bold uppercase text-white'
                                    : isOccupied
                                      ? 'rounded-full bg-amber-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-950'
                                      : 'rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800'
                                }
                              >
                                {isKotPending ? 'KOT' : isOccupied ? 'Running' : 'Free'}
                              </span>
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#4b5964] group-hover:text-[#c52031]">
                                {isOccupied ? 'Open order →' : 'Start order →'}
                              </span>
                              {isOccupied && openedAt && (
                                <ElapsedTimer since={openedAt} warnAfterMins={30} dangerAfterMins={60} />
                              )}
                            </div>
                          </Link>

                          {isAdmin && (
                            <div className="mt-3 border-t border-dashed border-[#e5e7eb] pt-2.5">
                              <details>
                                <summary className={detailsSummaryClass}>Edit table</summary>
                                <div className="mt-2">
                                  <TableEditForm table={table} />
                                </div>
                              </details>
                              {!isOccupied && (
                                <form action={deleteTable} className="mt-2">
                                  <input type="hidden" name="id" value={table.id} />
                                  <button
                                    type="submit"
                                    className={dangerButtonClass}
                                    aria-label={`Delete ${table.name} table`}
                                  >
                                    Delete
                                  </button>
                                </form>
                              )}
                            </div>
                          )}
                        </article>
                      )
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}
