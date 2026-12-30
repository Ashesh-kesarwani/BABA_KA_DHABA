import { MESSAGES } from '@/lib/i18n'
import { getServerLang } from '@/lib/i18n-server'

export async function Welcome({ name, role }: { name: string; role: string }) {
  const isAdmin = role === 'admin'
  const m = MESSAGES[await getServerLang()]

  return (
    <section className="relative overflow-hidden rounded-[2rem] bg-moss px-7 py-10 text-cream shadow-[0_28px_80px_-40px_rgba(43,30,22,0.75)] sm:px-12 sm:py-14">
      <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-ember/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-cream/10 blur-3xl" />
      <div className="relative">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-cream/70">
          {m.dashEyebrow}
        </p>
        <h1 className="mt-4 max-w-2xl font-serif text-4xl font-semibold leading-tight sm:text-5xl">
          {m.dashWelcome}, {name}.
        </h1>
        <p className="mt-4 max-w-lg text-sm leading-relaxed text-cream/75">
          {m.dashRolePrefix} {isAdmin ? 'Admin' : 'Cashier'} {m.dashRoleSuffix}
        </p>
        <div className="mt-8 inline-flex items-center gap-3 rounded-full border border-cream/15 bg-cream/10 px-4 py-2 backdrop-blur-sm">
          <span className="text-xs font-medium text-cream/80">{m.dashYourRole}</span>
          <span className="rounded-full bg-ember px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-white">
            {isAdmin ? 'Admin' : 'Cashier'}
          </span>
        </div>
      </div>
    </section>
  )
}
