import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  cardClass,
  dangerButtonClass,
  detailsSummaryClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from '@/app/menu/styles'
import { createCashier, deleteCashier } from './actions'

export const metadata: Metadata = { title: 'Staff' }

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeZone: 'Asia/Kolkata',
})

const NOTICES: Record<string, string> = {
  created: 'Naya Cashier account ban gaya hai. Ab woh /login se login kar sakta hai.',
  deleted: 'Cashier account delete ho gaya hai.',
}

const ERRORS: Record<string, string> = {
  invalid: 'Naam aur sahi email enter karein.',
  weak: 'Password kam se kam 6 characters ka hona chahiye.',
  exists: 'Is email se account pehle se bana hua hai.',
  env: 'SUPABASE_SECRET_KEY missing hai. .env.local mein key add karke server restart karein.',
  self: 'Apna khud ka account delete nahi kar sakte.',
  role: 'Sirf Cashier accounts yahan se delete ho sakte hain.',
  'has-records': 'Ye Cashier delete nahi ho sakta kyunki iske orders, KOTs ya bills maujood hain.',
  create: 'Cashier account banane mein error aaya. Dobara try karein.',
}

type StaffProfile = {
  id: string
  full_name: string | null
  role: string
  created_at: string
}

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') redirect('/dashboard')

  const query = await searchParams
  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined
  const error = typeof query.error === 'string' ? ERRORS[query.error] : undefined

  const { data: profiles, error: loadError } = await session.supabase
    .from('profiles')
    .select('id, full_name, role, created_at')
    .order('created_at', { ascending: true })

  const admin = createAdminClient()
  const hasAdminKey = Boolean(admin)
  const emailById = new Map<string, string>()

  if (admin) {
    const { data: usersData } = await admin.auth.admin.listUsers({ perPage: 200 })
    for (const user of usersData?.users ?? []) {
      if (user.email) emailById.set(user.id, user.email)
    }
  }

  const staff = (profiles ?? []) as StaffProfile[]

  return (
    <>
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Staff</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
          Staff accounts
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">
          Naye Cashier accounts banayein aur existing staff ko manage karein.
        </p>
      </header>

      {notice && (
        <p
          role="status"
          className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss"
        >
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </p>
      )}
      {!hasAdminKey && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-bold">Setup baaki hai: SUPABASE_SECRET_KEY</p>
          <p className="mt-1">
            Cashier add/delete karne aur email dekhne ke liye{' '}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">.env.local</code> mein{' '}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">SUPABASE_SECRET_KEY</code>{' '}
            add karein (Supabase Dashboard → Project Settings → API Keys → Secret key), phir dev
            server restart karein.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">Naya Cashier</h2>
          <p className="mt-1 text-xs text-ink/60">
            Account automatically Cashier role ke saath banega.
          </p>

          <form action={createCashier} className="mt-5 space-y-4">
            <div>
              <label htmlFor="full_name" className={labelClass}>
                Naam
              </label>
              <input
                id="full_name"
                name="full_name"
                type="text"
                required
                maxLength={80}
                placeholder="Ravi Sharma"
                disabled={!hasAdminKey}
                className={`mt-1.5 ${inputClass} disabled:opacity-60`}
              />
            </div>
            <div>
              <label htmlFor="email" className={labelClass}>
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="off"
                placeholder="cashier@restaurant.com"
                disabled={!hasAdminKey}
                className={`mt-1.5 ${inputClass} disabled:opacity-60`}
              />
            </div>
            <div>
              <label htmlFor="password" className={labelClass}>
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="Kam se kam 6 characters"
                disabled={!hasAdminKey}
                className={`mt-1.5 ${inputClass} disabled:opacity-60`}
              />
            </div>
            <button
              type="submit"
              disabled={!hasAdminKey}
              className={`w-full ${primaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              Cashier Account Banayein
            </button>
          </form>
        </section>

        <section className={cardClass}>
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2 className="font-serif text-2xl font-semibold text-ink">All staff</h2>
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-ink/50">
              {staff.length} accounts
            </span>
          </div>

          {loadError ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              Staff list load nahi ho saki. Dobara try karein.
            </p>
          ) : staff.length === 0 ? (
            <p className="text-sm text-ink/60">Abhi koi staff account nahi hai.</p>
          ) : (
            <div className="divide-y divide-ink/10">
              {staff.map((member) => {
                const isAdminMember = member.role === 'admin'
                const email = emailById.get(member.id)
                const joined = dateFormatter.format(new Date(member.created_at))

                return (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink">{member.full_name || 'User'}</p>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${
                            isAdminMember
                              ? 'bg-ember/15 text-ember'
                              : 'bg-moss/10 text-moss'
                          }`}
                        >
                          {isAdminMember ? 'Admin' : 'Cashier'}
                        </span>
                      </div>
                      {email && <p className="mt-0.5 truncate text-xs text-ink/65">{email}</p>}
                      <p className="mt-0.5 text-[11px] text-ink/45">Joined {joined}</p>
                    </div>

                    {isAdminMember ? (
                      <span className="text-xs font-medium text-ink/40">Protected</span>
                    ) : hasAdminKey ? (
                      <details className="text-right">
                        <summary className={detailsSummaryClass}>Delete</summary>
                        <form action={deleteCashier} className="mt-2 flex items-center gap-2">
                          <input type="hidden" name="id" value={member.id} />
                          <button type="submit" className={dangerButtonClass}>
                            Confirm delete
                          </button>
                        </form>
                      </details>
                    ) : null}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
