import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { VoidControls } from '@/components/void-controls'
import { voidKotAction } from '@/app/billing/actions'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
import { markKotReady } from './actions'
import { KitchenRealtime } from './kitchen-realtime'

export const metadata: Metadata = { title: 'Kitchen' }

const notices: Record<string, string> = {
  ready: 'KOT marked as ready.',
  kot_voided: 'KOT soft-voided and logged in audit trail.',
}

const errors: Record<string, string> = {
  kot_missing: 'KOT not found. Please refresh the page.',
  forbidden: 'Please sign in again.',
  pin: 'Invalid Manager/Admin Override PIN.',
  pin_required: 'Manager/Admin Override PIN is required to void a KOT.',
  reason: 'A reason is required to void a KOT.',
  failed: 'Could not update KOT. Please try again.',
}

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

type KotRow = {
  id: string
  kot_number: string
  table_name: string
  order_type?: string | null
  status: 'pending' | 'ready' | 'voided'
  created_at: string
}

type KotItemRow = {
  kot_id: string
  item_name: string
  quantity: number
  station?: string | null
}

type KotWithItems = KotRow & {
  orderType: 'dine_in' | 'takeaway' | 'delivery'
  items: { item_name: string; quantity: number }[]
}

const ORDER_TYPE_META: Record<string, { label: string; className: string }> = {
  dine_in: { label: 'Dine-In', className: 'bg-cream text-ink/75 border border-ink/10' },
  takeaway: { label: 'Takeaway', className: 'bg-ember/15 text-ember border border-ember/25' },
  delivery: { label: 'Delivery', className: 'bg-moss/15 text-moss border border-moss/25' },
}

function resolveOrderType(kot: KotRow): 'dine_in' | 'takeaway' | 'delivery' {
  if (kot.order_type === 'takeaway' || kot.order_type === 'delivery' || kot.order_type === 'dine_in') {
    return kot.order_type
  }
  const lower = kot.table_name.toLowerCase()
  if (lower.startsWith('takeaway')) return 'takeaway'
  if (lower.startsWith('delivery')) return 'delivery'
  return 'dine_in'
}

const successClass =
  'mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900'
const errorClass =
  'mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700'

function KotCard({ kot, isPriv }: { kot: KotWithItems; isPriv: boolean }) {
  const isPending = kot.status === 'pending'
  const isVoided = kot.status === 'voided'
  const typeMeta = ORDER_TYPE_META[kot.orderType] ?? ORDER_TYPE_META.dine_in
  return (
    <article className={`rounded-[1.75rem] border bg-white p-5 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.38)] ${isVoided ? 'border-red-200 opacity-75' : 'border-ink/10'}`}>
      <header className="flex items-start justify-between gap-3 border-b border-dashed border-ink/10 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <p className={`font-mono text-xs font-bold ${isVoided ? 'line-through text-ink/45' : 'text-ink/60'}`}>{kot.kot_number}</p>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${typeMeta.className}`}>
              {typeMeta.label}
            </span>
          </div>
          <h3 className="mt-1.5 font-serif text-2xl font-semibold text-ink">{kot.table_name}</h3>
          <p className="mt-1 text-xs text-ink/60">
            {dateFormatter.format(new Date(kot.created_at))}
          </p>
        </div>
        <span
          className={
            isVoided
              ? 'rounded-full bg-red-100 px-3 py-1 text-[11px] font-bold text-red-700'
              : isPending
                ? 'rounded-full bg-ember/15 px-3 py-1 text-[11px] font-bold text-ember'
                : 'rounded-full bg-moss/12 px-3 py-1 text-[11px] font-bold text-moss'
          }
        >
          {isVoided ? 'Voided' : isPending ? 'Pending' : 'Ready'}
        </span>
      </header>

      <ul className="mt-4 space-y-2">
        {kot.items.map((item, index) => (
          <li
            key={`${item.item_name}-${index}`}
            className="flex items-center justify-between gap-3 text-sm"
          >
            <span className="font-medium text-ink">{item.item_name}</span>
            <span className="rounded-lg bg-cream px-2.5 py-1 text-xs font-bold text-ink">
              × {item.quantity}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-dashed border-ink/10 pt-4">
        {isPending && (
          <form action={markKotReady}>
            <input type="hidden" name="kot_id" value={kot.id} />
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-xl bg-moss px-3.5 py-2 text-xs font-bold text-cream transition hover:bg-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-moss/25"
            >
              Mark ready
            </button>
          </form>
        )}
        <Link
          href={`/kots/${kot.id}`}
          className="inline-flex items-center justify-center rounded-xl border border-ink/15 bg-white px-3.5 py-2 text-xs font-bold text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
        >
          Print view
        </Link>
        {!isVoided && (
          <VoidControls
            entityType="kot"
            entityId={kot.id}
            status={kot.status}
            isPriv={isPriv}
            returnTo="/kitchen"
            voidAction={voidKotAction}
            compact
          />
        )}
      </div>
    </article>
  )
}

export default async function KitchenPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string; void_notice?: string; void_error?: string; station?: string; order_type?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')
  const m = MESSAGES[lang]

  const { supabase, profile } = session
  const isPriv = isAdminOrManagerRole(profile.role)
  const [kotsResult, itemsWithStationResult, menuItemsRes, stationsRes] = await Promise.all([
    supabase
      .from('kots')
      .select('id, kot_number, table_name, order_type, status, created_at')
      .order('created_at', { ascending: false }),
    supabase
      .from('kot_items')
      .select('kot_id, item_name, quantity, station')
      .order('created_at'),
    supabase.from('menu_items').select('id, name'),
    supabase.from('menu_item_gst_stations').select('menu_item_id, station'),
  ])

  let kotRowsData = (kotsResult.data ?? []) as KotRow[]
  let kotRowsError = kotsResult.error
  if (kotsResult.error?.code === '42703') {
    const fallbackKots = await supabase
      .from('kots')
      .select('id, kot_number, table_name, status, created_at')
      .order('created_at', { ascending: false })
    kotRowsData = (fallbackKots.data ?? []) as KotRow[]
    kotRowsError = fallbackKots.error
  }

  let itemsResultData = (itemsWithStationResult.data ?? []) as KotItemRow[]
  let itemsResultError = itemsWithStationResult.error
  if (itemsWithStationResult.error?.code === '42703') {
    const fallback = await supabase
      .from('kot_items')
      .select('kot_id, item_name, quantity')
      .order('created_at')
    itemsResultData = (fallback.data ?? []) as KotItemRow[]
    itemsResultError = fallback.error
  }

  const query = await searchParams
  const stationFilter =
    typeof query.station === 'string' && ['kitchen', 'bar', 'dessert', 'bakery'].includes(query.station)
      ? query.station
      : 'all'
  const typeFilter =
    typeof query.order_type === 'string' && ['dine_in', 'takeaway', 'delivery'].includes(query.order_type)
      ? query.order_type
      : 'all'
  const noticeKey = query.void_notice ?? query.notice
  const errorKey = query.void_error ?? query.error
  const notice = noticeKey ? notices[noticeKey] ?? null : null
  const error = errorKey
    ? errors[errorKey] ?? 'Something went wrong. Please try again.'
    : null
  const loadError = Boolean(kotRowsError || itemsResultError)

  const itemIdByName = new Map(
    ((menuItemsRes.data ?? []) as { id: string; name: string }[]).map((mi) => [mi.name.toLowerCase(), mi.id]),
  )
  const stationByItemId = new Map(
    ((stationsRes.data ?? []) as { menu_item_id: string; station: string }[]).map((s) => [s.menu_item_id, s.station]),
  )

  const itemsByKot = new Map<string, { item_name: string; quantity: number }[]>()
  for (const item of itemsResultData) {
    if (stationFilter !== 'all') {
      const storedStation = item.station
      const fallbackId = itemIdByName.get(item.item_name.toLowerCase())
      const st = storedStation ?? (fallbackId ? stationByItemId.get(fallbackId) ?? 'kitchen' : 'kitchen')
      if (st !== stationFilter) continue
    }
    const list = itemsByKot.get(item.kot_id) ?? []
    list.push({ item_name: item.item_name, quantity: item.quantity })
    itemsByKot.set(item.kot_id, list)
  }

  const kots: KotWithItems[] = kotRowsData
    .map((kot) => ({
      ...kot,
      orderType: resolveOrderType(kot),
      items: itemsByKot.get(kot.id) ?? [],
    }))
    .filter((kot) => (stationFilter === 'all' || kot.items.length > 0) && (typeFilter === 'all' || kot.orderType === typeFilter))
  const pendingKots = kots.filter((kot) => kot.status === 'pending')
  const readyKots = kots.filter((kot) => kot.status === 'ready')
  const voidedKots = kots.filter((kot) => kot.status === 'voided')

  function buildKitchenHref(nextStation: string, nextType: string) {
    const params = new URLSearchParams()
    if (nextStation !== 'all') params.set('station', nextStation)
    if (nextType !== 'all') params.set('order_type', nextType)
    const qs = params.toString()
    return qs ? `/kitchen?${qs}` : '/kitchen'
  }

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Kitchen</p>
          <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            {m.kitchenTitle}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/65">
            New KOTs appear here automatically. Mark pending KOTs as ready.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <KitchenRealtime />
          <span className="rounded-full border border-ink/15 bg-white/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink/65">
            {profile.role === 'admin' ? 'Admin access' : 'Kitchen access'}
          </span>
        </div>
      </header>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: 'All Stations' },
            { key: 'kitchen', label: 'Kitchen' },
            { key: 'bar', label: 'Bar' },
            { key: 'dessert', label: 'Dessert' },
            { key: 'bakery', label: 'Bakery' },
          ].map((st) => (
            <Link
              key={st.key}
              href={buildKitchenHref(st.key, typeFilter)}
              className={
                stationFilter === st.key
                  ? 'rounded-full bg-ember px-4 py-1.5 text-xs font-bold text-cream'
                  : 'rounded-full border border-ink/15 bg-white px-4 py-1.5 text-xs font-bold text-ink/70 hover:border-ember hover:text-ember'
              }
            >
              {st.label}
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: 'All Types' },
            { key: 'dine_in', label: 'Dine-In' },
            { key: 'takeaway', label: 'Takeaway' },
            { key: 'delivery', label: 'Delivery' },
          ].map((ot) => (
            <Link
              key={ot.key}
              href={buildKitchenHref(stationFilter, ot.key)}
              className={
                typeFilter === ot.key
                  ? 'rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-cream'
                  : 'rounded-full border border-ink/15 bg-white px-3.5 py-1.5 text-xs font-bold text-ink/70 hover:border-ember hover:text-ember'
              }
            >
              {ot.label}
            </Link>
          ))}
        </div>
      </div>

      {loadError && (
        <p role="alert" className={errorClass}>
          Could not load KOT data. Run the KOT SQL migration in Supabase and refresh the page.
        </p>
      )}
      {notice && <p role="status" className={successClass}>{notice}</p>}
      {error && <p role="alert" className={errorClass}>{error}</p>}

      {!loadError && kots.length === 0 && (
        <div className="rounded-[1.75rem] border border-dashed border-ink/15 bg-white/60 px-6 py-12 text-center">
          <p className="font-serif text-2xl font-semibold">No KOTs yet.</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink/65">
            Open a table, save an order, then click Send to Kitchen.
          </p>
        </div>
      )}

      {!loadError && kots.length > 0 && (
        <div className="space-y-10">
          <section>
            <div className="mb-4 flex items-center gap-2">
              <h2 className="font-serif text-2xl font-semibold">Pending</h2>
              <span className="rounded-full bg-ember/20 px-2.5 py-0.5 text-xs font-bold text-ember">
                {pendingKots.length}
              </span>
            </div>
            {pendingKots.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-ink/15 bg-white/60 px-5 py-6 text-sm text-ink/60">
                No pending KOTs.
              </p>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {pendingKots.map((kot) => (
                  <KotCard key={kot.id} kot={kot} isPriv={isPriv} />
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-4 flex items-center gap-2">
              <h2 className="font-serif text-2xl font-semibold">Ready</h2>
              <span className="rounded-full bg-moss/12 px-2.5 py-0.5 text-xs font-bold text-moss">
                {readyKots.length}
              </span>
            </div>
            {readyKots.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-ink/15 bg-white/60 px-5 py-6 text-sm text-ink/60">
                No ready KOTs yet.
              </p>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {readyKots.map((kot) => (
                  <KotCard key={kot.id} kot={kot} isPriv={isPriv} />
                ))}
              </div>
            )}
          </section>

          {voidedKots.length > 0 && (
            <section>
              <div className="mb-4 flex items-center gap-2">
                <h2 className="font-serif text-2xl font-semibold text-red-700">Voided</h2>
                <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700">
                  {voidedKots.length}
                </span>
              </div>
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {voidedKots.map((kot) => (
                  <KotCard key={kot.id} kot={kot} isPriv={isPriv} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  )
}
