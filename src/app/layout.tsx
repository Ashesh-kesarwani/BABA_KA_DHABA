import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'DineDesk POS', template: '%s · DineDesk' },
  description: 'Restaurant POS aur staff login.',
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en-IN">
      <body className="min-h-screen bg-cream font-sans text-ink antialiased">{children}</body>
    </html>
  )
}
