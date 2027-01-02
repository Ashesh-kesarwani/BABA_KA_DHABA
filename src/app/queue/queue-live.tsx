'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'

export function QueueLiveControls({ outletId }: { outletId: string | null }) {
  const router = useRouter()
  const [live, setLive] = useState(false)
  const [clock, setClock] = useState('')

  useEffect(() => {
    const fmt = new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })
    const updateClock = () => setClock(fmt.format(new Date()))
    updateClock()
    const clockId = window.setInterval(updateClock, 1000)
    const refreshId = window.setInterval(() => router.refresh(), 12000)

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    let cleanup: (() => void) | undefined

    if (url && key) {
      const supabase = createBrowserClient(url, key)
      const filter = outletId
        ? { event: '*' as const, schema: 'public', table: 'orders', filter: `outlet_id=eq.${outletId}` }
        : { event: '*' as const, schema: 'public', table: 'orders' }
      const channel = supabase
        .channel(`queue-orders-${outletId ?? 'all'}-${Date.now()}`)
        .on('postgres_changes', filter, () => router.refresh())
        .subscribe((status) => setLive(status === 'SUBSCRIBED'))
      cleanup = () => {
        void supabase.removeChannel(channel)
      }
    }

    return () => {
      window.clearInterval(clockId)
      window.clearInterval(refreshId)
      cleanup?.()
    }
  }, [outletId, router])

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.()
    } else {
      void document.exitFullscreen?.()
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="font-mono text-sm font-semibold text-white/90">{clock || 'IST'}</span>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#122333] px-3 py-1 text-xs font-semibold text-white/90">
        <span className={`h-2 w-2 rounded-full ${live ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
        {live ? 'Live' : 'Auto-Sync'}
      </span>
      <button
        type="button"
        onClick={toggleFullscreen}
        className="rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#c52031] hover:bg-[#c52031]"
      >
        Fullscreen
      </button>
    </div>
  )
}
