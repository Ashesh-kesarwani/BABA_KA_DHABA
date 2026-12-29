'use client'

import { useState } from 'react'
import {
  ButtonToProgress,
  HoldToConfirm,
  LiquidHeart,
  MagneticButton,
  OriginAwareMenu,
  SearchExpand,
  SkeletonHandoff,
  TabPillGlide,
  ToggleSquash,
  VelocityTilt,
} from '@/components/ui/motion-kit'

const DEMO_SEARCH_ITEMS = [
  { label: 'Paneer Tikka', href: '/features#menu', hint: '₹320 · Starter' },
  { label: 'Dal Makhani', href: '/features#menu', hint: '₹280 · Main' },
  { label: 'Butter Naan', href: '/features#menu', hint: '₹70 · Bread' },
  { label: 'Masala Chai', href: '/features#menu', hint: '₹60 · Drink' },
  { label: 'Veg Biryani', href: '/features#menu', hint: '₹290 · Rice' },
]

const CARD_CLASS =
  'flex flex-col rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.4)]'

function Badge({ num, title }: { num: number; title: string }) {
  return (
    <div className="mb-4 flex items-center gap-2.5">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ember font-mono text-xs font-bold text-white">
        {num}
      </span>
      <h2 className="font-serif text-xl font-semibold text-ink">{title}</h2>
    </div>
  )
}

export function InteractionsPlayground() {
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'starters' | 'mains' | 'drinks'>('starters')
  const [vegOnly, setVegOnly] = useState(true)
  const [lastAction, setLastAction] = useState('Click an action in the menu')

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* 1. Search expand */}
      <section className={CARD_CLASS}>
        <Badge num={1} title="Search expand" />
        <p className="mb-5 text-xs text-ink/60">
          Tap the search icon to expand smoothly with live dish filtering (also active in navbar).
        </p>
        <div className="flex flex-1 items-center justify-start py-4">
          <SearchExpand items={DEMO_SEARCH_ITEMS} placeholder="Search dishes..." />
        </div>
      </section>

      {/* 2. Skeleton handoff */}
      <section className={CARD_CLASS}>
        <Badge num={2} title="Skeleton handoff" />
        <p className="mb-4 text-xs text-ink/60">
          Cross-fade shimmer skeleton smoothly into live KOT ticket content.
        </p>
        <SkeletonHandoff
          loading={loading}
          skeleton={
            <div className="space-y-2.5 rounded-2xl border border-ink/10 bg-cream/60 p-4">
              <div className="skeleton-shimmer h-4 w-1/3 rounded-full" />
              <div className="skeleton-shimmer h-3 w-full rounded-full" />
              <div className="skeleton-shimmer h-3 w-4/5 rounded-full" />
            </div>
          }
        >
          <div className="rounded-2xl border border-moss/20 bg-moss/5 p-4 text-sm">
            <p className="font-mono text-xs font-bold text-moss">KOT #048 · Table 04</p>
            <p className="mt-1 text-ink/80">2× Masala Chai · 1× Paneer Tikka</p>
            <p className="mt-0.5 text-xs text-ink/55">Synced in real time</p>
          </div>
        </SkeletonHandoff>
        <button
          type="button"
          onClick={() => setLoading((prev) => !prev)}
          className="mt-4 w-fit rounded-full border border-ink/15 px-4 py-1.5 text-xs font-bold text-ink transition hover:border-ember hover:text-ember"
        >
          {loading ? 'Reveal live data' : 'Replay skeleton'}
        </button>
      </section>

      {/* 3. Tab pill glide */}
      <section className={CARD_CLASS}>
        <Badge num={3} title="Tab pill glide" />
        <p className="mb-5 text-xs text-ink/60">
          Active background pill measures width and glides smoothly (also live in homepage walkthrough).
        </p>
        <div className="py-2">
          <TabPillGlide
            tabs={[
              { id: 'starters', label: 'Starters' },
              { id: 'mains', label: 'Mains' },
              { id: 'drinks', label: 'Drinks' },
            ]}
            value={tab}
            onChange={setTab}
          />
          <p className="mt-4 text-xs text-ink/65">
            Showing: <strong className="capitalize text-ink">{tab}</strong>
          </p>
        </div>
      </section>

      {/* 4. Toggle squash */}
      <section className={CARD_CLASS}>
        <Badge num={4} title="Toggle squash" />
        <p className="mb-5 text-xs text-ink/60">
          Springy squash-and-stretch thumb physics on every toggle flip.
        </p>
        <div className="flex flex-1 items-center py-2">
          <ToggleSquash
            checked={vegOnly}
            onChange={setVegOnly}
            label={vegOnly ? 'Pure Veg Filter ON' : 'Showing All Dishes'}
          />
        </div>
      </section>

      {/* 5. Origin-aware menu */}
      <section className={CARD_CLASS}>
        <Badge num={5} title="Origin-aware menu" />
        <p className="mb-5 text-xs text-ink/60">
          Dropdown scales directly from its trigger corner with smooth spring easing.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-4 py-2">
          <OriginAwareMenu
            label="Quick actions"
            origin="top-left"
            items={[
              { label: 'Send KOT', desc: 'Fire unsent items', onSelect: () => setLastAction('Sent KOT') },
              { label: 'Shift Table', desc: 'Move open order', onSelect: () => setLastAction('Shifted table') },
              { label: 'Print Bill', desc: 'Open tax invoice', onSelect: () => setLastAction('Opened print view') },
            ]}
          />
          <span className="text-xs font-medium text-moss">{lastAction}</span>
        </div>
      </section>

      {/* 6. Magnetic button */}
      <section className={CARD_CLASS}>
        <Badge num={6} title="Magnetic button" />
        <p className="mb-5 text-xs text-ink/60">
          Move your cursor around the button to feel the magnetic pull (also on homepage hero CTA).
        </p>
        <div className="flex flex-1 items-center justify-center py-4">
          <MagneticButton strength={0.35}>
            <button
              type="button"
              className="rounded-full bg-ember px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-ember/25 transition hover:bg-ink"
            >
              Book a Free Demo →
            </button>
          </MagneticButton>
        </div>
      </section>

      {/* 7. Button to progress */}
      <section className={CARD_CLASS}>
        <Badge num={7} title="Button to progress" />
        <p className="mb-5 text-xs text-ink/60">
          Click to morph into an animated striped progress bar, then confirm with a checkmark.
        </p>
        <div className="flex flex-1 items-center justify-center py-4">
          <ButtonToProgress label="Save GST Bill" doneLabel="Bill Saved!" />
        </div>
      </section>

      {/* 8. Velocity tilt */}
      <section className={CARD_CLASS}>
        <Badge num={8} title="Velocity tilt" />
        <p className="mb-5 text-xs text-ink/60">
          3D tilt reacts to cursor position and movement velocity (also live on hero POS preview).
        </p>
        <VelocityTilt maxTilt={11}>
          <div className="rounded-[2rem] bg-moss p-6 text-cream shadow-xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-cream/65">
              Table 04 · Live
            </p>
            <p className="mt-2 font-serif text-3xl font-semibold">₹651.00</p>
            <p className="mt-1 text-xs text-cream/75">2× Masala Chai · 1× Paneer Tikka</p>
          </div>
        </VelocityTilt>
      </section>

      {/* 9. Hold to confirm */}
      <section className={CARD_CLASS}>
        <Badge num={9} title="Hold to confirm" />
        <p className="mb-5 text-xs text-ink/60">
          Press and hold (or hold Space/Enter) for 1.1s to prevent accidental destructive actions.
        </p>
        <div className="flex flex-1 items-center justify-center py-4">
          <HoldToConfirm label="Hold to clear order" confirmedLabel="Order Cleared!" />
        </div>
      </section>

      {/* 10. Liquid heart */}
      <section className={CARD_CLASS}>
        <Badge num={10} title="Liquid heart" />
        <p className="mb-5 text-xs text-ink/60">
          Click to trigger the liquid fill wave, spring bounce, ring pulse, and droplet burst.
        </p>
        <div className="flex flex-1 items-center justify-center py-4">
          <LiquidHeart label="Favorite Paneer Tikka" />
        </div>
      </section>
    </div>
  )
}
