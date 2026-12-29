import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'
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
  created: 'New Cashier account created. They can now sign in at /login.',
  deleted: 'Cashier account deleted.',
}

const ERRORS: Record<string, string> = {
  invalid: 'Please enter a valid name and email address.',
  weak: 'Password must be at least 6 characters long.',
  exists: 'An account with this email already exists.',
  env: 'SUPABASE_SECRET_KEY is missing. Add it to .env.local and restart the server.',
  self: 'You cannot delete your own account.',
  role: 'Only Cashier accounts can be deleted here.',
  'has-records': 'This Cashier cannot be deleted because they have existing orders, KOTs, or bills.',
  create: 'Could not create Cashier account. Please try again.',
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
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') redirect('/dashboard')
  const m = MESSAGES[lang]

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
          {m.staffTitle}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">
          Create new Cashier accounts and manage existing staff logins.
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
          <p className="font-bold">Setup required: SUPABASE_SECRET_KEY</p>
          <p className="mt-1">
            To add/delete Cashiers and view emails, add{' '}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">SUPABASE_SECRET_KEY</code>{' '}
            to <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">.env.local</code>{' '}
            (Supabase Dashboard → Project Settings → API Keys → Secret key), then restart the dev
            server.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">New Cashier</h2>
          <p className="mt-1 text-xs text-ink/60">
            New accounts are automatically assigned the Cashier role.
          </p>

          <form action={createCashier} className="mt-5 space-y-4">
            <div>
              <label htmlFor="full_name" className={labelClass}>
                Full Name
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
                placeholder="At least 6 characters"
                disabled={!hasAdminKey}
                className={`mt-1.5 ${inputClass} disabled:opacity-60`}
              />
            </div>
            <button
              type="submit"
              disabled={!hasAdminKey}
              className={`w-full ${primaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              Create Cashier Account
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
              Could not load staff list. Please try again.
            </p>
          ) : staff.length === 0 ? (
            <p className="text-sm text-ink/60">No staff accounts found yet.</p>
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
