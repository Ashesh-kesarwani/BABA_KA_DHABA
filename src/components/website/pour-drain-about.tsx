'use client'

import Link from 'next/link'
import { useEffect, useId, useRef } from 'react'
import { ArrowRightIcon, LoginIcon } from './icons'

const ABOUT_ROWS = [
  {
    num: '01',
    title: 'Built for busy Indian shifts',
    desc: 'Zero bulky menus — cashiers learn every screen in minutes',
    href: '/about',
  },
  {
    num: '02',
    title: 'Counter, kitchen & stock in sync',
    desc: 'Live KOT tickets, recipes, and GST invoices in one calm flow',
    href: '/features',
  },
  {
    num: '03',
    title: 'Secure role-based access',
    desc: 'Separate Admin and Cashier logins powered by Supabase RLS',
    href: '/contact',
  },
]

const BUBBLES = [
  { left: '6%', top: '7%', size: 5, delay: '0.2s', duration: '5.5s' },
  { left: '15%', top: '10%', size: 4, delay: '1.6s', duration: '4.9s' },
  { left: '26%', top: '6%', size: 6, delay: '0.8s', duration: '5.9s' },
  { left: '39%', top: '9%', size: 4, delay: '2.3s', duration: '5.2s' },
  { left: '53%', top: '7%', size: 5, delay: '0.5s', duration: '5.7s' },
  { left: '67%', top: '10%', size: 6, delay: '1.4s', duration: '6.0s' },
  { left: '81%', top: '6%', size: 4, delay: '2.7s', duration: '5.0s' },
  { left: '92%', top: '9%', size: 5, delay: '0.7s', duration: '5.4s' },
  { left: '9%', top: '34%', size: 10, delay: '0.1s', duration: '6.9s' },
  { left: '19%', top: '54%', size: 7, delay: '1.5s', duration: '7.5s' },
  { left: '28%', top: '30%', size: 8, delay: '2.6s', duration: '6.3s' },
  { left: '37%', top: '60%', size: 11, delay: '0.9s', duration: '7.3s' },
  { left: '47%', top: '38%', size: 6, delay: '3.0s', duration: '6.1s' },
  { left: '56%', top: '56%', size: 9, delay: '2.0s', duration: '7.1s' },
  { left: '66%', top: '28%', size: 7, delay: '0.4s', duration: '6.4s' },
  { left: '75%', top: '48%', size: 11, delay: '1.7s', duration: '7.7s' },
  { left: '85%', top: '34%', size: 8, delay: '2.4s', duration: '6.5s' },
  { left: '93%', top: '58%', size: 9, delay: '1.2s', duration: '7.0s' },
]

const BACK_WAVE_PATH =
  'M0,44 C160,12 340,70 520,40 C700,10 880,72 1060,42 C1240,12 1440,68 1440,44 L1440,120 L0,120 Z'

const FRONT_WAVE_PATH =
  'M0,48 C180,72 360,24 540,48 C720,72 900,24 1080,48 C1260,72 1440,24 1440,48 L1440,120 L0,120 Z'

const FRONT_CREST_PATH =
  'M0,48 C180,72 360,24 540,48 C720,72 900,24 1080,48 C1260,72 1440,24 1440,48'

const FRONT_SHIMMER_PATH =
  'M0,53 C180,77 360,29 540,53 C720,77 900,29 1080,53 C1260,77 1440,29 1440,53'

function AboutContent({
  tone,
  badgePathId,
}: {
  tone: 'dry' | 'wet'
  badgePathId: string
}) {
  const wet = tone === 'wet'

  return (
    <div className="flex min-h-full w-full flex-1 flex-col justify-between">
      <div className="mx-auto flex w-full max-w-6xl flex-1 items-center px-5 pb-4 pt-6 sm:px-8 sm:pb-5 sm:pt-8">
        <div className="grid w-full items-center gap-6 lg:grid-cols-[1.22fr_0.78fr] lg:gap-12">
          <div>
            <span
              className={
                wet
                  ? 'inline-flex items-center gap-2 rounded-full border border-cream/40 bg-cream/12 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-cream sm:px-3.5 sm:py-1.5 sm:text-[11px] sm:tracking-[0.2em]'
                  : 'inline-flex items-center gap-2 rounded-full border border-ink/12 bg-white/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-ink/80 shadow-sm sm:px-3.5 sm:py-1.5 sm:text-[11px] sm:tracking-[0.2em]'
              }
            >
              <span
                className={
                  wet ? 'h-1.5 w-1.5 rounded-full bg-cream' : 'h-1.5 w-1.5 rounded-full bg-ember'
                }
              />
              About BABA KA DHABA
            </span>

            <h2
              className={`mt-4 font-serif text-[clamp(2rem,5.2vw,4.35rem)] font-bold leading-[1.04] tracking-tight ${
                wet ? 'text-cream' : 'text-ink'
              }`}
            >
              Crafted for real shifts,
              <br />
              <span className="font-bold">down to the </span>
              <em className="font-normal italic">last bill.</em>
            </h2>

            <p
              className={`mt-3 max-w-lg text-[15px] leading-relaxed sm:mt-4 sm:text-lg ${
                wet ? 'text-cream/92' : 'text-ink/70'
              }`}
            >
              Simple, fast restaurant software built for Indian dhabas, cafes, and family dining —
              only the screens your team actually touches, from first order to closing report.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-6 sm:gap-3.5">
              {wet ? (
                <>
                  <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-cream px-5 py-2.5 text-xs font-bold text-ink shadow-lg shadow-black/15 sm:px-7 sm:py-3.5 sm:text-sm">
                    Book a Free Demo
                    <ArrowRightIcon className="h-4 w-4 shrink-0" />
                  </span>
                  <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-cream/65 bg-transparent px-5 py-2.5 text-xs font-semibold text-cream sm:px-7 sm:py-3.5 sm:text-sm">
                    <LoginIcon className="h-4 w-4 shrink-0" />
                    Read Our Story
                  </span>
                </>
              ) : (
                <>
                  <Link
                    href="/book-demo"
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-ink px-5 py-2.5 text-xs font-bold text-cream shadow-lg shadow-ink/15 transition duration-300 hover:bg-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25 sm:px-7 sm:py-3.5 sm:text-sm"
                  >
                    Book a Free Demo
                    <ArrowRightIcon className="h-4 w-4 shrink-0" />
                  </Link>
                  <Link
                    href="/about"
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-ink/25 bg-white/70 px-5 py-2.5 text-xs font-semibold text-ink transition duration-300 hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20 sm:px-7 sm:py-3.5 sm:text-sm"
                  >
                    <LoginIcon className="h-4 w-4 shrink-0" />
                    Read Our Story
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="hidden items-center sm:flex lg:justify-end">
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center sm:h-44 sm:w-44 lg:h-48 lg:w-48">
              <svg
                viewBox="0 0 200 200"
                className="pour-badge-spin h-full w-full"
                role={wet ? undefined : 'img'}
                aria-label={wet ? undefined : 'Made in India for Indian Restaurants'}
              >
                <defs>
                  <path
                    id={badgePathId}
                    d="M 100,100 m -76,0 a 76,76 0 1,1 152,0 a 76,76 0 1,1 -152,0"
                  />
                </defs>
                <circle
                  cx="100"
                  cy="100"
                  r="94"
                  fill="none"
                  stroke={wet ? 'rgba(247, 242, 232, 0.28)' : 'rgba(29, 26, 22, 0.14)'}
                  strokeWidth="1"
                  className={wet ? undefined : 'pour-dry-svg-ring'}
                />
                <text
                  fill={wet ? '#f7f2e8' : '#1d1a16'}
                  fontSize="11.2"
                  fontWeight="700"
                  letterSpacing="2.8"
                  className={`font-sans uppercase ${wet ? '' : 'pour-dry-svg-text'}`}
                >
                  <textPath href={`#${badgePathId}`} startOffset="0%">
                    MADE FOR INDIA • SIMPLE POS • FAST GST •
                  </textPath>
                </text>
              </svg>

              <div
                className={
                  wet
                    ? 'pour-medallion absolute flex h-20 w-20 flex-col items-center justify-center rounded-full bg-cream text-center shadow-lg shadow-black/20 sm:h-24 sm:w-24'
                    : 'absolute flex h-20 w-20 flex-col items-center justify-center rounded-full border border-ink/12 bg-white text-center shadow-md shadow-ink/10 sm:h-24 sm:w-24'
                }
              >
                <span className="font-serif text-2xl font-bold leading-none text-ink sm:text-3xl">
                  B
                </span>
                <span className="mt-1 font-sans text-[9px] font-bold uppercase tracking-[0.18em] text-ink/70 sm:text-[10px]">
                  Since 2026
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8 sm:pb-32">
        <p
          className={`mb-2 font-sans text-[11px] font-bold uppercase tracking-[0.22em] ${
            wet ? 'text-cream/85' : 'text-ink/55'
          }`}
        >
          About Us
        </p>
        <div
          className={`divide-y border-t ${
            wet ? 'divide-cream/22 border-cream/35' : 'divide-ink/12 border-ink/15'
          }`}
        >
          {ABOUT_ROWS.map((row) =>
            wet ? (
              <div
                key={row.num}
                className="flex items-center justify-between gap-3 py-2.5 sm:gap-4 sm:py-3"
              >
                <div className="flex min-w-0 items-baseline gap-3 sm:gap-7">
                  <span className="font-mono text-[11px] font-bold tracking-[0.14em] text-cream/90 sm:text-xs sm:tracking-[0.16em]">
                    {row.num}
                  </span>
                  <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4">
                    <span className="font-serif text-[15px] font-bold leading-snug tracking-tight text-cream sm:text-xl">
                      {row.title}
                    </span>
                    <span className="text-[11px] leading-snug text-cream/85 sm:text-sm">
                      {row.desc}
                    </span>
                  </div>
                </div>
                <ArrowRightIcon className="h-4 w-4 shrink-0 text-cream/90" />
              </div>
            ) : (
              <Link
                key={row.num}
                href={row.href}
                className="group flex items-center justify-between gap-3 py-2.5 transition duration-300 hover:px-2 sm:gap-4 sm:py-3"
              >
                <div className="flex min-w-0 items-baseline gap-3 sm:gap-7">
                  <span className="font-mono text-[11px] font-bold tracking-[0.14em] text-ember sm:text-xs sm:tracking-[0.16em]">
                    {row.num}
                  </span>
                  <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4">
                    <span className="font-serif text-[15px] font-bold leading-snug tracking-tight text-ink transition group-hover:text-ember sm:text-xl">
                      {row.title}
                    </span>
                    <span className="text-[11px] leading-snug text-ink/65 sm:text-sm">
                      {row.desc}
                    </span>
                  </div>
                </div>
                <ArrowRightIcon className="h-4 w-4 shrink-0 text-ink/60 transition group-hover:translate-x-1 group-hover:text-ember" />
              </Link>
            ),
          )}
        </div>
      </div>
    </div>
  )
}

export function PourDrainAbout() {
  const wrapperRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const liquidRef = useRef<HTMLDivElement>(null)
  const deepOceanRef = useRef<HTMLDivElement>(null)
  const wetLayerRef = useRef<HTMLDivElement>(null)
  const dryBadgeId = useId()
  const wetBadgeId = useId()
  const frontGradId = useId()
  const backGradId = useId()
  const crestGradId = useId()

  useEffect(() => {
    const wrapper = wrapperRef.current
    const stage = stageRef.current
    const liquid = liquidRef.current
    const deepOcean = deepOceanRef.current
    const wetLayer = wetLayerRef.current
    if (!wrapper || !stage || !liquid || !deepOcean || !wetLayer) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let targetProgress = 0
    let currentProgress = 0
    let rafId = 0
    let lastTime = 0

    function getHeaderHeight() {
      const header = document.querySelector('header')
      return header instanceof HTMLElement ? header.offsetHeight : 71
    }

    function applyVisuals(progress: number) {
      if (!stage || !liquid || !deepOcean || !wetLayer) return
      const stageHeight = stage.offsetHeight || window.innerHeight - getHeaderHeight()
      // Continuous sea drain: starts FULL at top of About Us (100%) and drains gradually down
      // cleanly BELOW row 03 ("Secure role-based access") with generous Cream clearance above the wave
      const isMobile = window.innerWidth < 1024
      const fillStart = stageHeight + 96
      const fillEnd = isMobile ? 52 : 74
      const liquidHeight = fillStart - (fillStart - fillEnd) * progress
      const waveTopY = stageHeight - liquidHeight
      const clipTop = Math.max(0, waveTopY + 46)

      liquid.style.transform = `translate3d(0, ${waveTopY.toFixed(2)}px, 0)`
      deepOcean.style.clipPath = `inset(${clipTop.toFixed(1)}px 0 0 0)`
      wetLayer.style.clipPath = `inset(${clipTop.toFixed(1)}px 0 0 0)`
    }

    function measureTarget() {
      if (!wrapper || !stage) return 0
      const rect = wrapper.getBoundingClientRect()
      const isDesktop = window.innerWidth >= 1024
      const stickyTop = isDesktop ? getHeaderHeight() : 0

      if (isDesktop) {
        const stageHeight = stage.offsetHeight || window.innerHeight - stickyTop
        const scrollable = Math.max(1, wrapper.offsetHeight - stageHeight)
        return Math.max(0, Math.min(1, (stickyTop - rect.top) / scrollable))
      }

      const scrollable = Math.max(1, rect.height * 0.55)
      return Math.max(0, Math.min(1, (window.innerHeight * 0.55 - rect.top) / scrollable))
    }

    function tick(now: number) {
      rafId = 0
      const dt = lastTime ? Math.min(64, now - lastTime) : 16.67
      lastTime = now

      if (reducedMotion) {
        currentProgress = targetProgress
      } else {
        const ease = 1 - Math.pow(1 - 0.075, dt / 16.67)
        currentProgress += (targetProgress - currentProgress) * ease
      }

      if (Math.abs(targetProgress - currentProgress) < 0.0005) {
        currentProgress = targetProgress
        applyVisuals(currentProgress)
        lastTime = 0
        return
      }

      applyVisuals(currentProgress)
      rafId = window.requestAnimationFrame(tick)
    }

    function scheduleTick() {
      targetProgress = measureTarget()
      if (!rafId) rafId = window.requestAnimationFrame(tick)
    }

    targetProgress = measureTarget()
    currentProgress = targetProgress
    applyVisuals(currentProgress)

    window.addEventListener('scroll', scheduleTick, { passive: true })
    window.addEventListener('resize', scheduleTick, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', scheduleTick)
      window.removeEventListener('resize', scheduleTick)
    }
  }, [])

  return (
    <section
      ref={wrapperRef}
      aria-label="About Us"
      className="relative -mb-20 mt-20 bg-cream [overflow-x:clip] lg:mt-24 lg:h-[225vh]"
    >
      <div
        ref={stageRef}
        className="relative flex flex-col overflow-hidden border-t border-ink/10 bg-cream lg:sticky lg:top-[71px] lg:h-[calc(100svh-71px)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-0 h-80 w-80 rounded-full bg-ember/10 blur-3xl"
        />

        {/* Dry Foreground Content (Ink on Cream, interactive links, z-10) */}
        <div className="relative z-10 flex w-full flex-1 flex-col">
          <AboutContent tone="dry" badgePathId={dryBadgeId} />
        </div>

        {/* Fixed-anchor Deep Sea Gradient (bottom pixel ALWAYS #5b2208 matching Contact Us Footer, z-15) */}
        <div
          ref={deepOceanRef}
          aria-hidden="true"
          className="pour-ocean-body pointer-events-none absolute inset-0 z-[15] will-change-[clip-path]"
          style={{ clipPath: 'inset(0px 0 0 0)' }}
        />

        {/* Scroll-bound DRAINING 3D glossy meniscus wave & sunlit bubbles riding above deep sea (z-20) */}
        <div
          ref={liquidRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[calc(100%+140px)] will-change-transform"
          style={{ transform: 'translate3d(0, -96px, 0)' }}
        >
          <div className="relative h-[96px] w-full overflow-hidden">
            <div className="pour-wave-back absolute bottom-0 left-0 flex h-full w-[200%]">
              {[0, 1].map((idx) => (
                <svg
                  key={idx}
                  viewBox="0 0 1440 120"
                  preserveAspectRatio="none"
                  className="h-full w-1/2 shrink-0"
                >
                  {idx === 0 && (
                    <defs>
                      <linearGradient id={backGradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f0bd7b" stopOpacity="0.82" />
                        <stop offset="55%" stopColor="#dc8f47" stopOpacity="0.72" />
                        <stop offset="100%" stopColor="#c96a21" stopOpacity="0.92" />
                      </linearGradient>
                    </defs>
                  )}
                  <path d={BACK_WAVE_PATH} fill={`url(#${backGradId})`} />
                </svg>
              ))}
            </div>

            <div className="pour-wave-front absolute bottom-0 left-0 flex h-[86px] w-[200%]">
              {[0, 1].map((idx) => (
                <svg
                  key={idx}
                  viewBox="0 0 1440 120"
                  preserveAspectRatio="none"
                  className="h-full w-1/2 shrink-0"
                >
                  {idx === 0 && (
                    <defs>
                      <linearGradient id={frontGradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#e59445" />
                        <stop offset="35%" stopColor="#d17324" />
                        <stop offset="100%" stopColor="#c6641f" />
                      </linearGradient>
                      <linearGradient id={crestGradId} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="rgba(255, 245, 224, 0.72)" />
                        <stop offset="25%" stopColor="rgba(255, 250, 236, 0.98)" />
                        <stop offset="55%" stopColor="rgba(255, 234, 196, 0.8)" />
                        <stop offset="80%" stopColor="rgba(255, 250, 238, 0.96)" />
                        <stop offset="100%" stopColor="rgba(255, 245, 224, 0.72)" />
                      </linearGradient>
                    </defs>
                  )}
                  <path d={FRONT_WAVE_PATH} fill={`url(#${frontGradId})`} />
                  <path
                    d={FRONT_SHIMMER_PATH}
                    fill="none"
                    stroke="rgba(255, 214, 148, 0.42)"
                    strokeWidth="6"
                  />
                  <path
                    d={FRONT_CREST_PATH}
                    fill="none"
                    stroke={`url(#${crestGradId})`}
                    strokeWidth="2.8"
                  />
                </svg>
              ))}
            </div>
          </div>

          {/* Subtle meniscus rim dissolve matching exact #c6641f → #bc591a continuous deep ocean */}
          <div className="relative -mt-px h-full w-full overflow-hidden">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-16"
              style={{
                background:
                  'linear-gradient(180deg, #c6641f 0%, rgba(198, 100, 31, 0) 100%)',
              }}
            />
            {BUBBLES.map((b, i) => (
              <span
                key={i}
                className="pour-bubble absolute rounded-full"
                style={{
                  left: b.left,
                  top: b.top,
                  width: `${b.size}px`,
                  height: `${b.size}px`,
                  animationDelay: b.delay,
                  animationDuration: b.duration,
                }}
              />
            ))}
          </div>
        </div>

        {/* Submerged Foreground Content (Cream on Amber, z-30) */}
        <div
          ref={wetLayerRef}
          aria-hidden="true"
          className="pour-wet-layer pointer-events-none absolute inset-0 z-30 flex flex-col will-change-[clip-path]"
          style={{ clipPath: 'inset(0px 0 0 0)' }}
        >
          <AboutContent tone="wet" badgePathId={wetBadgeId} />
        </div>
      </div>
    </section>
  )
}
