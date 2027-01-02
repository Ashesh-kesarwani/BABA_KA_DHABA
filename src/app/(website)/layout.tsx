import type { ReactNode } from 'react'
import { Footer } from '@/components/website/footer'
import { Navbar } from '@/components/website/navbar'

export default function WebsiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-white text-[#212121] [overflow-x:clip]">
      <Navbar />
      <main className="relative z-20 flex-1">{children}</main>
      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  )
}
