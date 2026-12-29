import Link from 'next/link'

export function Brand() {
  return (
    <Link href="/" className="inline-flex w-fit items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-ember font-serif text-2xl font-bold text-white shadow-lg shadow-ember/20">
        D
      </span>
      <span className="font-serif text-2xl font-semibold tracking-tight">DineDesk</span>
    </Link>
  )
}
