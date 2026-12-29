import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRightIcon } from '@/components/website/icons'

export const metadata: Metadata = {
  title: 'Careers',
  description: 'Join the BABA KA DHABA team building simple, reliable restaurant POS software for India.',
}

const AREAS = [
  {
    team: 'Engineering',
    role: 'Full-Stack Next.js & Supabase Engineer',
    type: 'Remote · India',
    note: 'Build fast POS flows, realtime kitchen tools, and rock-solid SQL migrations.',
  },
  {
    team: 'Customer Success',
    role: 'Restaurant Onboarding Specialist',
    type: 'Hybrid / Remote · India',
    note: 'Help owners configure menus, GST rates, printers, and staff training.',
  },
  {
    team: 'Sales & Partnerships',
    role: 'City Partner Manager',
    type: 'Field / Remote · India',
    note: 'Run live demos for cafes, dhabas, and QSRs and grow local reseller channels.',
  },
]

export default function CareersPage() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pt-16">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Careers</p>
        <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
          Build calm software for busy kitchens.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink/70 sm:text-lg">
          We care about simple interfaces, reliable databases, and helping independent Indian
          restaurants run smoother shifts.
        </p>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {AREAS.map((item) => (
          <article
            key={item.role}
            className="flex flex-col rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.35)]"
          >
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-ember">
              {item.team}
            </span>
            <h2 className="mt-3 font-serif text-xl font-semibold text-ink">{item.role}</h2>
            <p className="mt-1 text-xs font-semibold text-moss">{item.type}</p>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-ink/65">{item.note}</p>
            <Link
              href="/contact"
              className="mt-5 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-ink hover:text-ember"
            >
              Express interest
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </article>
        ))}
      </div>

      <p className="mt-8 text-xs text-ink/55">
        Note: Roles listed above represent areas we welcome introductions for. Reach out via the
        Contact page to share your profile.
      </p>
    </section>
  )
}
