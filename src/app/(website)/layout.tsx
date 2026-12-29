import type { ReactNode } from 'react'
import { Footer } from '@/components/website/footer'
import { Navbar } from '@/components/website/navbar'

export default function WebsiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  )
}
