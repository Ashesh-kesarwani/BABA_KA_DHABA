'use client'

import { useEffect, useState } from 'react'

function formatElapsed(ms: number) {
  const mins = Math.max(0, Math.floor(ms / 60000))
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  const rem = mins % 60
  return `${hrs}h ${String(rem).padStart(2, '0')}m`
}

export function ElapsedTimer({
  since,
  warnAfterMins = 10,
  dangerAfterMins = 20,
  showUrgentLabel = false,
}: {
  since: string
  warnAfterMins?: number
  dangerAfterMins?: number
  showUrgentLabel?: boolean
}) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000)
    return () => window.clearInterval(id)
  }, [])

  const ms = now - new Date(since).getTime()
  const mins = Math.max(0, Math.floor(ms / 60000))
  const label = formatElapsed(ms)

  const tone =
    mins >= dangerAfterMins
      ? 'bg-[#c52031] text-white'
      : mins >= warnAfterMins
        ? 'bg-amber-100 text-amber-900 border border-amber-300'
        : 'bg-[#f1f5f9] text-[#4b5964] border border-[#cbd5e1]'

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${tone}`}>
      {mins >= dangerAfterMins && (
        <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
      )}
      <span>{label}</span>
      {showUrgentLabel && mins >= dangerAfterMins && <span>· URGENT</span>}
      {showUrgentLabel && mins >= warnAfterMins && mins < dangerAfterMins && <span>· LATE</span>}
    </span>
  )
}
