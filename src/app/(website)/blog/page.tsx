import type { Metadata } from 'next'
import Link from 'next/link'
import { CtaBand } from '@/components/website/cta-band'
import { ArrowRightIcon } from '@/components/website/icons'

export const metadata: Metadata = {
  title: 'Blog & Resources',
  description: 'Practical guides on GST restaurant billing, KOT kitchen flow, inventory control, and daily POS operations.',
}

const ARTICLES = [
  {
    tag: 'Operations',
    read: '4 min read',
    title: 'How separating KOT batches cuts wrong orders during dinner rush',
    summary:
      'Sending only newly added items to the kitchen prevents duplicate preparation and keeps cooks focused on fresh tickets.',
    href: '/features#kot',
  },
  {
    tag: 'GST & Billing',
    read: '5 min read',
    title: 'CGST vs SGST on Indian restaurant bills: a quick checklist',
    summary:
      'Set your GST slab once, apply discounts before tax calculation, and export clean monthly CSV summaries for your CA.',
    href: '/features#billing',
  },
  {
    tag: 'Inventory',
    read: '4 min read',
    title: 'Recipe-linked stock deduction: stop silent kitchen leakage',
    summary:
      'Pair every bestselling dish with raw material quantities and log daily wastage so purchase orders match real usage.',
    href: '/features#inventory',
  },
  {
    tag: 'Team Access',
    read: '3 min read',
    title: 'Why every restaurant should separate Admin and Cashier logins',
    summary:
      'Let counter staff move fast on orders and billing while locking menu prices, GST settings, reports, and staff management.',
    href: '/features#staff',
  },
]

const GLOSSARY = [
  { term: 'KOT', def: 'Kitchen Order Ticket — the price-free preparation slip sent to the kitchen.' },
  { term: 'KDS', def: 'Kitchen Display System — a live digital screen replacing paper kitchen tickets.' },
  { term: 'CGST / SGST', def: 'Central and State GST halves applied equally on intra-state dine-in bills.' },
  { term: 'PO (Purchase Order)', def: 'A stock-in record capturing raw material received from a vendor.' },
]

export default function BlogPage() {
  return (
    <>
      <section className="pp-hero-gradient mb-10 rounded-b-[24px] px-5 pb-14 pt-12 text-center text-white sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-3xl">
          <span className="pp-dark-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
            Blog &amp; Resources
          </span>
          <h1 className="mt-4 font-serif text-[32px] font-medium leading-[1.15] tracking-tight sm:text-5xl">
            Playbooks for calmer restaurant shifts.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#9eaab4] sm:text-lg">
            Short practical guides on kitchen tickets, GST billing, stock recipes, and role-based
            POS operations.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-10 sm:px-8">
        <div className="grid gap-5 md:grid-cols-2">
          {ARTICLES.map((article) => (
            <article
              key={article.title}
              className="flex flex-col rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.35)]"
            >
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.14em]">
                <span className="text-ember">{article.tag}</span>
                <span className="text-ink/45">{article.read}</span>
              </div>
              <h2 className="mt-3 font-serif text-2xl font-semibold text-ink">{article.title}</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink/65">{article.summary}</p>
              <Link
                href={article.href}
                className="mt-5 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-moss hover:text-ember"
              >
                Explore module
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-8 sm:px-8">
        <div className="rounded-[2rem] border border-ink/10 bg-white p-7 sm:p-9">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Glossary</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-ink">POS terms explained</h2>
          <dl className="mt-6 grid gap-5 sm:grid-cols-2">
            {GLOSSARY.map((item) => (
              <div key={item.term} className="rounded-2xl bg-cream/60 p-4">
                <dt className="font-mono text-sm font-bold text-ink">{item.term}</dt>
                <dd className="mt-1 text-sm text-ink/70">{item.def}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <CtaBand />
    </>
  )
}
