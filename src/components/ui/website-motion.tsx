'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { OrangeBubbles } from './orange-bubbles'

// Shared reveal hook using IntersectionObserver (fires once, respects reduced motion)
function useInView(threshold = 0.12) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold, rootMargin: '0px 0px -24px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [threshold])

  return { ref, visible }
}

// ============================================================================
// 1. Growing card — scales smoothly into view and grows subtly on hover
// ============================================================================
export function GrowingCard({
  children,
  className = '',
  delayMs = 0,
}: {
  children: ReactNode
  className?: string
  delayMs?: number
}) {
  const { ref, visible } = useInView(0.1)

  return (
    <div
      ref={ref}
      style={{ transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
      className={`transform-gpu transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.022] ${
        visible ? 'scale-100 translate-y-0 opacity-100' : 'scale-[0.94] translate-y-4 opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  )
}

// ============================================================================
// 2. Shrinking headline — gently scales down as you scroll past it
// ============================================================================
export function ShrinkingHeadline({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let rafId = 0
    function update() {
      rafId = 0
      if (!el) return
      const rect = el.getBoundingClientRect()
      // Gently shrink from 1.0 down to 0.88 as the heading approaches/passes the top edge
      const progress = Math.max(0, Math.min(1, (160 - rect.top) / 360))
      const scale = 1 - progress * 0.12
      el.style.transform = `scale(${scale.toFixed(4)})`
    }

    function onScroll() {
      if (!rafId) rafId = window.requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <div
      ref={ref}
      className={`origin-left will-change-transform ${className}`}
      style={{ transform: 'scale(1)' }}
    >
      {children}
    </div>
  )
}

// ============================================================================
// 3. Draw underline — draws left-to-right on hover or automatically when visible
// ============================================================================
export function DrawUnderline({
  children,
  auto = false,
  className = '',
}: {
  children: ReactNode
  auto?: boolean
  className?: string
}) {
  const { ref, visible } = useInView(0.2)

  return (
    <span
      ref={ref}
      className={`draw-underline ${auto && visible ? 'draw-underline-auto' : ''} ${className}`}
    >
      {children}
    </span>
  )
}

// ============================================================================
// 4. Button to tick — morphs into an animated checkmark pill on click
// ============================================================================
export function ButtonToTick({
  label,
  doneLabel = 'Done',
  copyText,
  onClick,
  className = '',
  variant = 'solid',
}: {
  label: string
  doneLabel?: string
  copyText?: string
  onClick?: () => void
  className?: string
  variant?: 'solid' | 'ghost'
}) {
  const [done, setDone] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  async function handleClick() {
    if (done) return
    if (copyText && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(copyText)
      } catch {
        // Clipboard may be unavailable; still confirm click action visually
      }
    }
    onClick?.()
    setDone(true)
    timerRef.current = setTimeout(() => setDone(false), 1800)
  }

  const base =
    variant === 'ghost'
      ? done
        ? 'border-moss bg-moss text-cream'
        : 'border-ink/15 bg-white/80 text-ink hover:border-ember hover:text-ember'
      : done
        ? 'border-moss bg-moss text-cream shadow-md shadow-moss/25'
        : 'border-ember bg-ember text-white shadow-md shadow-ember/20 hover:border-ink hover:bg-ink'

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-live="polite"
      className={`inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border px-4 text-xs font-bold transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        done ? 'scale-[1.03]' : ''
      } ${base} ${className}`}
    >
      {done ? (
        <>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
            className="animate-tick-pop h-4 w-4"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m5 12.5 4.2 4.2L19 7"
              className="animate-tick-stroke"
            />
          </svg>
          <span>{doneLabel}</span>
        </>
      ) : (
        <span>{label}</span>
      )}
    </button>
  )
}

// ============================================================================
// 5. Gallery stretch — horizontal accordion strip expanding the active panel
// ============================================================================
export type StretchItem = {
  tag: string
  title: string
  body: string
  meta?: string
}

export function GalleryStretch({ items }: { items: StretchItem[] }) {
  const [active, setActive] = useState(0)

  return (
    <div className="flex flex-col gap-3 md:h-[260px] md:flex-row">
      {items.map((item, idx) => {
        const isOpen = idx === active
        return (
          <button
            key={item.title}
            type="button"
            onMouseEnter={() => setActive(idx)}
            onFocus={() => setActive(idx)}
            onClick={() => setActive(idx)}
            aria-expanded={isOpen}
            className={`group relative isolate flex cursor-pointer flex-col justify-between overflow-hidden rounded-[1.75rem] border p-6 text-left transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:min-w-0 ${
              isOpen
                ? 'border-moss bg-moss text-cream shadow-[0_24px_60px_-34px_rgba(43,30,22,0.55)] md:flex-[2.6]'
                : 'border-ink/10 bg-white text-ink hover:border-ember/40 md:flex-[1]'
            }`}
          >
            {!isOpen && <OrangeBubbles density="subtle" />}
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[11px] font-bold uppercase tracking-[0.18em] ${
                  isOpen ? 'text-ember' : 'text-ink/50'
                }`}
              >
                {item.tag}
              </span>
              <span
                className={`font-mono text-xs font-bold ${
                  isOpen ? 'text-cream/65' : 'text-ink/35'
                }`}
              >
                0{idx + 1}
              </span>
            </div>

            <div className="mt-5">
              <h3
                className={`font-serif text-xl font-semibold leading-snug transition-colors sm:text-2xl ${
                  isOpen ? 'text-cream' : 'text-ink'
                }`}
              >
                {item.title}
              </h3>
              <p
                className={`mt-2 text-sm leading-relaxed transition-all duration-300 ${
                  isOpen
                    ? 'max-h-40 opacity-100 text-cream/80'
                    : 'max-h-24 opacity-80 text-ink/60 md:max-h-0 md:overflow-hidden md:opacity-0'
                }`}
              >
                {item.body}
              </p>
              {item.meta && isOpen && (
                <p className="mt-3 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ember">
                  {item.meta}
                </p>
              )}
            </div>
          </button>
        )
      })}
    </div>
  )
}

// ============================================================================
// 6. Soft shake — gentle horizontal shake wrapper triggered by shakeKey changes
// ============================================================================
export function SoftShake({
  shakeKey,
  children,
  className = '',
}: {
  shakeKey: number
  children: ReactNode
  className?: string
}) {
  return (
    <div key={shakeKey} className={`${shakeKey > 0 ? 'animate-soft-shake' : ''} ${className}`}>
      {children}
    </div>
  )
}

// ============================================================================
// 8. Grey shapes — subtle warm-grey ambient drifting geometric backdrop shapes
// ============================================================================
export function GreyShapes({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <div className="animate-grey-drift absolute -left-16 top-16 h-64 w-64 rounded-full bg-[#8f8980]/10 blur-2xl" />
      <div className="animate-grey-drift-alt absolute right-[8%] top-28 h-28 w-28 rounded-[2rem] border border-[#8f8980]/18 bg-[#8f8980]/[0.06]" />
      <div className="animate-grey-drift absolute bottom-20 left-[14%] h-20 w-20 rounded-full border border-[#8f8980]/20 bg-[#8f8980]/[0.05]" />
      <div className="animate-grey-drift-alt absolute -right-20 bottom-12 h-72 w-72 rounded-full bg-[#8f8980]/[0.09] blur-2xl" />
    </div>
  )
}

// ============================================================================
// 10. Curtain — scroll-triggered clip-path curtain reveal for banners & cards
// ============================================================================
export function CurtainReveal({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const { ref, visible } = useInView(0.1)

  return (
    <div
      ref={ref}
      style={{
        clipPath: visible ? 'inset(0 0 0% 0 round 2rem)' : 'inset(0 0 18% 0 round 2rem)',
      }}
      className={`transition-[clip-path,opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  )
}
