'use client'

import { useState } from 'react'
import { useFormStatus } from 'react-dom'
import { dangerButtonClass, ghostButtonClass, inputClass, labelClass } from '@/app/menu/styles'

type VoidControlsProps = {
  entityType: 'bill' | 'order' | 'kot'
  entityId: string
  status: string
  isPriv: boolean
  returnTo: string
  voidAction: (formData: FormData) => Promise<void>
  rejectAction?: (formData: FormData) => Promise<void>
  compact?: boolean
}

function VoidSubmitBtn({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={`${dangerButtonClass} disabled:opacity-50`}>
      {pending ? 'Submitting...' : label}
    </button>
  )
}

export function VoidControls({
  entityType,
  entityId,
  status,
  isPriv,
  returnTo,
  voidAction,
  rejectAction,
  compact = false,
}: VoidControlsProps) {
  const [open, setOpen] = useState(false)
  const labelNoun = entityType === 'bill' ? 'Bill' : entityType === 'kot' ? 'KOT' : 'Order'

  if (status === 'voided') return null

  return (
    <div className={compact ? 'inline-flex flex-col items-end gap-2' : 'space-y-3'}>
      {status === 'void_requested' && isPriv && rejectAction && (
        <div className="flex flex-wrap items-center gap-2">
          <form action={voidAction} className="inline-flex flex-wrap items-center gap-2">
            <input type="hidden" name="entity_id" value={entityId} />
            <input type="hidden" name="return_to" value={returnTo} />
            <input type="hidden" name="reason" value="Approved void request" />
            <VoidSubmitBtn label={`Approve Void ${labelNoun}`} />
          </form>
          <form action={rejectAction} className="inline-flex">
            <input type="hidden" name="entity_type" value={entityType} />
            <input type="hidden" name="entity_id" value={entityId} />
            <input type="hidden" name="return_to" value={returnTo} />
            <button type="submit" className={ghostButtonClass}>
              Reject
            </button>
          </form>
        </div>
      )}

      {!open ? (
        status === 'void_requested' && !isPriv ? (
          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800">
            Void Pending Approval
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-100"
          >
            {isPriv ? `Void ${labelNoun}` : `Request Void ${labelNoun}`}
          </button>
        )
      ) : (
        <form
          action={voidAction}
          className="w-full max-w-sm space-y-2.5 rounded-2xl border border-red-200 bg-red-50/70 p-3.5 text-left"
        >
          <input type="hidden" name="entity_id" value={entityId} />
          <input type="hidden" name="return_to" value={returnTo} />
          <p className="text-xs font-bold text-red-800">
            {isPriv ? `Soft-void ${labelNoun}` : `Request ${labelNoun} Void / Cancellation`}
          </p>
          <div>
            <label className={labelClass}>Reason (Required)</label>
            <input
              name="reason"
              type="text"
              required
              maxLength={240}
              placeholder="e.g. Wrong dish punched / guest cancelled"
              className={`mt-1 ${inputClass}`}
            />
          </div>
          {!isPriv && (
            <div>
              <label className={labelClass}>
                Manager PIN {entityType === 'kot' ? '(Required)' : '(Optional for instant void)'}
              </label>
              <input
                name="override_pin"
                type="password"
                inputMode="numeric"
                maxLength={8}
                required={entityType === 'kot'}
                placeholder="4–8 digit PIN"
                className={`mt-1 font-mono tracking-[0.2em] ${inputClass}`}
              />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <VoidSubmitBtn label={isPriv ? `Confirm Void` : entityType === 'kot' ? 'Void with PIN' : 'Submit'} />
            <button type="button" onClick={() => setOpen(false)} className={ghostButtonClass}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
