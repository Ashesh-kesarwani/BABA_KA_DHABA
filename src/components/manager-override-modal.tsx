'use client'

import { useState } from 'react'
import { ghostButtonClass, inputClass, labelClass, primaryButtonClass } from '@/app/menu/styles'

type ManagerOverrideModalProps = {
  open: boolean
  title: string
  description: string
  hasManagerPin: boolean
  confirmLabel?: string
  onCancel: () => void
  onConfirm: (pin: string, reason: string) => void
}

export function ManagerOverrideModal({
  open,
  title,
  description,
  hasManagerPin,
  confirmLabel = 'Authorize & Continue',
  onCancel,
  onConfirm,
}: ManagerOverrideModalProps) {
  const [pin, setPin] = useState('')
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')

  if (!open) return null

  function handleSubmit() {
    const cleanReason = reason.trim()
    const cleanPin = pin.trim()
    if (!cleanReason) {
      setErr('Please enter a reason for the audit log.')
      return
    }
    if (!/^[0-9]{4,8}$/.test(cleanPin)) {
      setErr('Enter a valid 4–8 digit Manager/Admin Override PIN.')
      return
    }
    setErr('')
    onConfirm(cleanPin, cleanReason)
    setPin('')
    setReason('')
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="override-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-[1.75rem] border border-ink/15 bg-white p-6 shadow-2xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-ember">
          Manager Approval Required
        </p>
        <h3 id="override-modal-title" className="mt-1.5 font-serif text-2xl font-semibold text-ink">
          {title}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-ink/65">{description}</p>

        {!hasManagerPin && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            No Manager Override PIN is set yet. Ask an Admin to configure it on /staff.
          </p>
        )}

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="override-reason" className={labelClass}>
              Reason (Required for audit log)
            </label>
            <input
              id="override-reason"
              type="text"
              maxLength={240}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Loyal customer goodwill discount"
              className={`mt-1.5 ${inputClass}`}
            />
          </div>
          <div>
            <label htmlFor="override-pin" className={labelClass}>
              Manager / Admin Override PIN
            </label>
            <input
              id="override-pin"
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="4–8 digit PIN"
              className={`mt-1.5 font-mono tracking-[0.28em] ${inputClass}`}
            />
          </div>
          {err && <p className="text-xs font-semibold text-red-700">{err}</p>}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setErr('')
              setPin('')
              setReason('')
              onCancel()
            }}
            className={ghostButtonClass}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!hasManagerPin}
            onClick={handleSubmit}
            className={`${primaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
