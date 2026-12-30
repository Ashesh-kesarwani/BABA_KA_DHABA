import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { LanguageProvider } from '@/components/lang-provider'
import { ThemeProvider } from '@/components/theme-provider'
import { getServerLang } from '@/lib/i18n-server'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'BABA KA DHABA POS', template: '%s · BABA KA DHABA' },
  description: 'Restaurant POS, GST billing, inventory, and staff management.',
}

const THEME_INIT_SCRIPT = `(function(){try{if(localStorage.getItem('babakadhaba_theme')==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const lang = await getServerLang()

  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-cream font-sans text-ink antialiased">
        <ThemeProvider>
          <LanguageProvider initialLang={lang}>{children}</LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
