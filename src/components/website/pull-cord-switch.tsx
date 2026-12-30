'use client'

import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTheme } from '@/components/theme-provider'

const MAX_PULL = 66
const TRIGGER_PULL = 26

export function PullCordSwitch() {
  const { isDark, toggleTheme } = useTheme()
  const [pull, setPull] = useState(0)
  const [mag, setMag] = useState({ x: 0, y: 0, active: false })
  const [dragging, setDragging] = useState(false)
  const [flash, setFlash] = useState(false)
  const zoneRef = useRef<HTMLDivElement>(null)
  const startYRef = useRef<number | null>(null)
  const startXRef = useRef<number | null>(null)
  const movedRef = useRef(false)
  const toggledDuringDragRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function triggerClickToggle() {
    if (timerRef.current) clearTimeout(timerRef.current)
    setPull(42)
    setFlash(true)
    toggleTheme()
    timerRef.current = setTimeout(() => {
      setPull(0)
      setFlash(false)
    }, 240)
  }

  function onZoneMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (dragging) return
    const rect = zoneRef.current?.getBoundingClientRect()
    if (!rect) return
    const cx = rect.left + rect.width / 2
    const cy = rect.top + 78
    const dx = Math.max(-24, Math.min(24, (e.clientX - cx) * 0.42))
    const dy = Math.max(-6, Math.min(18, (e.clientY - cy) * 0.28))
    setMag({ x: dx, y: dy, active: true })
  }

  function onZoneLeave() {
    if (dragging) return
    setMag({ x: 0, y: 0, active: false })
  }

  function onPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    startYRef.current = e.clientY
    startXRef.current = e.clientX
    movedRef.current = false
    toggledDuringDragRef.current = false
    setDragging(true)
  }

  function onPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    if (startYRef.current === null || startXRef.current === null) return
    const deltaY = Math.max(0, Math.min(MAX_PULL, e.clientY - startYRef.current))
    const deltaX = Math.max(-28, Math.min(28, (e.clientX - startXRef.current) * 0.55))
    if (deltaY > 5 || Math.abs(deltaX) > 6) movedRef.current = true
    setPull(deltaY)
    setMag({ x: deltaX, y: 0, active: true })

    if (deltaY >= TRIGGER_PULL && !toggledDuringDragRef.current) {
      toggledDuringDragRef.current = true
      setFlash(true)
      toggleTheme()
      window.setTimeout(() => setFlash(false), 320)
    }
  }

  function endDrag() {
    if (startYRef.current === null) return
    const wasTap = !movedRef.current
    startYRef.current = null
    startXRef.current = null
    setDragging(false)
    if (wasTap) {
      triggerClickToggle()
    } else {
      setPull(0)
      setMag({ x: 0, y: 0, active: false })
    }
  }

  const extraCord = pull + Math.max(0, mag.y)
  const angleDeg = -mag.x * 0.65

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-40 flex justify-end pr-2 [--cord-base:30px] sm:pr-5 sm:[--cord-base:54px] lg:pr-12">
      <div
        ref={zoneRef}
        onPointerMove={onZoneMove}
        onPointerLeave={onZoneLeave}
        className="pointer-events-auto flex flex-col items-center px-1.5 pb-4 sm:px-6 sm:pb-6"
      >
      {/* Ceiling brass mount tucked flush under navbar edge */}
      <span
        aria-hidden="true"
        className={`h-2 w-6 rounded-b-full border-x border-b shadow-sm transition-colors duration-300 sm:h-2.5 sm:w-8 ${
          isDark ? 'border-cream/25 bg-[#3b2c22]' : 'border-ink/20 bg-moss'
        }`}
      />

      {/* Idle pendulum sway wrapper (pauses cleanly when magnetic cursor or drag is active) */}
      <div
        className={mag.active || dragging ? 'origin-top' : 'animate-cord-sway origin-top'}
        style={{
          transform: mag.active || dragging ? `rotate(${angleDeg.toFixed(2)}deg)` : undefined,
          transition: dragging
            ? 'none'
            : mag.active
              ? 'transform 110ms ease-out'
              : 'transform 560ms cubic-bezier(0.22, 1.45, 0.36, 1)',
        }}
      >
        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          aria-label={isDark ? 'Pull cord to switch to light mode' : 'Pull cord to switch to dark mode'}
          title={isDark ? 'Pull for light mode' : 'Pull for dark mode'}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              triggerClickToggle()
            }
          }}
          className="group relative flex cursor-grab touch-none flex-col items-center px-2 pb-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember/60 focus-visible:ring-offset-2 active:cursor-grabbing sm:px-3 sm:pb-2"
        >
          {/* Braided cord line */}
          <span
            aria-hidden="true"
            className={`w-[2px] rounded-full ${
              isDark
                ? 'bg-gradient-to-b from-[#d9c3a5] via-[#9e8669] to-[#e59445]'
                : 'bg-gradient-to-b from-moss via-ink/70 to-ember'
            }`}
            style={{
              height: `calc(var(--cord-base) + ${extraCord}px)`,
              transition: dragging
                ? 'none'
                : mag.active
                  ? 'height 110ms ease-out'
                  : 'height 480ms cubic-bezier(0.22, 1.55, 0.36, 1)',
            }}
          />

          {/* Tactile glowing pull handle */}
          <span className="relative -mt-1 flex items-center justify-center">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute rounded-full transition-all duration-500 ${
                flash
                  ? 'h-12 w-12 bg-ember/35 blur-md opacity-100 sm:h-16 sm:w-16'
                  : isDark
                    ? 'h-8 w-8 bg-ember/25 blur-md opacity-85 sm:h-11 sm:w-11'
                    : 'h-9 w-9 bg-[#f0bd7b]/50 blur-md opacity-90 sm:h-12 sm:w-12'
              }`}
            />

            <span
              className={`relative flex h-6 w-4 items-center justify-center rounded-full border shadow-md transition-all duration-300 group-hover:scale-110 sm:h-8 sm:w-5 ${
                isDark
                  ? 'border-[#f0bd7b]/65 bg-[#2a1d16] shadow-black/50'
                  : 'border-ink/20 bg-ember shadow-ember/30'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 sm:h-2 sm:w-2 ${
                  isDark
                    ? 'bg-[#f0bd7b] shadow-[0_0_8px_rgba(240,189,123,0.95)]'
                    : 'bg-cream shadow-[0_0_8px_rgba(247,242,232,0.95)]'
                }`}
              />
            </span>
          </span>

          {/* Always-visible subtle downward pull hint so visitors know to tug it */}
          <span
            aria-hidden="true"
            className={`animate-cord-cue pointer-events-none mt-1 flex items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-[0.12em] transition-colors duration-300 sm:mt-1.5 sm:px-2 sm:text-[9px] sm:tracking-[0.14em] ${
              isDark ? 'bg-cream/12 text-cream/90' : 'bg-ink/8 text-ink/75'
            }`}
          >
            <span>↓</span>
            <span>{isDark ? 'Pull on' : 'Pull'}</span>
          </span>
        </button>
      </div>
      </div>
    </div>
  )
}
