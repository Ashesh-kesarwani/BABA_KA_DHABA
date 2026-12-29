import type { Metadata } from 'next'
import { SetupNotice } from '@/components/setup-notice'
import { createClient } from '@/lib/supabase/server'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import { QrMenuClient, type QrMenuItem } from './qr-menu-client'

export const metadata: Metadata = { title: 'Order Menu' }

export default async function QrOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ tableId: string }>
  searchParams: Promise<{ placed?: string; error?: string }>
}) {
  const { tableId } = await params
  const query = await searchParams
  const supabase = await createClient()

  const { data, error } = await supabase.rpc('get_public_qr_menu', { p_table_id: tableId })
  const missingSchema = isMissingSchemaError(error)
  const payload = (data ?? null) as { table_name: string; items: QrMenuItem[] } | null

  return (
    <div className="min-h-screen bg-cream text-ink">
      <main className="mx-auto max-w-2xl px-5 py-10">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">QR Menu</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-ink">
          {payload ? payload.table_name : 'Digital Menu'}
        </h1>

        {missingSchema ? (
          <div className="mt-6">
            <SetupNotice moduleName="QR Scan & Order" />
          </div>
        ) : !payload ? (
          <p className="mt-6 rounded-2xl border border-ink/10 bg-white p-6 text-sm text-ink/65">
            This table QR link is invalid. Please ask staff for assistance.
          </p>
        ) : query.placed === '1' ? (
          <div className="mt-6 rounded-[1.75rem] border border-moss/25 bg-moss/10 p-6 text-moss">
            <h2 className="font-serif text-2xl font-semibold">Order Sent!</h2>
            <p className="mt-1 text-sm">
              Your order has been sent to the counter. Staff will confirm it shortly.
            </p>
          </div>
        ) : (
          <div className="mt-6">
            {query.error && (
              <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                Could not submit order. Please try again.
              </p>
            )}
            <QrMenuClient tableId={tableId} items={payload.items ?? []} />
          </div>
        )}
      </main>
    </div>
  )
}
