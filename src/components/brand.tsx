import Link from 'next/link'

export function Brand({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const isDarkSurface = tone === 'dark'

  return (
    <Link
      href="/"
      className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#c52031]/30 sm:gap-2.5"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#c52031] font-serif text-lg font-bold text-white shadow-sm sm:h-9 sm:w-9 sm:text-xl">
        B
      </span>
      <span
        className={`truncate whitespace-nowrap font-serif text-[13px] font-semibold tracking-tight sm:text-[17px] ${
          isDarkSurface ? 'text-white' : 'text-ink'
        }`}
      >
        BABA KA DHABA
      </span>
    </Link>
  )
}
