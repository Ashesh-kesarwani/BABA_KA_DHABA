import Link from 'next/link'

export function Brand() {
  return (
    <Link
      href="/"
      className="inline-flex w-fit items-center gap-2 rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25 sm:gap-2.5"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-ember font-serif text-xl font-bold text-white shadow-lg shadow-ember/20 sm:h-10 sm:w-10 sm:text-2xl">
        B
      </span>
      <span className="whitespace-nowrap font-serif text-[15px] font-semibold tracking-tight sm:text-xl">
        BABA KA DHABA
      </span>
    </Link>
  )
}
