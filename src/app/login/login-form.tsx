import { login } from './actions'

const inputClass =
  'mt-2 w-full rounded-xl border border-ink/15 bg-cream/40 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-ink/35 focus:border-ember focus:bg-white focus:ring-4 focus:ring-ember/10'

export function LoginForm({ message }: { message: string | null }) {
  return (
    <form action={login} className="space-y-5">
      {message && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {message}
        </p>
      )}
      <div>
        <label htmlFor="email" className="text-sm font-semibold">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="aap@restaurant.com"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-semibold">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="Apna password"
          className={inputClass}
        />
      </div>
      <button
        type="submit"
        className="group flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3.5 text-sm font-bold text-cream shadow-lg shadow-ink/15 transition hover:bg-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25"
      >
        Login karein
        <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
      </button>
    </form>
  )
}
