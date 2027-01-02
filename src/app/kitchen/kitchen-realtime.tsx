'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'

const SOUND_KEY = 'bkd_kot_sound'

function playKitchenBell(ctx: AudioContext) {
  const now = ctx.currentTime
  const notes = [
    { freq: 880, start: 0, dur: 0.22 },
    { freq: 1174.66, start: 0.14, dur: 0.36 },
  ]
  for (const n of notes) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(n.freq, now + n.start)
    gain.gain.setValueAtTime(0.001, now + n.start)
    gain.gain.exponentialRampToValueAtTime(0.24, now + n.start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now + n.start)
    osc.stop(now + n.start + n.dur + 0.02)
  }
}

export function KitchenRealtime({ outletId }: { outletId?: string | null }) {
  const router = useRouter()
  const [live, setLive] = useState(false)
  const [soundOn, setSoundOn] = useState(true)
  const [hydrated, setHydrated] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [lastKotFlash, setLastKotFlash] = useState<string | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const soundOnRef = useRef(true)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SOUND_KEY)
      if (saved === 'off') {
        setSoundOn(false)
        soundOnRef.current = false
      }
    } catch {
      // Ignore storage failures
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    soundOnRef.current = soundOn
    if (!hydrated) return
    try {
      window.localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off')
    } catch {
      // Ignore storage failures
    }
  }, [soundOn, hydrated])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const ringBell = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx()
      }
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') {
        void ctx.resume().then(() => playKitchenBell(ctx))
      } else {
        playKitchenBell(ctx)
      }
    } catch {
      // Ignore audio failures on restricted browsers
    }
  }, [])

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    if (!url || !key) return

    const supabase = createBrowserClient(url, key)
    const subscriptionFilter = outletId
      ? { event: '*' as const, schema: 'public', table: 'kots', filter: `outlet_id=eq.${outletId}` }
      : { event: '*' as const, schema: 'public', table: 'kots' }

    const channel = supabase
      .channel(`kitchen-kots-${outletId ?? 'all'}-${Date.now()}`)
      .on('postgres_changes', subscriptionFilter, (payload) => {
        if (payload.eventType === 'INSERT') {
          const rec = payload.new as { kot_number?: string; table_name?: string } | null
          const label = rec?.kot_number || rec?.table_name || 'New ticket'
          setLastKotFlash(`New KOT: ${label}`)
          setTimeout(() => setLastKotFlash(null), 5000)
          if (soundOnRef.current) ringBell()
        }
        router.refresh()
      })
      .subscribe((status) => {
        setLive(status === 'SUBSCRIBED')
      })

    const fallbackTimer = setInterval(() => {
      router.refresh()
    }, 20000)

    return () => {
      clearInterval(fallbackTimer)
      supabase.removeChannel(channel)
    }
  }, [router, outletId, ringBell])

  function toggleSound() {
    const next = !soundOn
    setSoundOn(next)
    if (next) ringBell()
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Ignore fullscreen denial
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {lastKotFlash && (
        <span
          role="status"
          className="animate-pulse rounded-full bg-[#c52031] px-3 py-1.5 text-[11px] font-bold text-white"
        >
          {lastKotFlash}
        </span>
      )}
      <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white/70 px-3 py-1.5 text-[11px] font-bold text-ink/65">
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-ember' : 'bg-ink/25'}`}
        />
        {live ? 'Live' : 'Connecting'}
      </span>
      <button
        type="button"
        onClick={toggleSound}
        aria-pressed={soundOn}
        className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
          soundOn
            ? 'border-[#c52031]/35 bg-[#fdf5f6] text-[#c52031] hover:bg-[#c52031] hover:text-white'
            : 'border-ink/15 bg-white/70 text-ink/55 hover:border-ink/30'
        }`}
      >
        {soundOn ? 'Bell On' : 'Bell Muted'}
      </button>
      <button
        type="button"
        onClick={ringBell}
        className="rounded-full border border-ink/15 bg-white/70 px-3 py-1.5 text-[11px] font-bold text-ink/70 transition hover:border-ember hover:text-ember"
      >
        Test Chime
      </button>
      <button
        type="button"
        onClick={toggleFullscreen}
        className="rounded-full border border-ink/15 bg-white/70 px-3 py-1.5 text-[11px] font-bold text-ink/70 transition hover:border-ember hover:text-ember"
      >
        {isFullscreen ? 'Exit Full' : 'Fullscreen'}
      </button>
    </div>
  )
}
