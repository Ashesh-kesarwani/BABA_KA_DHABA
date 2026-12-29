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
      <section className="mx-auto max-w-6xl px-5 pb-10 pt-12 sm:px-8 sm:pt-16">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Outlet Types</p>
          <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            Tailored for every restaurant format in India.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink/70 sm:text-lg">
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
