import type { Metadata } from 'next'
import { CtaBand } from '@/components/website/cta-band'
import { CheckIcon } from '@/components/website/icons'

export const metadata: Metadata = {
  title: 'POS Hardware Compatibility',
  description:
    'Check which thermal printers, tablets, billing laptops, cash drawers, and QR displays work smoothly with BABA KA DHABA.',
}

const DEVICES = [
  {
    name: 'Billing Computer / Laptop',
    status: 'Compatible',
    description: 'Any Windows, macOS, Linux laptop or desktop with Chrome, Edge, or Safari.',
    points: ['No desktop install required', 'Works across multiple browser tabs', 'Fast keyboard shortcuts'],
  },
  {
    name: 'Thermal Receipt & KOT Printers',
    status: 'Browser Print',
    description: 'Standard 58mm and 80mm thermal printers connected via USB, LAN, or Wi-Fi.',
    points: ['Clean print layouts at /bills/[id] & /kots/[id]', 'Price-free KOT tickets for kitchen', 'One-click browser print dialog'],
  },
  {
    name: 'Kitchen Display Tablets (KDS)',
    status: 'Compatible',
    description: 'Mount any Android tablet, iPad, or spare monitor at the kitchen pass.',
    points: ['Open /kitchen in full-screen browser', 'Realtime ticket sync without refresh', 'Large readable order cards'],
  },
  {
    name: 'QR Table Tent Cards',
    status: 'Ready',
    description: 'Print QR codes pointing to /order/[tableId] and /feedback for every table.',
    points: ['Zero app download needed for guests', 'Veg/Non-Veg menu tags supported', 'Sends orders to /operations queue'],
  },
  {
    name: 'Cash Drawers & Barcode Scanners',
    status: 'Standard Support',
    description: 'RJ11 printer-driven cash drawers and USB HID scanners work with standard OS drivers.',
    points: ['Plug-and-play USB scanner input', 'Triggered via thermal printer driver', 'Ideal for bakery & QSR counters'],
  },
  {
    name: 'Biometric Payroll & Waiter Bells',
    status: 'External Hardware',
    description: 'Dedicated attendance machines and wireless calling bells require third-party hardware integration.',
    points: ['Not bundled in current software release', 'Available via partner integrations later', 'Software shift checklists ready today'],
  },
]

export default function HardwarePage() {
  return (
    <>
      <section className="pp-hero-gradient mb-10 rounded-b-[24px] px-5 pb-14 pt-12 text-center text-white sm:px-8 sm:pt-16">
        <div className="mx-auto max-w-3xl">
          <span className="pp-dark-badge inline-block rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
            Hardware
          </span>
          <h1 className="mt-4 font-serif text-[32px] font-medium leading-[1.15] tracking-tight sm:text-5xl">
            Runs on the devices you already own.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#9eaab4] sm:text-lg">
            BABA KA DHABA is browser-based — start on your existing laptop, tablet, and thermal printer
            without buying locked-in proprietary terminals.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-8 sm:px-8">
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {DEVICES.map((device) => (
            <article
              key={device.name}
              className="flex flex-col rounded-xl border border-[#e5e7eb] bg-white p-6 shadow-sm"
            >
              <span className="w-fit rounded-full bg-moss/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-moss">
                {device.status}
              </span>
              <h2 className="mt-3 font-serif text-2xl font-semibold text-ink">{device.name}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{device.description}</p>
              <ul className="mt-4 space-y-2 text-xs text-ink/75">
                {device.points.map((p) => (
                  <li key={p} className="flex items-center gap-2">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-cream text-ember">
                      <CheckIcon className="h-3 w-3" />
                    </span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <CtaBand />
    </>
  )
}
