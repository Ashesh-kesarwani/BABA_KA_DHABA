import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SetupNotice } from '@/components/setup-notice'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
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
import { createReservation, deleteReservation, updateReservationStatus } from './actions'

export const metadata: Metadata = { title: 'Reservations' }

const fmt = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

const NOTICES: Record<string, string> = {
  created: 'Table reservation saved.',
  updated: 'Reservation status updated.',
  deleted: 'Reservation deleted.',
}

const ERRORS: Record<string, string> = {
  invalid: 'Please enter a valid guest name, party size (1–50), and date/time.',
  save: 'Could not save reservation.',
}

type ReservationRow = {
  id: string
  guest_name: string
  phone: string
  party_size: number
  reserved_at: string
  table_id: string | null
  status: string
  notes: string
}

export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')
  const { supabase } = session
  const outletCtx = await resolveActiveOutlet(session)
  const m = MESSAGES[lang]

  const query = await searchParams
  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined
  const errorMsg = typeof query.error === 'string' ? ERRORS[query.error] : undefined

  let resQ = supabase.from('reservations').select('*').order('reserved_at', { ascending: true })
  let tablesQ = supabase.from('tables').select('id, name').order('name')
  if (outletCtx.activeOutletId) {
    resQ = resQ.eq('outlet_id', outletCtx.activeOutletId)
    tablesQ = tablesQ.eq('outlet_id', outletCtx.activeOutletId)
  }

  const [resList, tablesRes] = await Promise.all([resQ, tablesQ])

  const missingSchema = isMissingSchemaError(resList.error)
  const reservations = (resList.data ?? []) as ReservationRow[]
  const tables = (tablesRes.data ?? []) as { id: string; name: string }[]
  const tableNameById = new Map(tables.map((t) => [t.id, t.name]))

  return (
    <>
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
          Front Desk · {outletCtx.activeOutletName}
        </p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
          {m.reservationsTitle}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">
          Manage upcoming table bookings, party sizes, and guest seating status.
        </p>
      </header>

      {missingSchema && <SetupNotice moduleName="Reservations" />}
      {notice && (
        <p className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss">
          {notice}
        </p>
      )}
      {errorMsg && (
        <p className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errorMsg}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">New Booking</h2>
          <form action={createReservation} className="mt-4 space-y-4">
            <div>
              <label htmlFor="guest_name" className={labelClass}>Guest Name</label>
              <input id="guest_name" name="guest_name" required placeholder="Priya Kapoor" className={`mt-1.5 ${inputClass}`} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="phone" className={labelClass}>Phone</label>
                <input id="phone" name="phone" placeholder="9876543210" className={`mt-1.5 ${inputClass}`} />
              </div>
              <div>
                <label htmlFor="party_size" className={labelClass}>Guests</label>
                <input id="party_size" name="party_size" type="number" min="1" max="50" defaultValue="4" required className={`mt-1.5 ${inputClass}`} />
              </div>
            </div>
            <div>
              <label htmlFor="reserved_at" className={labelClass}>Date &amp; Time (IST)</label>
              <input id="reserved_at" name="reserved_at" type="datetime-local" required className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="table_id" className={labelClass}>Preferred Table (optional)</label>
              <select id="table_id" name="table_id" className={`mt-1.5 ${inputClass}`}>
                <option value="">Any free table</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="notes" className={labelClass}>Notes</label>
              <input id="notes" name="notes" placeholder="Birthday / window seat" className={`mt-1.5 ${inputClass}`} />
            </div>
            <button type="submit" disabled={missingSchema} className={`w-full ${primaryButtonClass} disabled:opacity-50`}>
              Save Reservation
            </button>
          </form>
        </section>

        <section className={cardClass}>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-serif text-2xl font-semibold text-ink">Bookings</h2>
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-ink/50">
              {reservations.length} total
            </span>
          </div>

          {reservations.length === 0 ? (
            <p className="text-sm text-ink/55">No reservations yet.</p>
          ) : (
            <div className="divide-y divide-ink/10">
              {reservations.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-1">
                  <div>
                    <p className="font-semibold text-ink">
                      {r.guest_name}{' '}
                      <span className="ml-1 rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold uppercase text-ember">
                        {r.party_size} guests
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-ink/65">
                      {fmt.format(new Date(r.reserved_at))}
                      {r.table_id ? ` · ${tableNameById.get(r.table_id) ?? 'Table'}` : ''}
                      {r.phone ? ` · ${r.phone}` : ''}
                    </p>
                    {r.notes && <p className="mt-0.5 text-[11px] italic text-ink/50">{r.notes}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={updateReservationStatus} className="flex items-center gap-1.5">
                      <input type="hidden" name="id" value={r.id} />
                      <select name="status" defaultValue={r.status} className="rounded-xl border border-ink/15 bg-cream/40 px-2.5 py-1.5 text-xs font-semibold">
                        <option value="booked">Booked</option>
                        <option value="seated">Seated</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <button type="submit" className={ghostButtonClass}>Update</button>
                    </form>
                    <form action={deleteReservation}>
                      <input type="hidden" name="id" value={r.id} />
                      <button type="submit" className={dangerButtonClass}>Delete</button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
