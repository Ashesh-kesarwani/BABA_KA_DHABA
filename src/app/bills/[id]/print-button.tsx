'use client'

import { useEffect, useState } from 'react'

type PrintFormat = 'a4' | '80mm' | '58mm'

const STORAGE_KEY = 'bkd_print_format'

const FORMATS: { id: PrintFormat; label: string }[] = [
  { id: 'a4', label: 'A4' },
  { id: '80mm', label: '80mm' },
  { id: '58mm', label: '58mm' },
]

export function PrintButton() {
  const [format, setFormat] = useState<PrintFormat>('a4')
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved === 'a4' || saved === '80mm' || saved === '58mm') {
        setFormat(saved)
      }
    } catch {
      // Ignore storage failures
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    const root = document.documentElement
    root.dataset.printFormat = format
    try {
      window.localStorage.setItem(STORAGE_KEY, format)
    } catch {
      // Ignore storage failures
    }
    return () => {
      delete root.dataset.printFormat
    }
  }, [format, hydrated])

  const pageRule =
    format === '58mm'
      ? '@page { size: 58mm auto; margin: 2mm; }'
      : format === '80mm'
        ? '@page { size: 80mm auto; margin: 3mm; }'
        : '@page { margin: 12mm; }'

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <style>{`@media print { ${pageRule} }`}</style>
      <div
        role="group"
        aria-label="Receipt paper size"
        className="inline-flex rounded-lg border border-[#e5e7eb] bg-white p-0.5 shadow-sm"
      >
        {FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFormat(f.id)}
            aria-pressed={format === f.id}
            className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
              format === f.id
                ? 'bg-[#c52031] text-white'
                : 'text-[#4b5964] hover:text-[#09151f]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center justify-center rounded-xl bg-ink px-4 py-2 text-sm font-bold text-cream transition hover:bg-ember focus:outline-none focus-visible:ring-4 focus-visible:ring-ember/25"
      >
        Print {format === 'a4' ? '' : `(${format})`}
      </button>
    </div>
  )
}
