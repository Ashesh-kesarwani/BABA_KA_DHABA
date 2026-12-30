'use client'

import { useActionState, useState } from 'react'
import { submitDemoRequest, type DemoFormState } from '@/app/(website)/book-demo/actions'
import { SoftShake } from '@/components/ui/website-motion'
import { ArrowRightIcon, CheckIcon } from './icons'

export function DemoForm({
  defaultMessage = '',
  submitLabel = 'Request Free Demo',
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
  const [dismissedSuccess, setDismissedSuccess] = useState(false)

  const showSuccess = state.status === 'success' && !dismissedSuccess

  if (showSuccess) {
    return (
      <div
        role="status"
        className="rounded-3xl border border-moss/20 bg-moss/5 p-7 text-center sm:p-8"
      >
        <div className="animate-tick-pop mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ember text-white shadow-lg shadow-ember/25">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" className="h-6 w-6" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.2 4.2L19 7" className="animate-tick-stroke" />
          </svg>
        </div>
        <h3 className="mt-4 font-serif text-2xl font-semibold text-ink">Demo request saved</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink/70">
          {state.message}
        </p>
        <button
          type="button"
          onClick={() => {
            setName('')
            setPhone('')
            setRestaurant('')
            setMessage('')
            setDismissedSuccess(true)
          }}
          className="mt-6 inline-flex items-center justify-center rounded-full border border-ink/15 bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-ember hover:text-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/20"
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
      {state.status === 'error' && state.message && (
        <SoftShake shakeKey={errorShakeKey}>
          <div
            role="alert"
            className="rounded-2xl border border-ember/30 bg-ember/10 px-4 py-3 text-sm font-medium text-ink"
          >
            {state.message}
          </div>
        </SoftShake>
      )}

      <div>
        <label htmlFor="demo-name" className="block text-xs font-bold uppercase tracking-[0.14em] text-ink/70">
          Your Name <span className="text-ember">*</span>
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
          className="mt-1.5 w-full rounded-2xl border border-ink/15 bg-cream/40 px-4 py-3 text-sm text-ink placeholder:text-ink/35 focus:border-ember focus:bg-white focus:outline-none focus:ring-4 focus:ring-ember/15"
        />
        {state.fieldErrors.name && (
          <p id="demo-name-error" className="mt-1.5 text-xs font-medium text-ember">
            {state.fieldErrors.name}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="demo-phone" className="block text-xs font-bold uppercase tracking-[0.14em] text-ink/70">
            Phone Number <span className="text-ember">*</span>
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
            className="mt-1.5 w-full rounded-2xl border border-ink/15 bg-cream/40 px-4 py-3 text-sm text-ink placeholder:text-ink/35 focus:border-ember focus:bg-white focus:outline-none focus:ring-4 focus:ring-ember/15"
          />
          {state.fieldErrors.phone && (
            <p id="demo-phone-error" className="mt-1.5 text-xs font-medium text-ember">
              {state.fieldErrors.phone}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="demo-restaurant" className="block text-xs font-bold uppercase tracking-[0.14em] text-ink/70">
            Restaurant Name <span className="text-ember">*</span>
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
            className="mt-1.5 w-full rounded-2xl border border-ink/15 bg-cream/40 px-4 py-3 text-sm text-ink placeholder:text-ink/35 focus:border-ember focus:bg-white focus:outline-none focus:ring-4 focus:ring-ember/15"
          />
          {state.fieldErrors.restaurant && (
            <p id="demo-restaurant-error" className="mt-1.5 text-xs font-medium text-ember">
              {state.fieldErrors.restaurant}
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="demo-message" className="block text-xs font-bold uppercase tracking-[0.14em] text-ink/70">
          Message <span className="font-normal normal-case tracking-normal text-ink/45">(optional)</span>
        </label>
        <textarea
          id="demo-message"
          name="message"
          rows={4}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about your number of tables, outlets, or preferred demo time."
          aria-invalid={Boolean(state.fieldErrors.message)}
          aria-describedby={state.fieldErrors.message ? 'demo-message-error' : undefined}
          className="mt-1.5 w-full resize-y rounded-2xl border border-ink/15 bg-cream/40 px-4 py-3 text-sm text-ink placeholder:text-ink/35 focus:border-ember focus:bg-white focus:outline-none focus:ring-4 focus:ring-ember/15"
        />
        {state.fieldErrors.message && (
          <p id="demo-message-error" className="mt-1.5 text-xs font-medium text-ember">
            {state.fieldErrors.message}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ember px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-ember/25 transition hover:bg-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/30 disabled:cursor-not-allowed disabled:opacity-65"
      >
        {isPending ? 'Submitting...' : submitLabel}
        {!isPending && <ArrowRightIcon className="h-4 w-4" />}
      </button>

      <p className="text-center text-xs text-ink/50">
        Your details are stored securely and used only to schedule your demo.
      </p>
    </form>
  )
}
