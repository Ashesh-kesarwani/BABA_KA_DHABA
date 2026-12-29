import type { Metadata } from 'next'
import { CtaBand } from '@/components/website/cta-band'
import { MarketplaceSection } from '@/components/website/marketplace-section'

export const metadata: Metadata = {
  title: 'Marketplace & Integrations',
  description:
    'Explore the BABA KA DHABA product suite, planned add-ons, and third-party integration status including Zomato, Swiggy, Tally, and payment gateways.',
}

export default function MarketplacePage() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pb-10 pt-12 sm:px-8 sm:pt-16">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Suite &amp; Marketplace
          </p>
          <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            One platform suite, honest integration status.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink/70 sm:text-lg">
            See every BABA KA DHABA module that runs live today, what is planned next on our roadmap,
            and which integrations require official partner APIs or external hardware.
          </p>
        </div>
      </section>

      <MarketplaceSection />
      <CtaBand />
    </>
  )
}
