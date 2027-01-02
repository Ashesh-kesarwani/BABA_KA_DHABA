'use client'

import { useActionState, useState } from 'react'
import { submitDemoRequest, type DemoFormState } from '@/app/(website)/book-demo/actions'
import { SoftShake } from '@/components/ui/website-motion'
import { ArrowRightIcon, CheckIcon } from './icons'

const INTEREST_CHIPS = [
  'Billing POS',
  'Kitchen KOT',
  'Inventory & Recipes',
  'Accounting & GST',
  'Multi-Outlet',
]

const ppInputClass =
  'mt-1.5 h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-[#f1f5f9] px-3.5 text-sm text-[#1e293b] outline-none transition duration-150 placeholder:text-[#7a8590] focus:border-[#c52031] focus:bg-white focus:ring-[3px] focus:ring-[#c52031]/15'

export function DemoForm({
  defaultMessage = '',
  submitLabel = 'Submit',
}: {
  defaultMessage?: string
  submitLabel?: string
}) {
  const initialState: DemoFormState = {
    status: 'idle',
    message: '',
    fieldErrors: {},
    values: { name: '', phone: '', restaurant: '', message: defaultMessage },
  }

  const [state, formAction, isPending] = useActionState(submitDemoRequest, initialState)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [restaurant, setRestaurant] = useState('')
  const [message, setMessage] = useState(defaultMessage)
  const [selectedInterests, setSelectedInterests] = useState<string[]>(['Billing POS'])
  const [dismissedSuccess, setDismissedSuccess] = useState(false)

  function toggleInterest(label: string) {
    setSelectedInterests((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label],
    )
  }

  const combinedMessage =
    selectedInterests.length > 0
      ? `Interests: ${selectedInterests.join(', ')}${message.trim() ? `\n${message.trim()}` : ''}`
      : message

  const showSuccess = state.status === 'success' && !dismissedSuccess

  if (showSuccess) {
    return (
      <div
        role="status"
        className="rounded-xl border border-[#f8c6cd] bg-[#fdf5f6] p-7 text-center sm:p-8"
      >
        <div className="animate-tick-pop mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#c52031] text-white shadow-md">
          <CheckIcon className="h-6 w-6" />
        </div>
        <h3 className="mt-4 font-serif text-2xl font-medium text-[#09151f]">Demo request saved</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#4b5964]">
          {state.message}
        </p>
        <button
          type="button"
          onClick={() => {
            setName('')
            setPhone('')
            setRestaurant('')
            setMessage('')
            setSelectedInterests(['Billing POS'])
            setDismissedSuccess(true)
          }}
          className="mt-6 inline-flex items-center justify-center rounded-lg border border-[#d3dce6] bg-white px-5 py-2.5 text-sm font-semibold text-[#09151f] transition hover:border-[#c52031] hover:text-[#c52031]"
        >
          Send another request
        </button>
      </div>
    )
  }

  const hasError = state.status === 'error'
  const errorShakeKey = hasError ? Object.keys(state.fieldErrors).length * 10 + state.message.length : 0

  return (
    <form
      action={formAction}
      onSubmit={() => setDismissedSuccess(false)}
      noValidate
      className="space-y-4"
    >
      <input type="hidden" name="message" value={combinedMessage} />

      {state.status === 'error' && state.message && (
        <SoftShake shakeKey={errorShakeKey}>
          <div
            role="alert"
            className="rounded-[10px] border border-[#dc2626] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-[#dc2626]"
          >
            {state.message}
          </div>
        </SoftShake>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="demo-name" className="block text-xs font-semibold text-[#1e293b]">
            Your Name <span className="text-[#c52031]">*</span>
          </label>
          <input
            id="demo-name"
            name="name"
            type="text"
            required
            maxLength={120}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rajesh Sharma"
            aria-invalid={Boolean(state.fieldErrors.name)}
            aria-describedby={state.fieldErrors.name ? 'demo-name-error' : undefined}
            className={ppInputClass}
          />
          {state.fieldErrors.name && (
            <p id="demo-name-error" className="mt-1 text-xs font-medium text-[#dc2626]">
              {state.fieldErrors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="demo-phone" className="block text-xs font-semibold text-[#1e293b]">
            Phone Number <span className="text-[#c52031]">*</span>
          </label>
          <input
            id="demo-phone"
            name="phone"
            type="tel"
            required
            maxLength={30}
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            aria-invalid={Boolean(state.fieldErrors.phone)}
            aria-describedby={state.fieldErrors.phone ? 'demo-phone-error' : undefined}
            className={ppInputClass}
          />
          {state.fieldErrors.phone && (
            <p id="demo-phone-error" className="mt-1 text-xs font-medium text-[#dc2626]">
              {state.fieldErrors.phone}
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="demo-restaurant" className="block text-xs font-semibold text-[#1e293b]">
          Restaurant Name <span className="text-[#c52031]">*</span>
        </label>
        <input
          id="demo-restaurant"
          name="restaurant"
          type="text"
          required
          maxLength={160}
          autoComplete="organization"
          value={restaurant}
          onChange={(e) => setRestaurant(e.target.value)}
          placeholder="e.g. Spice Courtyard"
          aria-invalid={Boolean(state.fieldErrors.restaurant)}
          aria-describedby={state.fieldErrors.restaurant ? 'demo-restaurant-error' : undefined}
          className={ppInputClass}
        />
        {state.fieldErrors.restaurant && (
          <p id="demo-restaurant-error" className="mt-1 text-xs font-medium text-[#dc2626]">
            {state.fieldErrors.restaurant}
          </p>
        )}
      </div>

      <div>
        <span className="block text-xs font-semibold text-[#1e293b]">
          What are you looking for?
        </span>
        <div className="mt-2 flex flex-wrap gap-2">
          {INTEREST_CHIPS.map((chip) => {
            const active = selectedInterests.includes(chip)
            return (
              <button
                key={chip}
                type="button"
                onClick={() => toggleInterest(chip)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3 py-1.5 text-xs font-semibold transition duration-150 active:scale-[0.96] ${
                  active
                    ? 'border-[#c52031] bg-[#c52031] text-white shadow-[0_3px_10px_rgba(197,32,49,0.28)]'
                    : 'border-[#d3dce6] bg-[#f8fafc] text-[#334155] hover:border-[#c52031]'
                }`}
              >
                {active && <CheckIcon className="h-3 w-3" />}
                <span>{chip}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label htmlFor="demo-message-input" className="block text-xs font-semibold text-[#1e293b]">
          Notes <span className="font-normal text-[#64748b]">(optional)</span>
        </label>
        <textarea
          id="demo-message-input"
          rows={3}
          maxLength={1600}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tables count, outlets, or preferred demo time."
          className="mt-1.5 w-full resize-y rounded-[10px] border border-[#cbd5e1] bg-[#f1f5f9] px-3.5 py-2.5 text-sm text-[#1e293b] outline-none transition duration-150 placeholder:text-[#7a8590] focus:border-[#c52031] focus:bg-white focus:ring-[3px] focus:ring-[#c52031]/15"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#c52031] px-6 py-3 text-base font-semibold text-white shadow-sm transition duration-150 hover:bg-[#a51b29] active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#c52031]/30 disabled:cursor-not-allowed disabled:opacity-65"
      >
        {isPending ? 'Submitting...' : submitLabel}
        {!isPending && <ArrowRightIcon className="h-4 w-4" />}
      </button>

      <p className="text-center text-xs text-[#64748b]">
        Your details are stored securely and used only to schedule your demo.
      </p>
    </form>
  )
}
