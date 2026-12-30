'use client'

import Link from 'next/link'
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
import { OrangeBubbles } from '@/components/ui/orange-bubbles'
import {
  ButtonToTick,
  CurtainReveal,
  DrawUnderline,
  GalleryStretch,
  GreyShapes,
  GrowingCard,
  ShrinkingHeadline,
  SoftShake,
} from '@/components/ui/website-motion'

const DEMO_SEARCH_ITEMS = [
  { label: 'Paneer Tikka', href: '/features#menu', hint: '₹320 · Starter' },
  { label: 'Dal Makhani', href: '/features#menu', hint: '₹280 · Main' },
  { label: 'Butter Naan', href: '/features#menu', hint: '₹70 · Bread' },
  { label: 'Masala Chai', href: '/features#menu', hint: '₹60 · Drink' },
  { label: 'Veg Biryani', href: '/features#menu', hint: '₹290 · Rice' },
]

const CARD_CLASS =
  'relative isolate flex h-full flex-col rounded-[1.75rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.4)]'

function Badge({ num, title }: { num: number; title: string }) {
  return (
    <>
      <OrangeBubbles density="subtle" />
      <div className="mb-4 flex items-center gap-2.5">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ember font-mono text-xs font-bold text-white">
          {num}
        </span>
        <h2 className="font-serif text-xl font-semibold text-ink">{title}</h2>
      </div>
    </>
  )
}

export function InteractionsPlayground() {
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'starters' | 'mains' | 'drinks'>('starters')
  const [vegOnly, setVegOnly] = useState(true)
  const [lastAction, setLastAction] = useState('Click an action in the menu')
  const [shakeCount, setShakeCount] = useState(0)
  const [curtainKey, setCurtainKey] = useState(0)

  return (
    <div className="space-y-12">
      {/* 10 Signature Website Effects */}
      <div>
        <p className="mb-4 text-xs font-bold uppercase tracking-[0.22em] text-ember">
          Live across every page of the website
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          {/* 1. Growing card */}
          <GrowingCard>
            <section className={CARD_CLASS}>
              <Badge num={1} title="Growing card" />
              <p className="text-xs text-ink/65">
                Cards smoothly scale up as they enter view and gently grow on hover. Active across
                features, pricing, outlets, marketplace, and FAQs.
              </p>
            </section>
          </GrowingCard>

          {/* 2. Shrinking headline */}
          <section className={CARD_CLASS}>
            <Badge num={2} title="Shrinking headline" />
            <ShrinkingHeadline>
              <p className="font-serif text-2xl font-semibold text-ink">
                Scroll to watch me shrink.
              </p>
            </ShrinkingHeadline>
            <p className="mt-2 text-xs text-ink/65">
              Headlines scale smoothly from 100% down to 88% as they pass the top viewport edge.
            </p>
          </section>

          {/* 3. Draw underline */}
          <section className={CARD_CLASS}>
            <Badge num={3} title="Draw underline" />
            <div className="flex flex-wrap items-center gap-6 py-3">
              <Link href="/features" className="draw-underline font-serif text-lg font-semibold text-ink">
                Hover to draw
              </Link>
              <DrawUnderline auto className="font-serif text-lg font-semibold text-ink">
                Auto-drawn line
              </DrawUnderline>
            </div>
            <p className="mt-2 text-xs text-ink/65">
              Active on navbar links, footer links, section CTAs, and marketplace cards.
            </p>
          </section>

          {/* 4. Button to tick */}
          <section className={CARD_CLASS}>
            <Badge num={4} title="Button to tick" />
            <div className="flex flex-wrap items-center gap-3 py-2">
              <ButtonToTick label="Copy support email" doneLabel="Copied!" copyText="hello@babakadhaba.in" />
              <ButtonToTick label="Confirm order" doneLabel="Confirmed!" variant="ghost" />
            </div>
            <p className="mt-2 text-xs text-ink/65">
              Morphs into an animated SVG checkmark tick (also live in footer &amp; demo form).
            </p>
          </section>

          {/* 5. Gallery stretch */}
          <section className={`${CARD_CLASS} md:col-span-2`}>
            <Badge num={5} title="Gallery stretch" />
            <p className="mb-4 text-xs text-ink/65">
              Hover or tap any panel to smoothly stretch it open (also live in homepage Shift Stories
              &amp; Outlets page).
            </p>
            <GalleryStretch
              items={[
                { tag: 'Tables', title: 'Calm Floor View', body: 'Spot free, occupied, and billing tables in one quick glance.' },
                { tag: 'Kitchen', title: 'Live KOT Fire', body: 'Send only newly added items straight to the kitchen display.' },
                { tag: 'Billing', title: 'GST Ready Slips', body: 'Print crisp CGST/SGST bills with Cash, UPI & Card split.' },
              ]}
            />
          </section>

          {/* 6. Soft shake */}
          <section className={CARD_CLASS}>
            <Badge num={6} title="Soft shake" />
            <SoftShake shakeKey={shakeCount} className="py-2">
              <div className="rounded-2xl border border-ember/30 bg-ember/10 px-4 py-3 text-sm font-medium text-ink">
                {shakeCount > 0 ? 'Validation shake triggered!' : 'Enter a valid phone number.'}
              </div>
            </SoftShake>
            <button
              type="button"
              onClick={() => setShakeCount((c) => c + 1)}
              className="mt-3 w-fit rounded-full border border-ink/15 px-4 py-1.5 text-xs font-bold text-ink transition hover:border-ember hover:text-ember"
            >
              Trigger soft shake
            </button>
          </section>

          {/* 7. Tab glide */}
          <section className={CARD_CLASS}>
            <Badge num={7} title="Tab glide" />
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
              <p className="mt-3 text-xs text-ink/65">
                Active across Walkthrough, Pricing toggle, and playground. Showing:{' '}
                <strong className="capitalize text-ink">{tab}</strong>
              </p>
            </div>
          </section>

          {/* 8. Grey shapes */}
          <section className={`${CARD_CLASS} relative overflow-hidden`}>
            <GreyShapes />
            <div className="relative z-10">
              <Badge num={8} title="Grey shapes" />
              <p className="text-xs text-ink/65">
                Soft drifting warm-grey geometric shapes float quietly behind every website page,
                CTA band, and footer.
              </p>
            </div>
          </section>

          {/* 9. Page slide */}
          <section className={CARD_CLASS}>
            <Badge num={9} title="Page slide" />
            <p className="text-xs text-ink/65">
              Every website route smoothly slides up and fades in on navigation via{' '}
              <code className="rounded bg-cream px-1.5 py-0.5 text-[11px]">template.tsx</code>.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/features" className="draw-underline text-xs font-bold text-ember">
                Try /features →
              </Link>
              <Link href="/pricing" className="draw-underline text-xs font-bold text-ember">
                Try /pricing →
              </Link>
            </div>
          </section>

          {/* 10. Curtain */}
          <section className={`${CARD_CLASS} md:col-span-2`}>
            <Badge num={10} title="Curtain" />
            <CurtainReveal key={curtainKey}>
              <div className="rounded-[2rem] bg-moss px-6 py-7 text-cream">
                <p className="font-serif text-2xl font-semibold">Smooth curtain reveal</p>
                <p className="mt-1 text-sm text-cream/75">
                  Lifts automatically on route entry and unveils banners, stats, and CTA cards as
                  you scroll.
                </p>
              </div>
            </CurtainReveal>
            <button
              type="button"
              onClick={() => setCurtainKey((k) => k + 1)}
              className="mt-4 w-fit rounded-full border border-ink/15 px-4 py-1.5 text-xs font-bold text-ink transition hover:border-ember hover:text-ember"
            >
              Replay curtain
            </button>
          </section>
        </div>
      </div>

      {/* Original 10 Interactive POS Micro-interactions */}
      <div>
        <p className="mb-4 text-xs font-bold uppercase tracking-[0.22em] text-moss">
          More POS Micro-interactions
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          <section className={CARD_CLASS}>
            <Badge num={11} title="Search expand" />
            <p className="mb-5 text-xs text-ink/60">
              Tap the search icon to expand smoothly with live dish filtering (also active in navbar).
            </p>
            <div className="flex flex-1 items-center justify-start py-4">
              <SearchExpand items={DEMO_SEARCH_ITEMS} placeholder="Search dishes..." />
            </div>
          </section>

          <section className={CARD_CLASS}>
            <Badge num={12} title="Skeleton handoff" />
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

          <section className={CARD_CLASS}>
            <Badge num={13} title="Toggle squash" />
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

          <section className={CARD_CLASS}>
            <Badge num={14} title="Origin-aware menu" />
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

          <section className={CARD_CLASS}>
            <Badge num={15} title="Magnetic button" />
            <p className="mb-5 text-xs text-ink/60">
              Move your cursor around the button to feel the magnetic pull.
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

          <section className={CARD_CLASS}>
            <Badge num={16} title="Button to progress" />
            <p className="mb-5 text-xs text-ink/60">
              Click to morph into an animated striped progress bar, then confirm with a checkmark.
            </p>
            <div className="flex flex-1 items-center justify-center py-4">
              <ButtonToProgress label="Save GST Bill" doneLabel="Bill Saved!" />
            </div>
          </section>

          <section className={CARD_CLASS}>
            <Badge num={17} title="Velocity tilt" />
            <p className="mb-5 text-xs text-ink/60">
              3D tilt reacts to cursor position and movement velocity.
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

          <section className={CARD_CLASS}>
            <Badge num={18} title="Hold to confirm" />
            <p className="mb-5 text-xs text-ink/60">
              Press and hold (or hold Space/Enter) for 1.1s to prevent accidental destructive actions.
            </p>
            <div className="flex flex-1 items-center justify-center py-4">
              <HoldToConfirm label="Hold to clear order" confirmedLabel="Order Cleared!" />
            </div>
          </section>

          <section className={CARD_CLASS}>
            <Badge num={19} title="Liquid heart" />
            <p className="mb-5 text-xs text-ink/60">
              Click to trigger the liquid fill wave, spring bounce, ring pulse, and droplet burst.
            </p>
            <div className="flex flex-1 items-center justify-center py-4">
              <LiquidHeart label="Favorite Paneer Tikka" />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
