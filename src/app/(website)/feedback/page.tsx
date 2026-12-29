import type { Metadata } from 'next'
import { submitFeedback } from './actions'

export const metadata: Metadata = {
  title: 'Guest Feedback',
  description: 'Share your dining experience with us.',
}

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-ink/15 bg-cream/40 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-ink/40 focus:border-ember focus:bg-white focus:ring-4 focus:ring-ember/10'

export default async function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>
}) {
  const query = await searchParams
  const sent = query.sent === '1'
  const error =
    query.error === 'rating'
      ? 'Please select a rating between 1 and 5.'
      : query.error === 'save'
        ? 'Could not save feedback right now. Please try again.'
        : null

  return (
    <section className="mx-auto max-w-xl px-5 pb-16 pt-12 sm:px-8 sm:pt-16">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Guest Feedback</p>
      <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-ink">
        How was your meal today?
      </h1>
      <p className="mt-2 text-sm text-ink/65">
        Takes 15 seconds — your rating goes straight to the restaurant manager.
      </p>

      <div className="mt-8 rounded-[2rem] border border-ink/10 bg-white p-6 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.4)] sm:p-8">
        {sent ? (
          <div className="rounded-2xl border border-moss/25 bg-moss/10 p-5 text-center text-moss">
            <p className="font-serif text-2xl font-semibold">Thank you!</p>
            <p className="mt-1 text-sm">Aapka feedback receive ho gaya hai.</p>
          </div>
        ) : (
          <form action={submitFeedback} className="space-y-4">
            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            )}
            <div>
              <label htmlFor="rating" className="text-xs font-bold uppercase tracking-[0.12em] text-ink/60">
                Rating (1–5)
              </label>
              <select id="rating" name="rating" defaultValue="5" className={fieldClass}>
                <option value="5">5 — Excellent ★★★★★</option>
                <option value="4">4 — Good ★★★★☆</option>
                <option value="3">3 — Okay ★★★☆☆</option>
                <option value="2">2 — Needs work ★★☆☆☆</option>
                <option value="1">1 — Poor ★☆☆☆☆</option>
              </select>
            </div>
            <div>
              <label htmlFor="customer_name" className="text-xs font-bold uppercase tracking-[0.12em] text-ink/60">
                Name (optional)
              </label>
              <input id="customer_name" name="customer_name" placeholder="Your name" className={fieldClass} />
            </div>
            <div>
              <label htmlFor="phone" className="text-xs font-bold uppercase tracking-[0.12em] text-ink/60">
                Phone (optional)
              </label>
              <input id="phone" name="phone" placeholder="9876543210" className={fieldClass} />
            </div>
            <div>
              <label htmlFor="comment" className="text-xs font-bold uppercase tracking-[0.12em] text-ink/60">
                Comments (optional)
              </label>
              <textarea
                id="comment"
                name="comment"
                rows={4}
                placeholder="Tell us what you loved or what we can improve..."
                className={fieldClass}
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-ink px-5 py-3.5 text-sm font-bold text-cream transition hover:bg-ember"
            >
              Submit Feedback
            </button>
          </form>
        )}
      </div>
    </section>
  )
}
