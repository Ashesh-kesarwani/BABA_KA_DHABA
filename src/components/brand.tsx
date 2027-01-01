import Link from 'next/link'

export function Brand() {
  return (
    <Link
      href="/"
      className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25 sm:gap-2.5"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-ember font-serif text-lg font-bold text-white shadow-lg shadow-ember/20 sm:h-10 sm:w-10 sm:text-2xl">
        B
      </span>
      <span className="truncate whitespace-nowrap font-serif text-[13px] font-semibold tracking-tight sm:text-lg xl:text-xl">
        BABA KA DHABA
      </span>
    </Link>
  )
}
