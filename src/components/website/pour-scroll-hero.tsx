'use client'

import Link from 'next/link'
import { useEffect, useId, useRef } from 'react'
import { ArrowRightIcon, LoginIcon } from './icons'
import { PullCordSwitch } from './pull-cord-switch'

type PourScrollHeroProps = {
  lang: 'en' | 'hi'
  badge: string
  heroTitle: string
  heroSubtitle: string
  ctaBookDemo: string
  ctaStaffLogin: string
}

const PREVIEW_ROWS = [
  {
    num: '01',
    title: 'Table & Dine-In Management',
    desc: 'Live floor status, quick table shifts & running orders',
    href: '/features#tables',
  },
  {
    num: '02',
    title: 'Live KOT & Kitchen Sync',
    desc: 'Batch kitchen tickets pushed in real time with print slips',
    href: '/features#kot',
  },
  {
    num: '03',
    title: 'Billing & GST Reports',
    desc: 'CGST/SGST invoices, Cash/UPI/Card & IST daily totals',
    href: '/features#billing',
  },
]

const BUBBLES = [
  { left: '5%', top: '6%', size: 5, delay: '0.2s', duration: '5.4s' },
  { left: '12%', top: '9%', size: 4, delay: '1.7s', duration: '4.9s' },
  { left: '21%', top: '5%', size: 6, delay: '0.9s', duration: '5.8s' },
  { left: '33%', top: '10%', size: 4, delay: '2.4s', duration: '5.2s' },
  { left: '46%', top: '7%', size: 5, delay: '0.4s', duration: '5.6s' },
  { left: '58%', top: '11%', size: 6, delay: '1.3s', duration: '6.0s' },
  { left: '71%', top: '6%', size: 4, delay: '2.9s', duration: '4.8s' },
  { left: '84%', top: '9%', size: 5, delay: '0.6s', duration: '5.5s' },
  { left: '93%', top: '5%', size: 4, delay: '1.9s', duration: '5.1s' },
  { left: '8%', top: '34%', size: 10, delay: '0s', duration: '6.8s' },
  { left: '16%', top: '52%', size: 7, delay: '1.4s', duration: '7.6s' },
  { left: '24%', top: '28%', size: 8, delay: '2.8s', duration: '6.4s' },
  { left: '31%', top: '62%', size: 11, delay: '0.7s', duration: '7.2s' },
  { left: '40%', top: '38%', size: 6, delay: '3.1s', duration: '6.1s' },
  { left: '48%', top: '58%', size: 9, delay: '2.1s', duration: '7.0s' },
  { left: '55%', top: '26%', size: 7, delay: '0.3s', duration: '6.5s' },
  { left: '63%', top: '48%', size: 12, delay: '1.6s', duration: '7.8s' },
  { left: '72%', top: '32%', size: 8, delay: '2.5s', duration: '6.3s' },
  { left: '79%', top: '64%', size: 10, delay: '0.8s', duration: '7.4s' },
  { left: '86%', top: '42%', size: 7, delay: '2.2s', duration: '6.7s' },
  { left: '91%', top: '54%', size: 9, delay: '1.1s', duration: '7.2s' },
  { left: '95%', top: '30%', size: 6, delay: '3.4s', duration: '6.0s' },
]

const BACK_WAVE_PATH =
  'M0,44 C160,12 340,70 520,40 C700,10 880,72 1060,42 C1240,12 1440,68 1440,44 L1440,120 L0,120 Z'

const FRONT_WAVE_PATH =
  'M0,48 C180,72 360,24 540,48 C720,72 900,24 1080,48 C1260,72 1440,24 1440,48 L1440,120 L0,120 Z'

const FRONT_CREST_PATH =
  'M0,48 C180,72 360,24 540,48 C720,72 900,24 1080,48 C1260,72 1440,24 1440,48'

const FRONT_SHIMMER_PATH =
  'M0,53 C180,77 360,29 540,53 C720,77 900,29 1080,53 C1260,77 1440,29 1440,53'

function HeroContent({
  tone,
  lang,
  badge,
  heroTitle,
  heroSubtitle,
  ctaBookDemo,
  ctaStaffLogin,
  badgePathId,
  rowsRef,
  ctaRef,
}: PourScrollHeroProps & {
  tone: 'dry' | 'wet'
  badgePathId: string
  rowsRef?: React.RefObject<HTMLDivElement | null>
  ctaRef?: React.RefObject<HTMLDivElement | null>
}) {
  const wet = tone === 'wet'

  return (
    <div className="flex min-h-full w-full flex-1 flex-col justify-between">
      {/* Main Hero Area */}
      <div className="mx-auto flex min-h-[calc(100svh-62px)] w-full max-w-6xl flex-1 items-start px-5 pb-7 pt-5 min-[380px]:pb-12 sm:min-h-0 sm:items-center sm:px-8 sm:pb-6 sm:pt-10 lg:py-4">
        <div className="flex min-h-[calc(100svh-140px)] w-full flex-col sm:grid sm:min-h-0 sm:items-center sm:gap-6 lg:grid-cols-[1.22fr_0.78fr] lg:gap-12">
          <div className="flex flex-1 flex-col sm:block">
            <div className="flex min-h-[38px] items-center pr-20 sm:block sm:min-h-0 sm:pr-0">
              <span
                className={
                  wet
                    ? 'inline-flex w-fit max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border border-cream/40 bg-cream/12 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-cream min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:py-1.5 min-[380px]:text-[10px] min-[380px]:tracking-[0.15em] sm:px-3.5 sm:text-[11px] sm:tracking-[0.2em]'
                    : 'inline-flex w-fit max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border border-ink/12 bg-white/80 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink/80 shadow-sm min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:py-1.5 min-[380px]:text-[10px] min-[380px]:tracking-[0.15em] sm:px-3.5 sm:text-[11px] sm:tracking-[0.2em]'
                }
              >
                <span
                  className={
                    wet ? 'h-1.5 w-1.5 shrink-0 rounded-full bg-cream' : 'h-1.5 w-1.5 shrink-0 rounded-full bg-ember'
                  }
                />
                {badge}
              </span>
            </div>

            {lang === 'hi' ? (
              <h1
                className={`mt-14 font-serif text-[2.5rem] font-semibold leading-[1.08] tracking-tight sm:mt-6 sm:text-5xl lg:text-6xl ${
                  wet ? 'text-cream' : 'text-ink'
                }`}
              >
                {heroTitle}
              </h1>
            ) : (
              <h1
                className={`mt-14 font-serif text-[clamp(2.35rem,11vw,3.3rem)] font-bold leading-[1.0] tracking-tight min-[380px]:mt-14 sm:mt-4 sm:text-[clamp(2.35rem,5.2vw,4.9rem)] sm:leading-[1.0] ${
                  wet ? 'text-cream' : 'text-ink'
                }`}
              >
                Your restaurant,
                <br />
                <span className="font-bold">poured </span>
                <em className="font-normal italic">slow.</em>
              </h1>
            )}

            <p
              className={`mt-4 max-w-lg text-[15px] leading-[1.5] min-[380px]:mt-5 min-[380px]:text-[17px] min-[380px]:leading-[1.58] sm:mt-4 sm:text-base sm:leading-relaxed lg:text-lg ${
                wet ? 'text-cream/92' : 'text-ink/75'
              }`}
            >
              {heroSubtitle}
            </p>

            <div className="mt-auto pt-14 sm:mt-5 sm:pt-0">
              <div
                ref={ctaRef}
                className="flex flex-col items-stretch gap-2.5 min-[380px]:gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5"
              >
                {wet ? (
                  <>
                    <span className="inline-flex w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-cream px-7 py-3 text-sm font-bold text-ink shadow-lg shadow-black/15 min-[380px]:py-4 min-[380px]:text-[15px] sm:w-auto sm:gap-2 sm:px-7 sm:py-3.5 sm:text-sm">
                      {ctaBookDemo}
                      <ArrowRightIcon className="h-4 w-4 shrink-0" />
                    </span>
                    <span className="inline-flex w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-full border border-cream/70 bg-transparent px-7 py-3 text-sm font-semibold text-cream min-[380px]:py-4 min-[380px]:text-[15px] sm:w-auto sm:gap-2 sm:px-7 sm:py-3.5 sm:text-sm">
                      <LoginIcon className="h-4 w-4 shrink-0" />
                      {ctaStaffLogin}
                    </span>
                  </>
                ) : (
                  <>
                    <Link
                      href="/book-demo"
                      className="inline-flex w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-ink px-7 py-3 text-sm font-bold text-cream shadow-lg shadow-ink/15 transition duration-300 hover:bg-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25 min-[380px]:py-4 min-[380px]:text-[15px] sm:w-auto sm:gap-2 sm:px-7 sm:py-3.5 sm:text-sm"
                    >
                      {ctaBookDemo}
                      <ArrowRightIcon className="h-4 w-4 shrink-0" />
                    </Link>
                    <Link
                      href="/login"
                      className="inline-flex w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-full border border-ink/25 bg-white/70 px-7 py-3 text-sm font-semibold text-ink transition duration-300 hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20 min-[380px]:py-4 min-[380px]:text-[15px] sm:w-auto sm:gap-2 sm:px-7 sm:py-3.5 sm:text-sm"
                    >
                      <LoginIcon className="h-4 w-4 shrink-0" />
                      {ctaStaffLogin}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Circular Rotating SVG Text Badge (shown cleanly on sm+) */}
          <div className="hidden items-center sm:flex lg:justify-end">
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center sm:h-44 sm:w-44 lg:h-48 lg:w-48">
              <svg
                viewBox="0 0 200 200"
                className="pour-badge-spin h-full w-full"
                role={wet ? undefined : 'img'}
                aria-label={wet ? undefined : 'All-in-one POS, Kitchen, and GST Billing'}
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
                    ALL-IN-ONE • POS &amp; KITCHEN • GST BILLING •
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
                  15
                </span>
                <span className="mt-1 font-sans text-[9px] font-bold uppercase tracking-[0.18em] text-ink/70 sm:text-[10px]">
                  Modules
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Preview Rows inside the rising amber pour (below opening fold on mobile) */}
      <div className="mx-auto w-full max-w-6xl px-5 pb-6 pt-10 sm:px-8 sm:pb-4 sm:pt-0">
        <p
          className={`mb-10 font-sans text-[11px] font-bold uppercase tracking-[0.22em] sm:mb-10 ${
            wet ? 'text-cream/85' : 'text-ink/55'
          }`}
        >
          Pick your station
        </p>
        <div
          ref={rowsRef}
          className={`divide-y border-t ${
            wet ? 'divide-cream/22 border-cream/35' : 'divide-ink/12 border-ink/15'
          }`}
        >
          {PREVIEW_ROWS.map((row) =>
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

export function PourScrollHero(props: PourScrollHeroProps) {
  const wrapperRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const liquidRef = useRef<HTMLDivElement>(null)
  const wetLayerRef = useRef<HTMLDivElement>(null)
  const rowsRef = useRef<HTMLDivElement>(null)
  const ctaRef = useRef<HTMLDivElement>(null)
  const dryBadgeId = useId()
  const wetBadgeId = useId()
  const frontGradId = useId()
  const backGradId = useId()
  const crestGradId = useId()

  useEffect(() => {
    const wrapper = wrapperRef.current
    const stage = stageRef.current
    const liquid = liquidRef.current
    const wetLayer = wetLayerRef.current
    if (!wrapper || !stage || !liquid || !wetLayer) return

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
      if (!stage || !liquid || !wetLayer) return
      const stageRect = stage.getBoundingClientRect()
      const stageHeight = stage.offsetHeight || window.innerHeight - getHeaderHeight()
      const isMobile = window.innerWidth < 640
      let waveStartY: number

      if (isMobile && ctaRef.current) {
        // Mobile opening screen: keep the liquid compact around the lower ~32% of
        // the viewport with both larger stacked CTAs fully submerged inside it.
        const ctaTopInStage = ctaRef.current.getBoundingClientRect().top - stageRect.top
        waveStartY = Math.max(0, ctaTopInStage - 82)
      } else {
        const rowsHeight = rowsRef.current?.offsetHeight ?? 0
        const padBottom = 16
        const crestLift = isMobile ? 58 : 52
        const fillMin =
          rowsHeight > 0
            ? rowsHeight + padBottom + crestLift
            : isMobile
              ? Math.max(262, stageHeight * 0.34)
              : Math.max(250, stageHeight * 0.305)
        waveStartY = stageHeight - fillMin
      }

      const waveEndY = -96
      const waveTopY = waveStartY + (waveEndY - waveStartY) * progress

      liquid.style.transform = `translate3d(0, ${waveTopY.toFixed(2)}px, 0)`
      wetLayer.style.clipPath = `inset(${Math.max(0, waveTopY + 46).toFixed(1)}px 0 0 0)`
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

      const scrollable = Math.max(1, rect.height * 0.85)
      return Math.max(0, Math.min(1, -rect.top / scrollable))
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
      aria-label="Hero"
      className="relative bg-cream [overflow-x:clip] lg:h-[235vh]"
    >
      <div
        ref={stageRef}
        className="relative flex min-h-[calc(100svh-71px)] flex-col overflow-hidden border-b border-ink/10 bg-cream lg:sticky lg:top-[71px] lg:h-[calc(100svh-71px)]"
      >
        {/* Interactive Pull-Cord Light Switch hanging from top-right */}
        <PullCordSwitch />

        {/* Soft warm ambient highlight on Cream canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-ember/10 blur-3xl"
        />

        {/* Dry Foreground Content (Ink on Cream, interactive links/buttons, z-10) */}
        <div className="relative z-10 flex w-full flex-1 flex-col">
          <HeroContent {...props} tone="dry" badgePathId={dryBadgeId} rowsRef={rowsRef} ctaRef={ctaRef} />
        </div>

        {/* Scroll-bound rising 3D glossy roasted-amber liquid (z-20) */}
        <div
          ref={liquidRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[calc(100%+140px)] will-change-transform"
          style={{ transform: 'translate3d(0, 68%, 0)' }}
        >
          {/* 3D Layered Meniscus Waves */}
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
                        <stop offset="100%" stopColor="#bd5f1d" stopOpacity="0.92" />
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
                        <stop offset="22%" stopColor="#d17324" />
                        <stop offset="68%" stopColor="#c96a21" />
                        <stop offset="100%" stopColor="#c96a21" />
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

          {/* 3D Volumetric Liquid Body */}
          <div className="pour-liquid-body relative -mt-px h-full w-full overflow-hidden">
            <div className="pour-meniscus-glow pointer-events-none absolute inset-x-0 top-0 h-24" />
            <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#ffdba6]/18 to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#ffdba6]/14 to-transparent" />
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
          style={{ clipPath: 'inset(72% 0 0 0)' }}
        >
          <HeroContent {...props} tone="wet" badgePathId={wetBadgeId} />
        </div>
      </div>
    </section>
  )
}
