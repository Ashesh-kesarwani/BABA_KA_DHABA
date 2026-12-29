'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'

export function KitchenRealtime() {
  const router = useRouter()
  const [live, setLive] = useState(false)

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    if (!url || !key) return

    const supabase = createBrowserClient(url, key)
    const channel = supabase
      .channel(`kitchen-kots-${Date.now()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kots' },
        () => {
          router.refresh()
        },
      )
      .subscribe((status) => {
        setLive(status === 'SUBSCRIBED')
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [router])

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white/70 px-3 py-1.5 text-[11px] font-bold text-ink/65">
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-emerald-500' : 'bg-ink/25'}`}
      />
      {live ? 'Live' : 'Connecting'}
    </span>
  )
}
