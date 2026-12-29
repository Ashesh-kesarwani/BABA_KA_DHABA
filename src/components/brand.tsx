import Link from 'next/link'

export function Brand() {
  return (
    <Link
      href="/"
      className="inline-flex w-fit items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-ember font-serif text-2xl font-bold text-white shadow-lg shadow-ember/20">
        B
      </span>
      <span className="whitespace-nowrap font-serif text-lg font-semibold tracking-tight sm:text-xl">
        BABA KA DHABA
      </span>
    </Link>
  )
}
