'use client'

import Link from 'next/link'
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'

// ============================================================================
// 1. Search Expand
// ============================================================================
export type SearchItem = { label: string; href: string; hint?: string }

export function SearchExpand({
  items,
  placeholder = 'Search pages or dishes...',
}: {
  items: SearchItem[]
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function onDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const filtered = query.trim()
    ? items.filter((item) =>
        `${item.label} ${item.hint ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : items.slice(0, 5)

  return (
    <div ref={rootRef} className="relative flex items-center">
      <div
        className={`flex h-10 items-center overflow-hidden rounded-full border bg-white/90 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open
            ? 'w-60 border-ember/50 pl-3 pr-2 shadow-lg shadow-ink/10 sm:w-64'
            : 'w-10 border-ink/15 hover:border-ember'
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={open ? 'Close search' : 'Open search'}
          aria-expanded={open}
          className="flex h-6 w-6 shrink-0 items-center justify-center text-ink/75 transition hover:text-ember"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="m20 20-3.5-3.5" />
          </svg>
        </button>

        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          aria-hidden={!open}
          tabIndex={open ? 0 : -1}
          className={`min-w-0 flex-1 bg-transparent pl-2 text-xs text-ink outline-none placeholder:text-ink/40 transition-opacity duration-200 ${
            open ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        />
      </div>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl border border-ink/10 bg-white p-1.5 shadow-2xl shadow-ink/15">
          {filtered.length === 0 ? (
            <p className="px-3 py-2.5 text-xs text-ink/55">No matches found.</p>
          ) : (
            filtered.slice(0, 6).map((item) => (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                onClick={() => {
                  setOpen(false)
                  setQuery('')
                }}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs transition hover:bg-cream"
              >
                <span className="font-semibold text-ink">{item.label}</span>
                {item.hint && <span className="text-[10px] text-ink/50">{item.hint}</span>}
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 2. Skeleton Handoff
// ============================================================================
export function SkeletonHandoff({
  loading,
  skeleton,
  children,
}: {
  loading: boolean
  skeleton: ReactNode
  children: ReactNode
}) {
  return (
    <div className="grid">
      <div
        aria-hidden={!loading}
        className={`col-start-1 row-start-1 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          loading ? 'opacity-100 blur-0' : 'pointer-events-none scale-[0.985] opacity-0 blur-[2px]'
        }`}
      >
        {skeleton}
      </div>
      <div
        aria-hidden={loading}
        className={`col-start-1 row-start-1 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          loading
            ? 'pointer-events-none translate-y-2 opacity-0 blur-[2px]'
            : 'translate-y-0 opacity-100 blur-0'
        }`}
      >
        {children}
      </div>
    </div>
  )
}

// ============================================================================
// 3. Tab Pill Glide
// ============================================================================
export function TabPillGlide<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel = 'Tabs',
}: {
  tabs: { id: T; label: string }[]
  value: T
  onChange: (next: T) => void
  ariaLabel?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const [pill, setPill] = useState<{
    left: number
    top: number
    width: number
    height: number
    ready: boolean
  }>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    ready: false,
  })

  useLayoutEffect(() => {
    function measure() {
      const el = btnRefs.current[value]
      if (!el) return
      setPill({
        left: el.offsetLeft,
        top: el.offsetTop,
        width: el.offsetWidth,
        height: el.offsetHeight,
        ready: true,
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (containerRef.current) observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [value, tabs])

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className="relative inline-flex max-w-full flex-wrap items-center justify-center gap-1 rounded-3xl border border-ink/12 bg-white p-1.5 shadow-sm sm:rounded-full"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 rounded-full bg-ink transition-[transform,width,height,opacity] duration-300 ease-[cubic-bezier(0.34,1.36,0.64,1)]"
        style={{
          width: pill.width,
          height: pill.height,
          transform: `translate3d(${pill.left}px, ${pill.top}px, 0)`,
          opacity: pill.ready ? 1 : 0,
        }}
      />
      {tabs.map((tab) => {
        const active = tab.id === value
        return (
          <button
            key={tab.id}
            ref={(node) => {
              btnRefs.current[tab.id] = node
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative z-10 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-200 sm:px-4 sm:py-2 sm:text-sm ${
              active ? 'text-cream' : 'text-ink/70 hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}

// ============================================================================
// 4. Toggle Squash
// ============================================================================
export function ToggleSquash({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}) {
  const [squashing, setSquashing] = useState(false)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function toggle() {
    setSquashing(true)
    onChange(!checked)
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => setSquashing(false), 180)
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={toggle}
      className="inline-flex items-center gap-3 text-sm font-semibold text-ink"
    >
      <span
        className={`relative inline-flex h-8 w-14 items-center rounded-full p-1 transition-colors duration-250 ${
          checked ? 'bg-moss' : 'bg-ink/20'
        }`}
      >
        <span
          className="h-6 w-6 rounded-full bg-white shadow-md transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          style={{
            transform: `translateX(${checked ? 24 : 0}px) scaleX(${squashing ? 1.42 : 1}) scaleY(${squashing ? 0.74 : 1})`,
            transformOrigin: checked ? 'right center' : 'left center',
          }}
        />
      </span>
      <span>{label}</span>
    </button>
  )
}

// ============================================================================
// 5. Origin-Aware Menu
// ============================================================================
export function OriginAwareMenu({
  label,
  origin = 'top-right',
  items,
}: {
  label: string
  origin?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
  items: { label: string; desc?: string; onSelect: () => void }[]
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const posClass =
    origin === 'top-left'
      ? 'left-0 top-full mt-2 origin-top-left'
      : origin === 'bottom-left'
        ? 'left-0 bottom-full mb-2 origin-bottom-left'
        : origin === 'bottom-right'
          ? 'right-0 bottom-full mb-2 origin-bottom-right'
          : 'right-0 top-full mt-2 origin-top-right'

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm transition hover:border-ember hover:text-ember"
      >
        <span>{label}</span>
        <span
          aria-hidden="true"
          className={`text-[10px] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        >
          ▾
        </span>
      </button>

      <div
        role="menu"
        aria-hidden={!open}
        className={`absolute z-40 w-56 rounded-2xl border border-ink/10 bg-white p-1.5 shadow-2xl shadow-ink/15 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${posClass} ${
          open ? 'scale-100 opacity-100' : 'pointer-events-none scale-75 opacity-0'
        }`}
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            onClick={() => {
              item.onSelect()
              setOpen(false)
            }}
            className="block w-full rounded-xl px-3.5 py-2 text-left transition hover:bg-cream"
          >
            <p className="text-sm font-semibold text-ink">{item.label}</p>
            {item.desc && <p className="text-[11px] text-ink/55">{item.desc}</p>}
          </button>
        ))}
      </div>
    </div>
  )
}

// ============================================================================
// 6. Magnetic Button
// ============================================================================
export function MagneticButton({
  children,
  strength = 0.28,
  className = '',
}: {
  children: ReactNode
  strength?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [offset, setOffset] = useState({ x: 0, y: 0, active: false })

  function onMove(event: ReactPointerEvent<HTMLDivElement>) {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const x = (event.clientX - (rect.left + rect.width / 2)) * strength
    const y = (event.clientY - (rect.top + rect.height / 2)) * strength
    setOffset({ x, y, active: true })
  }

  function onLeave() {
    setOffset({ x: 0, y: 0, active: false })
  }

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`inline-block ${className}`}
      style={{
        transform: `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0)`,
        transition: offset.active
          ? 'transform 90ms ease-out'
          : 'transform 460ms cubic-bezier(0.22, 1.4, 0.36, 1)',
      }}
    >
      {children}
    </div>
  )
}

// ============================================================================
// 7. Button to Progress
// ============================================================================
export function ButtonToProgress({
  label = 'Save GST Bill',
  doneLabel = 'Bill Saved!',
  durationMs = 1500,
  onComplete,
}: {
  label?: string
  doneLabel?: string
  durationMs?: number
  onComplete?: () => void
}) {
  const [phase, setPhase] = useState<'idle' | 'progress' | 'done'>('idle')
  const [pct, setPct] = useState(0)
  const rafRef = useRef<number | null>(null)
  const resetRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (resetRef.current) clearTimeout(resetRef.current)
    }
  }, [])

  function start() {
    if (phase !== 'idle') return
    setPhase('progress')
    setPct(0)
    const begin = performance.now()

    function step(now: number) {
      const next = Math.min(100, ((now - begin) / durationMs) * 100)
      setPct(next)
      if (next < 100) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        setPhase('done')
        onComplete?.()
        resetRef.current = setTimeout(() => {
          setPhase('idle')
          setPct(0)
        }, 1600)
      }
    }
    rafRef.current = requestAnimationFrame(step)
  }

  return (
    <button
      type="button"
      onClick={start}
      aria-live="polite"
      className={`relative h-12 overflow-hidden rounded-full font-semibold text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        phase === 'progress'
          ? 'w-56 bg-ink/15'
          : phase === 'done'
            ? 'w-44 bg-moss shadow-lg shadow-moss/25'
            : 'w-48 bg-ember shadow-lg shadow-ember/25 hover:bg-ink'
      }`}
    >
      {phase === 'progress' ? (
        <>
          <span
            className="progress-stripes absolute inset-y-0 left-0 rounded-full bg-ember transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
          <span className="relative z-10 font-mono text-xs font-bold text-ink mix-blend-normal">
            {Math.round(pct)}%
          </span>
        </>
      ) : phase === 'done' ? (
        <span className="inline-flex items-center gap-2 text-sm">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-4 w-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.2 4.2L19 7" />
          </svg>
          {doneLabel}
        </span>
      ) : (
        <span className="text-sm">{label}</span>
      )}
    </button>
  )
}

// ============================================================================
// 8. Velocity Tilt
// ============================================================================
export function VelocityTilt({
  children,
  maxTilt = 9,
  className = '',
}: {
  children: ReactNode
  maxTilt?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const lastRef = useRef<{ x: number; y: number; t: number } | null>(null)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })

  function onMove(event: ReactPointerEvent<HTMLDivElement>) {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const now = performance.now()
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height

    let vx = 0
    let vy = 0
    if (lastRef.current) {
      const dt = Math.max(16, now - lastRef.current.t)
      vx = (event.clientX - lastRef.current.x) / dt
      vy = (event.clientY - lastRef.current.y) / dt
    }
    lastRef.current = { x: event.clientX, y: event.clientY, t: now }

    const clamp = (v: number) => Math.max(-maxTilt * 1.4, Math.min(maxTilt * 1.4, v))
    const ry = clamp((px - 0.5) * maxTilt * 2 + vx * 3)
    const rx = clamp((0.5 - py) * maxTilt * 2 - vy * 3)
    setTilt({ rx, ry, gx: px * 100, gy: py * 100, active: true })
  }

  function onLeave() {
    lastRef.current = null
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })
  }

  return (
    <div style={{ perspective: '1000px' }} className={className}>
      <div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="relative"
        style={{
          transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
          transition: tilt.active
            ? 'transform 90ms ease-out'
            : 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
          transformStyle: 'preserve-3d',
        }}
      >
        {children}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[2rem] transition-opacity duration-300"
          style={{
            opacity: tilt.active ? 0.3 : 0,
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.55), transparent 60%)`,
          }}
        />
      </div>
    </div>
  )
}

// ============================================================================
// 9. Hold to Confirm
// ============================================================================
export function HoldToConfirm({
  label = 'Hold to clear order',
  confirmedLabel = 'Order Cleared!',
  durationMs = 1100,
  onConfirm,
}: {
  label?: string
  confirmedLabel?: string
  durationMs?: number
  onConfirm?: () => void
}) {
  const [progress, setProgress] = useState(0)
  const [confirmed, setConfirmed] = useState(false)
  const [holding, setHolding] = useState(false)
  const rafRef = useRef<number | null>(null)
  const resetRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function cancel() {
    setHolding(false)
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    if (!confirmed) setProgress(0)
  }

  function startHold() {
    if (confirmed) return
    setHolding(true)
    const start = performance.now()

    function step(now: number) {
      const next = Math.min(100, ((now - start) / durationMs) * 100)
      setProgress(next)
      if (next < 100) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        setHolding(false)
        setConfirmed(true)
        onConfirm?.()
        resetRef.current = setTimeout(() => {
          setConfirmed(false)
          setProgress(0)
        }, 1600)
      }
    }
    rafRef.current = requestAnimationFrame(step)
  }

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (resetRef.current) clearTimeout(resetRef.current)
    }
  }, [])

  return (
    <button
      type="button"
      onPointerDown={startHold}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) startHold()
      }}
      onKeyUp={cancel}
      className={`relative h-12 select-none overflow-hidden rounded-full border px-6 text-sm font-bold transition-transform duration-150 ${
        confirmed
          ? 'border-moss bg-moss text-white'
          : holding
            ? 'scale-[0.96] border-red-400 bg-red-50 text-red-700'
            : 'border-red-200 bg-red-50 text-red-700 hover:border-red-300'
      }`}
    >
      {!confirmed && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 bg-red-600/20"
          style={{ width: `${progress}%` }}
        />
      )}
      <span className="relative z-10">{confirmed ? confirmedLabel : label}</span>
    </button>
  )
}

// ============================================================================
// 10. Liquid Heart
// ============================================================================
const DROPLET_ANGLES = [0, 60, 120, 180, 240, 300]

export function LiquidHeart({
  initialLiked = false,
  label = 'Favorite dish',
}: {
  initialLiked?: boolean
  label?: string
}) {
  const clipId = useId()
  const [liked, setLiked] = useState(initialLiked)
  const [burstKey, setBurstKey] = useState(0)

  function toggle() {
    setLiked((prev) => {
      const next = !prev
      if (next) setBurstKey((k) => k + 1)
      return next
    })
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={liked}
      aria-label={label}
      className="group relative inline-flex items-center gap-2.5 rounded-full border border-ink/12 bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm transition hover:border-ember/40"
    >
      <span className="relative flex h-7 w-7 items-center justify-center">
        {liked && burstKey > 0 && (
          <span key={burstKey} aria-hidden="true" className="pointer-events-none absolute inset-0">
            <span className="animate-heart-ring absolute inset-0 rounded-full border-2 border-ember" />
            {DROPLET_ANGLES.map((angle) => (
              <span
                key={angle}
                className="animate-heart-burst absolute left-1/2 top-1/2 h-1.5 w-1.5 -ml-[3px] -mt-[3px] rounded-full bg-ember"
                style={{ '--angle': `${angle}deg` } as CSSProperties}
              />
            ))}
          </span>
        )}
        <svg
          viewBox="0 0 24 24"
          className={`h-6 w-6 ${liked ? 'animate-heart-pop' : ''}`}
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <path d="M12 20.5s-7.5-4.7-9.5-9C.9 8.1 2.8 4.5 6.5 4.5c2 0 3.7 1.1 4.8 2.7l.7 1 .7-1c1.1-1.6 2.8-2.7 4.8-2.7 3.7 0 5.6 3.6 4 7-2 4.3-9.5 9-9.5 9z" />
            </clipPath>
          </defs>
          <path
            d="M12 20.5s-7.5-4.7-9.5-9C.9 8.1 2.8 4.5 6.5 4.5c2 0 3.7 1.1 4.8 2.7l.7 1 .7-1c1.1-1.6 2.8-2.7 4.8-2.7 3.7 0 5.6 3.6 4 7-2 4.3-9.5 9-9.5 9z"
            fill="none"
            stroke={liked ? '#d65a2b' : 'currentColor'}
            strokeWidth="1.8"
            className="text-ink/50 transition-colors duration-200"
          />
          <g clipPath={`url(#${clipId})`}>
            <rect
              x="0"
              y={liked ? 0 : 24}
              width="24"
              height="24"
              fill="#d65a2b"
              className="transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
          </g>
        </svg>
      </span>
      <span className={liked ? 'text-ember' : 'text-ink/75'}>{liked ? 'Loved!' : label}</span>
    </button>
  )
}
