import type { Metadata } from 'next'
import { CtaBand } from '@/components/website/cta-band'
import { OutletTypesSection } from '@/components/website/outlet-types-section'

export const metadata: Metadata = {
  title: 'Outlet Types',
  description:
    'BABA KA DHABA supports Fine Dine, QSR, Cafes, Dhabas, Cloud Kitchens, Bakeries, Bars, Food Courts, Desserts, and growing chains.',
}

export default function OutletsPage() {
  return (
    <>
      <section className="pp-hero-gradient rounded-b-[24px] px-5 pb-14 pt-12 text-center text-white sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-3xl">
          <span className="pp-dark-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
            Outlet Types
          </span>
          <h1 className="mt-4 font-serif text-[32px] font-medium leading-[1.15] tracking-tight sm:text-5xl">
            Tailored for every restaurant format in India.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#9eaab4] sm:text-lg">
            Whether you run a single highway dhaba, a bustling QSR counter, or a multi-station
            cloud kitchen, BABA KA DHABA keeps billing, KOTs, inventory, and reports straightforward.
          </p>
        </div>
      </section>

      <OutletTypesSection />
      <CtaBand />
    </>
  )
}
