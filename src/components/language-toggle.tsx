'use client'

import { useLang } from './lang-provider'

export function LanguageToggle() {
  const { lang, setLang } = useLang()

  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex items-center rounded-full border border-ink/15 bg-white/85 p-0.5 text-[11px] font-bold"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={
          lang === 'en'
            ? 'rounded-full bg-ink px-2.5 py-1 text-cream transition'
            : 'rounded-full px-2.5 py-1 text-ink/65 transition hover:text-ink'
        }
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('hi')}
        aria-pressed={lang === 'hi'}
        className={
          lang === 'hi'
            ? 'rounded-full bg-ink px-2.5 py-1 text-cream transition'
            : 'rounded-full px-2.5 py-1 text-ink/65 transition hover:text-ink'
        }
      >
        हिंदी
      </button>
    </div>
  )
}
