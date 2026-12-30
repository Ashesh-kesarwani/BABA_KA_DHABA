'use client'

import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTheme } from '@/components/theme-provider'

const BASE_CORD = 58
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

  const cordHeight = BASE_CORD + pull + Math.max(0, mag.y)
  const angleDeg = -mag.x * 0.65

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 z-40 flex justify-end pr-4 sm:pr-8 lg:pr-12"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, display: 'flex', justifyContent: 'flex-end' }}
    >
      <div
        ref={zoneRef}
        onPointerMove={onZoneMove}
        onPointerLeave={onZoneLeave}
        className="pointer-events-auto flex flex-col items-center px-6 pb-8"
      >
      {/* Ceiling brass mount tucked flush under navbar edge */}
      <span
        aria-hidden="true"
        className={`h-2.5 w-8 rounded-b-full border-x border-b shadow-sm transition-colors duration-300 ${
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
          className="group relative flex cursor-grab touch-none flex-col items-center px-3 pb-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember/60 focus-visible:ring-offset-2 active:cursor-grabbing"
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
              height: `${cordHeight}px`,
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
                  ? 'h-16 w-16 bg-ember/35 blur-md opacity-100'
                  : isDark
                    ? 'h-11 w-11 bg-ember/25 blur-md opacity-85'
                    : 'h-12 w-12 bg-[#f0bd7b]/50 blur-md opacity-90'
              }`}
            />

            <span
              className={`relative flex h-8 w-5 items-center justify-center rounded-full border shadow-md transition-all duration-300 group-hover:scale-110 ${
                isDark
                  ? 'border-[#f0bd7b]/65 bg-[#2a1d16] shadow-black/50'
                  : 'border-ink/20 bg-ember shadow-ember/30'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full transition-colors duration-300 ${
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
            className={`animate-cord-cue pointer-events-none mt-1.5 flex items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em] transition-colors duration-300 ${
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
