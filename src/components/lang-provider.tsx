'use client'

import { useRouter } from 'next/navigation'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { LANG_COOKIE, MESSAGES, type Lang, type MessageKey } from '@/lib/i18n'

type LangContextValue = {
  lang: Lang
  setLang: (next: Lang) => void
  t: (key: MessageKey) => string
}

const LangContext = createContext<LangContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => MESSAGES.en[key],
})

export function LanguageProvider({
  initialLang = 'en',
  children,
}: {
  initialLang?: Lang
  children: ReactNode
}) {
  const router = useRouter()
  const [lang, setLangState] = useState<Lang>(initialLang)

  function setLang(next: Lang) {
    setLangState(next)
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
    document.documentElement.lang = next
    router.refresh()
  }

  function t(key: MessageKey) {
    return MESSAGES[lang][key]
  }

  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>
}

export function useLang() {
  return useContext(LangContext)
}
