import type { ReactNode } from 'react'
import { GreyShapes } from '@/components/ui/website-motion'
import { Footer } from '@/components/website/footer'
import { Navbar } from '@/components/website/navbar'

export default function WebsiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-cream text-ink [overflow-x:clip]">
      <GreyShapes className="fixed z-0 opacity-85" />
      <Navbar />
      <main className="relative z-10 flex-1">{children}</main>
      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  )
}
