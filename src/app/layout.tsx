import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { LanguageProvider } from '@/components/lang-provider'
import { getServerLang } from '@/lib/i18n-server'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'DineDesk POS', template: '%s · DineDesk' },
  description: 'Restaurant POS, GST billing, inventory, and staff management.',
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const lang = await getServerLang()

  return (
    <html lang={lang}>
      <body className="min-h-screen bg-cream font-sans text-ink antialiased">
        <LanguageProvider initialLang={lang}>{children}</LanguageProvider>
      </body>
    </html>
  )
}
