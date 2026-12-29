import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How BABA KA DHABA handles demo request data, staff accounts, and restaurant records.',
}

const SECTIONS = [
  {
    title: '1. Information We Collect',
    body: 'We collect account details you create (name, email, role), restaurant POS records entered by your staff (menus, tables, orders, KOTs, GST bills, inventory), and demo inquiries submitted on /book-demo.',
  },
  {
    title: '2. How We Use Information',
    body: 'Data is used solely to run your restaurant POS operations, authenticate Admin and Cashier sessions, compute GST bills and reports, and respond to demo requests.',
  },
  {
    title: '3. Security & Access Control',
    body: 'All application tables are protected by Supabase Row Level Security (RLS) so Admins and Cashiers can only perform authorized actions. Server-only admin keys are never exposed to the browser.',
  },
  {
    title: '4. Data Sharing',
    body: 'We do not sell restaurant or customer records to third parties. External integrations (when enabled later) will only connect using credentials you explicitly configure.',
  },
  {
    title: '5. Contact',
    body: 'For privacy questions or data deletion requests, contact us via the details listed on the Contact page.',
  },
]

export default function PrivacyPage() {
  return (
    <section className="mx-auto max-w-3xl px-5 pb-16 pt-12 sm:px-8 sm:pt-16">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Legal</p>
      <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
        Privacy Policy
      </h1>
      <p className="mt-3 text-sm text-ink/55">Last updated: December 2026</p>

      <div className="mt-10 space-y-6 rounded-[2rem] border border-ink/10 bg-white p-7 shadow-[0_18px_50px_-38px_rgba(29,26,22,0.35)] sm:p-10">
        {SECTIONS.map((section) => (
          <div key={section.title}>
            <h2 className="font-serif text-xl font-semibold text-ink">{section.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/70">{section.body}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
