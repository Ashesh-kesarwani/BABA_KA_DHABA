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
import {
  assignStaffOutlet,
  createCashier,
  deleteCashier,
  updateRbacSettings,
  updateStaffRole,
} from './actions'

export const metadata: Metadata = { title: 'Staff' }

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeZone: 'Asia/Kolkata',
})

const NOTICES: Record<string, string> = {
  created: 'New staff account created with assigned role and outlet.',
  deleted: 'Cashier account deleted.',
  'rbac-updated': 'RBAC discount threshold and override PIN settings updated.',
  'role-updated': 'Staff role updated and recorded in audit logs.',
  'outlet-updated': 'Staff assigned outlet updated and logged.',
}

const ERRORS: Record<string, string> = {
  invalid: 'Please enter a valid name and email address.',
  weak: 'Password must be at least 6 characters long.',
  exists: 'An account with this email already exists.',
  env: 'SUPABASE_SECRET_KEY is missing. Add it to .env.local and restart the server.',
  self: 'You cannot delete your own account.',
  role: 'Only Cashier accounts can be deleted here.',
  threshold: 'Cashier max discount must be between 0 and 100%.',
  'pin-format': 'Manager Override PIN must be 4–8 digits.',
  'rbac-save': 'Could not update RBAC settings. Make sure the Step 2 SQL migration is run.',
  'role-update': 'Could not update staff role. Make sure the Step 2/3 SQL migrations are run.',
  'outlet-update': 'Could not update staff outlet. Make sure the Step 3 SQL migration is run.',
  'has-records': 'This Cashier cannot be deleted because they have existing orders, KOTs, or bills.',
  create: 'Could not create Cashier account. Please try again.',
}

type StaffProfile = {
  id: string
  full_name: string | null
  role: string
  outlet_id?: string | null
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

  const [profilesRes, settingsRes, hasPinRes, outletsRes] = await Promise.all([
    session.supabase
      .from('profiles')
      .select('id, full_name, role, outlet_id, created_at')
      .order('created_at', { ascending: true }),
    session.supabase
      .from('settings')
      .select('cashier_max_discount_pct')
      .eq('id', 1)
      .maybeSingle(),
    session.supabase.rpc('has_manager_pin'),
    session.supabase.from('outlets').select('id, name, city').eq('active', true).order('created_at'),
  ])
  let profiles = profilesRes.data as StaffProfile[] | null
  let loadError = profilesRes.error
  if (profilesRes.error?.code === '42703') {
    const fb = await session.supabase
      .from('profiles')
      .select('id, full_name, role, created_at')
      .order('created_at', { ascending: true })
    profiles = fb.data as StaffProfile[] | null
    loadError = fb.error
  }
  const outlets = (outletsRes.data ?? []) as { id: string; name: string; city: string }[]
  const missingOutletCol = Boolean(profilesRes.error?.code === '42703')
  const cashierMaxDiscountPct = Number(
    (settingsRes.data as { cashier_max_discount_pct?: number | string } | null)?.cashier_max_discount_pct ?? 0,
  )
  const hasManagerPin = Boolean(!hasPinRes.error && hasPinRes.data)
  const missingRbacMigration = Boolean(settingsRes.error?.code === '42703')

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

      <section className={`${cardClass} mb-6`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              RBAC Discount &amp; Override PIN
            </h2>
            <p className="mt-1 text-xs text-ink/60">
              Cashiers cannot apply manual discounts above this limit without the hashed Manager Override PIN. Default is 0%.
            </p>
          </div>
          <span
            className={
              hasManagerPin
                ? 'rounded-full bg-moss/12 px-3 py-1 text-[11px] font-bold text-moss'
                : 'rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-800'
            }
          >
            {hasManagerPin ? 'Override PIN configured' : 'No PIN set'}
          </span>
        </div>

        {missingRbacMigration && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Run <code className="rounded bg-amber-100 px-1 py-0.5">supabase/migrations/20261231010000_rbac_audit_logs.sql</code> in Supabase SQL Editor to enable RBAC controls.
          </p>
        )}

        <form action={updateRbacSettings} className="mt-4 grid gap-4 sm:grid-cols-[200px_220px_auto] sm:items-end">
          <div>
            <label htmlFor="cashier_max_discount_pct" className={labelClass}>
              Cashier Max Discount (%)
            </label>
            <input
              id="cashier_max_discount_pct"
              name="cashier_max_discount_pct"
              type="number"
              min="0"
              max="100"
              step="0.01"
              defaultValue={cashierMaxDiscountPct}
              disabled={missingRbacMigration}
              className={`mt-1.5 ${inputClass} disabled:opacity-60`}
            />
          </div>
          <div>
            <label htmlFor="manager_pin" className={labelClass}>
              {hasManagerPin ? 'Rotate Override PIN (optional)' : 'Set Override PIN (4–8 digits)'}
            </label>
            <input
              id="manager_pin"
              name="manager_pin"
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={8}
              placeholder="e.g. 4829"
              disabled={missingRbacMigration}
              className={`mt-1.5 font-mono tracking-[0.2em] ${inputClass} disabled:opacity-60`}
            />
          </div>
          <button
            type="submit"
            disabled={missingRbacMigration}
            className={`${primaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Save RBAC Settings
          </button>
        </form>
      </section>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <section className={cardClass}>
          <h2 className="font-serif text-2xl font-semibold text-ink">New Staff Login</h2>
          <p className="mt-1 text-xs text-ink/60">
            Create a Manager, Cashier, or Kitchen POS account and assign their outlet.
          </p>

          <form action={createCashier} className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new_role" className={labelClass}>Role</label>
                <select
                  id="new_role"
                  name="role"
                  defaultValue="cashier"
                  disabled={!hasAdminKey}
                  className={`mt-1.5 ${inputClass} disabled:opacity-60`}
                >
                  <option value="cashier">Cashier</option>
                  <option value="kitchen">Kitchen</option>
                  <option value="manager">Manager</option>
                </select>
              </div>
              <div>
                <label htmlFor="new_outlet" className={labelClass}>Outlet</label>
                <select
                  id="new_outlet"
                  name="outlet_id"
                  defaultValue={outlets[0]?.id ?? ''}
                  disabled={!hasAdminKey || missingOutletCol || outlets.length === 0}
                  className={`mt-1.5 ${inputClass} disabled:opacity-60`}
                >
                  {outlets.length === 0 ? (
                    <option value="">Default Outlet</option>
                  ) : (
                    outlets.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}{o.city ? ` (${o.city})` : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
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
              Create Staff Account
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
                const isManagerMember = member.role === 'manager'
                const isKitchenMember = member.role === 'kitchen'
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
                              : isManagerMember
                                ? 'bg-amber-100 text-amber-800'
                                : isKitchenMember
                                  ? 'bg-orange-100 text-orange-800'
                                  : 'bg-moss/10 text-moss'
                          }`}
                        >
                          {isAdminMember
                            ? 'Admin'
                            : isManagerMember
                              ? 'Manager'
                              : isKitchenMember
                                ? 'Kitchen'
                                : 'Cashier'}
                        </span>
                      </div>
                      {email && <p className="mt-0.5 truncate text-xs text-ink/65">{email}</p>}
                      <p className="mt-0.5 text-[11px] text-ink/45">Joined {joined}</p>
                    </div>

                    {isAdminMember ? (
                      <span className="text-xs font-medium text-ink/40">All outlets</span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {!missingOutletCol && outlets.length > 0 && (
                          <form action={assignStaffOutlet} className="flex items-center gap-1.5">
                            <input type="hidden" name="id" value={member.id} />
                            <select
                              name="outlet_id"
                              defaultValue={member.outlet_id ?? outlets[0]?.id ?? ''}
                              className="rounded-xl border border-ink/15 bg-cream/40 px-2.5 py-1.5 text-[11px] font-semibold"
                            >
                              {outlets.map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="submit"
                              className="rounded-xl border border-ink/15 bg-white px-2.5 py-1.5 text-[11px] font-bold text-ink transition hover:border-ember hover:text-ember"
                            >
                              Assign
                            </button>
                          </form>
                        )}
                        {!missingRbacMigration && (
                          <form action={updateStaffRole} className="flex items-center gap-1.5">
                            <input type="hidden" name="id" value={member.id} />
                            <select
                              name="role"
                              defaultValue={member.role}
                              className="rounded-xl border border-ink/15 bg-cream/40 px-2.5 py-1.5 text-[11px] font-semibold"
                            >
                              <option value="cashier">Cashier</option>
                              <option value="kitchen">Kitchen</option>
                              <option value="manager">Manager</option>
                            </select>
                            <button
                              type="submit"
                              className="rounded-xl border border-ink/15 bg-white px-2.5 py-1.5 text-[11px] font-bold text-ink transition hover:border-ember hover:text-ember"
                            >
                              Set Role
                            </button>
                          </form>
                        )}
                        {hasAdminKey && member.role === 'cashier' && (
                          <details className="text-right">
                            <summary className={detailsSummaryClass}>Delete</summary>
                            <form action={deleteCashier} className="mt-2 flex items-center gap-2">
                              <input type="hidden" name="id" value={member.id} />
                              <button type="submit" className={dangerButtonClass}>
                                Confirm delete
                              </button>
                            </form>
                          </details>
                        )}
                      </div>
                    )}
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
