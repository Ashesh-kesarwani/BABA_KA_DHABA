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
      <section className="pp-hero-gradient mb-10 rounded-b-[24px] px-5 pb-14 pt-12 text-center text-white sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-3xl">
          <span className="pp-dark-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
            Suite &amp; Marketplace
          </span>
          <h1 className="mt-4 font-serif text-[32px] font-medium leading-[1.15] tracking-tight sm:text-5xl">
            One platform suite, honest integration status.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#9eaab4] sm:text-lg">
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
