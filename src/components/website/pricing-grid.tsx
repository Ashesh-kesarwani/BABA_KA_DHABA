'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowRightIcon, CheckIcon } from './icons'

type Plan = {
  id: 'starter' | 'growth' | 'enterprise'
  name: string
  tagline: string
  monthly: number | null
  yearly: number | null
  featured?: boolean
  badge?: string
  highlights: string[]
  cta: string
}

const PLANS: Plan[] = [
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'For cafes, chai bars, and compact counters moving off paper bills.',
    monthly: 999,
    yearly: 799,
    highlights: [
      '1 outlet with Admin & Cashier logins',
      'Digital menu & category management',
      'Tables & dine-in order flow',
      'GST billing with Cash, UPI & Card',
      'Printable bills and receipts',
    ],
    cta: 'Book Starter Demo',
  },
  {
    id: 'growth',
    name: 'Growth',
    tagline: 'For busy restaurants & dhabas running a counter and live kitchen.',
    monthly: 1999,
    yearly: 1599,
    featured: true,
    badge: 'Most Popular',
    highlights: [
      'Everything in Starter',
      'Realtime kitchen screen (KOT)',
      'Inventory, recipes & low-stock alerts',
      'Printable kitchen order tickets',
      'Admin sales & payment-mode reports',
      'Top-selling dish analytics (IST)',
    ],
    cta: 'Book Growth Demo',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    tagline: 'Tailored setup for multi-outlet chains and custom workflows.',
    monthly: null,
    yearly: null,
    highlights: [
      'Everything in Growth',
      'Multi-outlet onboarding plan',
      'Dedicated menu & staff setup',
      'Priority support during shift hours',
      'In-app staff account management',
    ],
    cta: 'Talk to Our Team',
  },
]

function formatInr(amount: number) {
  return new Intl.NumberFormat('en-IN').format(amount)
}

export function PricingGrid() {
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('yearly')

  return (
    <div>
      <div className="flex justify-center">
        <div
          role="group"
          aria-label="Billing cycle"
          className="inline-flex items-center gap-1 rounded-full border border-ink/12 bg-white p-1.5 shadow-sm"
        >
          <button
            type="button"
            onClick={() => setBilling('monthly')}
            aria-pressed={billing === 'monthly'}
            className={
              billing === 'monthly'
                ? 'rounded-full bg-ink px-5 py-2 text-sm font-semibold text-cream transition'
                : 'rounded-full px-5 py-2 text-sm font-semibold text-ink/70 transition hover:text-ink'
            }
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBilling('yearly')}
            aria-pressed={billing === 'yearly'}
            className={
              billing === 'yearly'
                ? 'inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2 text-sm font-semibold text-cream transition'
                : 'inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-ink/70 transition hover:text-ink'
            }
          >
            Yearly
            <span
              className={
                billing === 'yearly'
                  ? 'rounded-full bg-ember px-2 py-0.5 text-[11px] font-bold text-white'
                  : 'rounded-full bg-ember/15 px-2 py-0.5 text-[11px] font-bold text-ember'
              }
            >
              Save 20%
            </span>
          </button>
        </div>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const price = billing === 'yearly' ? plan.yearly : plan.monthly
          const featured = Boolean(plan.featured)

          return (
            <article
              key={plan.id}
              className={
                featured
                  ? 'relative flex flex-col rounded-[2rem] border border-moss bg-moss p-7 text-cream shadow-[0_28px_80px_-36px_rgba(29,26,22,0.55)] sm:p-8'
                  : 'flex flex-col rounded-[2rem] border border-ink/10 bg-white p-7 text-ink shadow-[0_18px_50px_-38px_rgba(29,26,22,0.4)] sm:p-8'
              }
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-2xl font-semibold">{plan.name}</h2>
                {plan.badge && (
                  <span className="rounded-full bg-ember px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-white">
                    {plan.badge}
                  </span>
                )}
              </div>

              <p
                className={
                  featured
                    ? 'mt-2 text-sm leading-relaxed text-cream/75'
                    : 'mt-2 text-sm leading-relaxed text-ink/65'
                }
              >
                {plan.tagline}
              </p>

              <div className="mt-7 flex items-baseline gap-1.5">
                {price !== null ? (
                  <>
                    <span className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
                      ₹{formatInr(price)}
                    </span>
                    <span
                      className={
                        featured ? 'text-sm text-cream/70' : 'text-sm text-ink/60'
                      }
                    >
                      / outlet / month
                    </span>
                  </>
                ) : (
                  <span className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
                    Custom
                  </span>
                )}
              </div>

              <p
                className={
                  featured ? 'mt-1.5 text-xs text-cream/60' : 'mt-1.5 text-xs text-ink/50'
                }
              >
                {price !== null
                  ? billing === 'yearly'
                    ? 'Billed annually · GST extra'
                    : 'Billed monthly · GST extra'
                  : 'Scoped to your outlet count & onboarding needs'}
              </p>

              <ul className="mt-7 flex-1 space-y-3 text-sm">
                {plan.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span
                      className={
                        featured
                          ? 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ember text-white'
                          : 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-moss/10 text-moss'
                      }
                    >
                      <CheckIcon className="h-3.5 w-3.5" />
                    </span>
                    <span className={featured ? 'text-cream/90' : 'text-ink/80'}>{item}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={`/book-demo?plan=${plan.id}`}
                className={
                  featured
                    ? 'mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-ember px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-cream hover:text-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/40'
                    : 'mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 text-sm font-semibold text-cream transition hover:bg-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25'
                }
              >
                {plan.cta}
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </article>
          )
        })}
      </div>

      <p className="mt-6 text-center text-xs text-ink/55">
        Indicative pricing for single and multi-outlet setups. Exact quotes are confirmed during
        your live demo.
      </p>
    </div>
  )
}
