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
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Poppins:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-white font-sans text-ink antialiased">
        <ThemeProvider>
          <LanguageProvider initialLang={lang}>{children}</LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
