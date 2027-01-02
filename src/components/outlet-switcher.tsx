'use client'

import { usePathname } from 'next/navigation'
import { useRef, useTransition } from 'react'
import { switchOutlet } from '@/app/hub/actions'
import type { OutletOption } from '@/lib/outlet'

type OutletSwitcherProps = {
  outlets: OutletOption[]
  activeOutletId: string | null
  activeOutletName: string
  canSwitch: boolean
  compact?: boolean
  tone?: 'light' | 'dark'
}

export function OutletSwitcher({
  outlets,
  activeOutletId,
  activeOutletName,
  canSwitch,
  compact = false,
  tone = 'dark',
}: OutletSwitcherProps) {
  const pathname = usePathname()
  const formRef = useRef<HTMLFormElement>(null)
  const [pending, startTransition] = useTransition()

  if (!activeOutletId && outlets.length === 0) return null

  const isLight = tone === 'light'

  if (!canSwitch || outlets.length <= 1) {
    return (
      <span
        title="Assigned outlet (locked)"
        className={`inline-flex max-w-[200px] items-center gap-1.5 truncate rounded-lg border px-3 py-1.5 text-[11px] font-semibold ${
          isLight
            ? 'border-[#d3dce6] bg-[#f8f9fa] text-[#09151f]'
            : 'border-white/20 bg-[#122333] text-white/90'
        } ${compact ? 'w-full justify-center' : ''}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-3 w-3 shrink-0 text-[#c52031]">
          <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        <span className="truncate">{activeOutletName}</span>
      </span>
    )
  }

  return (
    <form
      ref={formRef}
      action={(formData) => {
        startTransition(() => {
          void switchOutlet(formData)
        })
      }}
      className={compact ? 'w-full' : 'inline-flex shrink-0 items-center'}
    >
      <input type="hidden" name="return_to" value={pathname || '/dashboard'} />
      <label className="sr-only" htmlFor={compact ? 'mobile-outlet-switcher' : 'header-outlet-switcher'}>
        Active outlet
      </label>
      <select
        id={compact ? 'mobile-outlet-switcher' : 'header-outlet-switcher'}
        name="outlet_id"
        defaultValue={activeOutletId ?? ''}
        disabled={pending}
        onChange={() => formRef.current?.requestSubmit()}
        aria-label="Switch outlet"
        className={`cursor-pointer truncate rounded-lg border py-1.5 pl-3 pr-7 text-[11px] font-semibold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[#c52031]/20 disabled:opacity-60 ${
          isLight
            ? 'border-[#d3dce6] bg-[#f8f9fa] text-[#09151f] hover:border-[#c52031]'
            : 'border-white/20 bg-[#122333] text-white hover:border-[#c52031]'
        } ${compact ? 'w-full' : 'max-w-[200px]'}`}
      >
        {outlets.map((outlet) => (
          <option key={outlet.id} value={outlet.id} className="bg-white text-[#09151f]">
            {outlet.name}
            {outlet.city ? ` (${outlet.city})` : ''}
          </option>
        ))}
      </select>
    </form>
  )
}
