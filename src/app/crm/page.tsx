import type { Metadata } from 'next'
import Link from 'next/link'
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
import { adjustLoyalty, deleteFeedback, saveCustomer } from './actions'

export const metadata: Metadata = { title: 'CRM & Feedback' }

const NOTICES: Record<string, string> = {
  saved: 'Customer record saved.',
  points: 'Loyalty points updated.',
  deleted: 'Feedback deleted.',
}

const ERRORS: Record<string, string> = {
  invalid: 'Please enter a customer name and valid phone number (7+ digits).',
  save: 'Could not save. Please try again.',
  forbidden: 'Only Admins can delete feedback.',
}

type CustomerRow = {
  id: string
  name: string
  phone: string
  email: string
  loyalty_points: number
  notes: string
}

type FeedbackRow = {
  id: string
  customer_name: string
  phone: string
  rating: number
  comment: string
  created_at: string
}

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

function buildFollowUpHref(f: FeedbackRow) {
  const digits = String(f.phone ?? '').replace(/[^0-9]/g, '')
  const waPhone = digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : ''
  if (!waPhone) return ''
  const guestName = f.customer_name?.trim() || 'Guest'
  const text = `Hi ${guestName}, thank you for visiting BABA KA DHABA and sharing your feedback. We're sorry your recent experience wasn't great (${f.rating}/5). Please let us know how we can make it right on your next visit!`
  return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
}

export default async function CrmPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>
}) {
  const [session, lang] = await Promise.all([getSessionProfile(), getServerLang()])
  if (!session) redirect('/login')
  const { supabase, profile } = session
  const isAdmin = profile.role === 'admin'
  const m = MESSAGES[lang]

  const query = await searchParams
  const notice = typeof query.notice === 'string' ? NOTICES[query.notice] : undefined
  const errorMsg = typeof query.error === 'string' ? ERRORS[query.error] : undefined

  const [customersRes, feedbackRes] = await Promise.all([
    supabase.from('customers').select('*').order('created_at', { ascending: false }),
    supabase.from('customer_feedback').select('*').order('created_at', { ascending: false }).limit(50),
  ])

  const missingSchema =
    isMissingSchemaError(customersRes.error) || isMissingSchemaError(feedbackRes.error)

  const customers = (customersRes.data ?? []) as CustomerRow[]
  const feedbacks = (feedbackRes.data ?? []) as FeedbackRow[]
  const avgRating =
    feedbacks.length > 0
      ? (feedbacks.reduce((acc, f) => acc + f.rating, 0) / feedbacks.length).toFixed(1)
      : null
  const lowRatingCount = feedbacks.filter((f) => f.rating <= 2).length

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Growth</p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
            {m.crmTitle}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/65">
            Phone directory for repeat guests, loyalty points, and guest feedback inbox.
          </p>
        </div>
        <Link href="/feedback" target="_blank" className={ghostButtonClass}>
          Open Public Feedback Form ↗
        </Link>
      </header>

      {missingSchema && <SetupNotice moduleName="CRM & Feedback" />}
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
          <h2 className="font-serif text-2xl font-semibold text-ink">Add / Update Customer</h2>
          <form action={saveCustomer} className="mt-4 space-y-4">
            <div>
              <label htmlFor="name" className={labelClass}>Name</label>
              <input id="name" name="name" required placeholder="Rohan Mehta" className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="phone" className={labelClass}>Phone</label>
              <input id="phone" name="phone" required placeholder="9876543210" className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="email" className={labelClass}>Email (optional)</label>
              <input id="email" name="email" type="email" placeholder="rohan@example.com" className={`mt-1.5 ${inputClass}`} />
            </div>
            <div>
              <label htmlFor="notes" className={labelClass}>Preference Notes</label>
              <input id="notes" name="notes" placeholder="Less spicy / Jain food" className={`mt-1.5 ${inputClass}`} />
            </div>
            <button type="submit" disabled={missingSchema} className={`w-full ${primaryButtonClass} disabled:opacity-50`}>
              Save Customer
            </button>
          </form>
        </section>

        <section className={cardClass}>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-serif text-2xl font-semibold text-ink">Customers &amp; Loyalty</h2>
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-ink/50">
              {customers.length} saved
            </span>
          </div>

          {customers.length === 0 ? (
            <p className="text-sm text-ink/55">No customers saved yet.</p>
          ) : (
            <div className="divide-y divide-ink/10">
              {customers.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold text-ink">{c.name}</p>
                    <p className="text-xs text-ink/65">
                      {c.phone} {c.email ? `· ${c.email}` : ''}
                    </p>
                    {c.notes && <p className="text-[11px] italic text-ink/45">{c.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-moss/10 px-3 py-1 font-mono text-xs font-bold text-moss">
                      {c.loyalty_points} pts
                    </span>
                    <form action={adjustLoyalty}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="current_points" value={c.loyalty_points} />
                      <input type="hidden" name="delta" value="10" />
                      <button type="submit" className={ghostButtonClass}>+10</button>
                    </form>
                    <form action={adjustLoyalty}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="current_points" value={c.loyalty_points} />
                      <input type="hidden" name="delta" value="-10" />
                      <button type="submit" className={ghostButtonClass}>-10</button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section id="feedback-inbox" className={`${cardClass} mt-6`}>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-2xl font-semibold text-ink">Guest Feedback Inbox</h2>
          <div className="flex flex-wrap items-center gap-2">
            {lowRatingCount > 0 && (
              <span className="rounded-full border border-[#f8c6cd] bg-[#fdf5f6] px-3 py-1 text-xs font-bold text-[#c52031]">
                {lowRatingCount} {lowRatingCount === 1 ? 'review needs' : 'reviews need'} follow-up
              </span>
            )}
            {avgRating && (
              <span className="rounded-full bg-ember/15 px-3 py-1 text-xs font-bold text-ember">
                Avg {avgRating} / 5 ({feedbacks.length} reviews)
              </span>
            )}
          </div>
        </div>

        {feedbacks.length === 0 ? (
          <p className="text-sm text-ink/55">
            No feedback received yet. Share <code>/feedback</code> with guests.
          </p>
        ) : (
          <div className="space-y-2.5">
            {feedbacks.map((f) => {
              const isLow = f.rating <= 2
              const waHref = isLow ? buildFollowUpHref(f) : ''
              return (
                <div
                  key={f.id}
                  className={`flex flex-wrap items-start justify-between gap-3 rounded-xl px-4 py-3 ${
                    isLow
                      ? 'border border-[#f8c6cd] bg-[#fdf5f6]'
                      : 'border border-ink/10'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`text-sm font-semibold ${isLow ? 'text-[#c52031]' : 'text-ink'}`}>
                        {'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}
                      </p>
                      {isLow && (
                        <span className="rounded-full bg-[#c52031] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                          Needs Follow-Up
                        </span>
                      )}
                      <span className="text-sm text-ink/70">
                        {f.customer_name || 'Guest'} {f.phone ? `· ${f.phone}` : ''}
                      </span>
                      <span className="text-[11px] text-ink/45">
                        {dateFormatter.format(new Date(f.created_at))}
                      </span>
                    </div>
                    {f.comment && <p className="mt-1 text-sm text-ink/80">{f.comment}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center rounded-lg border border-[#22c55e]/40 bg-[#f0fdf4] px-3 py-1.5 text-xs font-semibold text-[#15803d] transition hover:bg-[#22c55e] hover:text-white"
                      >
                        WhatsApp Follow-Up ↗
                      </a>
                    )}
                    {isAdmin && (
                      <form action={deleteFeedback}>
                        <input type="hidden" name="id" value={f.id} />
                        <button type="submit" className={dangerButtonClass}>Delete</button>
                      </form>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}
