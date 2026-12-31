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
}

export function OutletSwitcher({
  outlets,
  activeOutletId,
  activeOutletName,
  canSwitch,
  compact = false,
}: OutletSwitcherProps) {
  const pathname = usePathname()
  const formRef = useRef<HTMLFormElement>(null)
  const [pending, startTransition] = useTransition()

  if (!activeOutletId && outlets.length === 0) return null

  if (!canSwitch || outlets.length <= 1) {
    return (
      <span
        title="Assigned outlet (locked)"
        className={`inline-flex max-w-[180px] items-center gap-1.5 truncate rounded-full border border-moss/25 bg-moss/10 px-3 py-1 text-[11px] font-bold text-moss ${
          compact ? 'w-full justify-center' : ''
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-3 w-3 shrink-0">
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
        className={`cursor-pointer truncate rounded-full border border-moss/25 bg-moss/10 py-1.5 pl-3 pr-7 text-[11px] font-bold text-moss transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20 disabled:opacity-60 ${
          compact ? 'w-full' : 'max-w-[180px]'
        }`}
      >
        {outlets.map((outlet) => (
          <option key={outlet.id} value={outlet.id} className="bg-white text-ink">
            {outlet.name}
            {outlet.city ? ` (${outlet.city})` : ''}
          </option>
        ))}
      </select>
    </form>
  )
}
