import Link from 'next/link'
import { OrangeBubbles } from '@/components/ui/orange-bubbles'
import {
  CurtainReveal,
  GrowingCard,
  ShrinkingHeadline,
} from '@/components/ui/website-motion'
import { INTEGRATION_GROUPS, PRODUCT_SUITE, statusClass, statusLabel } from './catalog-data'
import { ArrowRightIcon } from './icons'

export function MarketplaceSection({ compact = false }: { compact?: boolean }) {
  const suiteItems = compact ? PRODUCT_SUITE.slice(0, 6) : PRODUCT_SUITE

  return (
    <section
      className={
        compact
          ? 'mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24'
          : 'mx-auto max-w-6xl px-5 pb-8 sm:px-8'
      }
    >
      {compact && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
              Suite &amp; Marketplace
            </p>
            <ShrinkingHeadline>
              <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
                Live modules today, clear roadmap for tomorrow.
              </h2>
            </ShrinkingHeadline>
          </div>
          <Link
            href="/marketplace"
            className="draw-underline inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-ink/15 bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-ember hover:text-ember"
          >
            Explore marketplace
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      )}

      <div
        className={
          compact
            ? 'mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3'
            : 'grid gap-5 md:grid-cols-2 lg:grid-cols-3'
        }
      >
        {suiteItems.map((item, index) => (
          <GrowingCard key={item.name} delayMs={(index % 3) * 60} className="flex">
            <article className="relative isolate flex w-full flex-col overflow-hidden rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.35)]">
              <OrangeBubbles density="subtle" />
              <div className="flex items-start justify-between gap-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink/50">
                  {item.category}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${statusClass(item.status)}`}
                >
                  {statusLabel(item.status)}
                </span>
              </div>
              <h3 className="mt-3 font-serif text-xl font-semibold text-ink">{item.name}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink/65">{item.description}</p>
              {item.href && (
                <Link
                  href={item.href}
                  className="draw-underline mt-4 inline-flex w-fit shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-ember hover:text-ink"
                >
                  Learn more
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              )}
            </article>
          </GrowingCard>
        ))}
      </div>

      {!compact && (
        <div className="mt-16">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Integrations &amp; Add-ons
          </p>
          <ShrinkingHeadline>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              Third-party connections &amp; hardware compatibility.
            </h2>
          </ShrinkingHeadline>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink/65 sm:text-base">
            Items marked <strong>Live</strong> work inside BABA KA DHABA right now. Items marked{' '}
            <strong>Partner API</strong> require official third-party credentials, merchant KYC, or
            external hardware.
          </p>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {INTEGRATION_GROUPS.map((group) => (
              <CurtainReveal key={group.category}>
                <div className="relative isolate h-full overflow-hidden rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.35)]">
                  <OrangeBubbles density="subtle" />
                  <h3 className="font-serif text-2xl font-semibold text-ink">{group.category}</h3>
                  <p className="mt-1 text-sm text-ink/65">{group.description}</p>
                  <ul className="mt-5 divide-y divide-ink/8">
                    {group.items.map((item) => (
                      <li
                        key={item.name}
                        className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div>
                          <p className="text-sm font-semibold text-ink">{item.name}</p>
                          <p className="mt-0.5 text-xs text-ink/55">{item.note}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${statusClass(item.status)}`}
                        >
                          {statusLabel(item.status)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CurtainReveal>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
