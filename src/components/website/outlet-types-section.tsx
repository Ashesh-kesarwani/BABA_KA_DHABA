import Link from 'next/link'
import { OUTLET_TYPES } from './catalog-data'
import { ArrowRightIcon, CheckIcon } from './icons'

export function OutletTypesSection({ compact = false }: { compact?: boolean }) {
  const items = compact ? OUTLET_TYPES.slice(0, 6) : OUTLET_TYPES

  return (
    <section className={compact ? 'mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24' : 'mx-auto max-w-6xl px-5 pb-8 sm:px-8'}>
      {compact && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
              Built for every format
            </p>
            <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              One POS designed for every kind of food business.
            </h2>
          </div>
          <Link
            href="/outlets"
            className="inline-flex w-fit items-center gap-1.5 rounded-full border border-ink/15 bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-ember hover:text-ember"
          >
            View all 10 formats
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      )}

      <div className={compact ? 'mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3' : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'}>
        {items.map((outlet) => (
          <article
            key={outlet.id}
            id={outlet.id}
            className="flex flex-col rounded-[1.75rem] border border-ink/10 bg-white p-6 transition hover:-translate-y-0.5 hover:border-ember/35 hover:shadow-[0_24px_60px_-38px_rgba(29,26,22,0.45)]"
          >
            <h3 className="font-serif text-xl font-semibold text-ink">{outlet.name}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/65">{outlet.tagline}</p>
            <ul className="mt-4 space-y-2 text-xs text-ink/75">
              {outlet.highlights.map((point) => (
                <li key={point} className="flex items-center gap-2">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-moss/10 text-moss">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  )
}
