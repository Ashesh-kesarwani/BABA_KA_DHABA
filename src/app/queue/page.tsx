import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Brand } from '@/components/brand'
import { ElapsedTimer } from '@/components/elapsed-timer'
import { getSessionProfile } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { QueueLiveControls } from './queue-live'

export const metadata: Metadata = { title: 'Live Token Queue' }

type QueueOrder = {
  id: string
  order_number: string
  order_type: 'takeaway' | 'delivery'
  customer_name: string
  fulfillment_status: string
  created_at: string
}

export default async function QueuePage() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { supabase } = session
  const outletCtx = await resolveActiveOutlet(session)

  let q = supabase
    .from('orders')
    .select('id, order_number, order_type, customer_name, fulfillment_status, created_at')
    .in('order_type', ['takeaway', 'delivery'])
    .eq('is_deleted', false)
    .in('fulfillment_status', ['preparing', 'ready'])
    .order('created_at', { ascending: true })
    .limit(40)

  if (outletCtx.activeOutletId) {
    q = q.eq('outlet_id', outletCtx.activeOutletId)
  }

  const { data } = await q
  const orders = (data ?? []) as QueueOrder[]
  const preparing = orders.filter((o) => o.fulfillment_status === 'preparing')
  const ready = orders.filter((o) => o.fulfillment_status === 'ready')

  return (
    <div className="flex min-h-screen flex-col bg-[#08141e] text-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#09151f] px-5 py-4 sm:px-8">
        <div className="flex items-center gap-4">
          <Brand tone="dark" />
          <span className="hidden rounded-full border border-white/15 bg-[#122333] px-3 py-1 text-xs font-semibold text-[#9eaab4] sm:inline">
            {outletCtx.activeOutletName} · Order Display
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <QueueLiveControls outletId={outletCtx.activeOutletId} />
          <Link
            href="/operations"
            className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/85 transition hover:border-white hover:text-white"
          >
            ← Back to POS
          </Link>
        </div>
      </header>

      <main className="grid flex-1 gap-6 p-5 sm:p-8 lg:grid-cols-2">
        {/* PREPARING COLUMN */}
        <section className="flex flex-col rounded-2xl border border-white/10 bg-[#0d2234] p-6">
          <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-amber-300">
              Preparing
            </h1>
            <span className="rounded-full bg-amber-400/20 px-4 py-1 font-mono text-lg font-bold text-amber-200">
              {preparing.length}
            </span>
          </div>

          {preparing.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-white/15 py-16 text-center text-sm text-[#9eaab4]">
              No orders currently preparing.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {preparing.map((order) => (
                <article
                  key={order.id}
                  className="rounded-2xl border border-amber-400/25 bg-[#122333] p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      {order.order_type}
                    </span>
                    <ElapsedTimer since={order.created_at} warnAfterMins={10} dangerAfterMins={20} />
                  </div>
                  <p className="mt-3 font-mono text-4xl font-bold tracking-tight text-white">
                    {order.order_number || order.id.slice(0, 6).toUpperCase()}
                  </p>
                  {order.customer_name && (
                    <p className="mt-1 truncate text-sm font-medium text-[#cbd5e1]">
                      {order.customer_name}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* READY COLUMN */}
        <section className="flex flex-col rounded-2xl border border-emerald-400/25 bg-[#0d2234] p-6">
          <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
            <h2 className="font-serif text-3xl font-semibold tracking-tight text-emerald-300">
              Ready for Pickup
            </h2>
            <span className="rounded-full bg-emerald-400/20 px-4 py-1 font-mono text-lg font-bold text-emerald-200">
              {ready.length}
            </span>
          </div>

          {ready.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-white/15 py-16 text-center text-sm text-[#9eaab4]">
              Ready orders will flash here for counter pickup.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {ready.map((order) => (
                <article
                  key={order.id}
                  className="rounded-2xl border-2 border-emerald-400 bg-emerald-500/15 p-5 shadow-lg shadow-emerald-950/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-emerald-400 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#09151f]">
                      Ready · {order.order_type}
                    </span>
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-300" />
                  </div>
                  <p className="mt-3 font-mono text-5xl font-bold tracking-tight text-white">
                    {order.order_number || order.id.slice(0, 6).toUpperCase()}
                  </p>
                  {order.customer_name && (
                    <p className="mt-1 truncate text-base font-semibold text-emerald-100">
                      {order.customer_name}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
