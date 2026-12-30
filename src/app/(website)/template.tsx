import type { ReactNode } from 'react'

// Automatically applies #9 Page slide + #10 Curtain entrance on every website route
export default function WebsiteTemplate({ children }: { children: ReactNode }) {
  return (
    <>
      <div
        aria-hidden="true"
        className="animate-curtain-lift pointer-events-none fixed inset-0 z-50 flex items-end justify-center bg-moss pb-12 text-cream"
      >
        <span className="font-serif text-lg tracking-[0.22em] text-cream/85 uppercase">
          BABA KA DHABA
        </span>
      </div>
      <div className="animate-page-slide">{children}</div>
    </>
  )
}
