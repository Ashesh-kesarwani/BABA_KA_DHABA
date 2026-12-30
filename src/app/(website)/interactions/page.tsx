import type { Metadata } from 'next'
import { InteractionsPlayground } from '@/components/website/interactions-playground'

export const metadata: Metadata = {
  title: 'UI Motion Kit',
  description:
    'Interactive showcase of all signature animations and micro-interactions built into BABA KA DHABA.',
}

export default function InteractionsPage() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pt-16">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
          UI Motion Kit
        </p>
        <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
          Every signature website motion in one place.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink/70 sm:text-lg">
          Zero extra libraries — pure React, GPU transforms, and reduced-motion friendly keyframes.
          Interact with every card below to test the effects live.
        </p>
      </div>

      <div className="mt-10">
        <InteractionsPlayground />
      </div>
    </section>
  )
}
