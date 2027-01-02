import type { Metadata } from 'next'
import Link from 'next/link'
import { CtaBand } from '@/components/website/cta-band'
import { ArrowRightIcon, CheckIcon } from '@/components/website/icons'

export const metadata: Metadata = {
  title: 'Partner & Reseller Program',
  description: 'Partner with BABA KA DHABA to bring modern GST billing and POS software to restaurants in your city.',
}

const TRACKS = [
  {
    name: 'Referral Partner',
    summary: 'Ideal for CAs, restaurant consultants, and kitchen equipment dealers introducing outlets.',
    perks: ['Simple referral handoff', 'Guided demo run by our team', 'Transparent onboarding updates'],
  },
  {
    name: 'Implementation Reseller',
    summary: 'Ideal for local IT teams installing printers, tablets, menus, and training staff on-site.',
    perks: ['Direct Admin setup playbooks', 'Multi-outlet onboarding workflow', 'Priority technical guidance'],
  },
  {
    name: 'Technology Partner',
    summary: 'Ideal for payment gateways, accounting apps, and delivery/hardware providers.',
    perks: ['Webhook & API collaboration', 'Listed inside /marketplace', 'Joint merchant support'],
  },
]

export default function PartnersPage() {
  return (
    <>
      <section className="pp-hero-gradient mb-10 rounded-b-[24px] px-5 pb-14 pt-12 text-center text-white sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-3xl">
          <span className="pp-dark-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
            Partners &amp; Resellers
          </span>
          <h1 className="mt-4 font-serif text-[32px] font-medium leading-[1.15] tracking-tight sm:text-5xl">
            Grow local restaurants with BABA KA DHABA.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#9eaab4] sm:text-lg">
            Whether you sell thermal printers, advise on GST filings, or consult for cafes and
            dhabas, partner with us to deliver fast cloud POS setups.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-8 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {TRACKS.map((track) => (
            <article
              key={track.name}
              className="flex flex-col rounded-xl border border-[#e5e7eb] bg-white p-7 shadow-sm"
            >
              <h2 className="font-serif text-2xl font-semibold text-ink">{track.name}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{track.summary}</p>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm text-ink/80">
                {track.perks.map((perk) => (
                  <li key={perk} className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-moss/10 text-moss">
                      <CheckIcon className="h-3.5 w-3.5" />
                    </span>
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/contact"
                className="mt-7 inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-cream transition hover:bg-ember"
              >
                Apply to Partner
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <CtaBand
        title="Interested in becoming a city partner?"
        description="Book a quick call with our team to discuss reseller onboarding and hardware bundles."
      />
    </>
  )
}
