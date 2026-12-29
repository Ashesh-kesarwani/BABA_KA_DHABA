import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms governing use of the BABA KA DHABA restaurant POS web application and public site.',
}

const SECTIONS = [
  {
    title: '1. Account Responsibility',
    body: 'Admins are responsible for managing staff accounts created through /staff and keeping login credentials confidential.',
  },
  {
    title: '2. Tax & GST Accuracy',
    body: 'BABA KA DHABA calculates CGST and SGST from the GST rate configured by your Admin. Restaurants remain responsible for verifying tax rates and filing returns in line with local regulations.',
  },
  {
    title: '3. Service Availability',
    body: 'BABA KA DHABA is a cloud-based web application requiring an active internet connection. Offline billing mode and native mobile apps are not included in the current release.',
  },
  {
    title: '4. Third-Party Services',
    body: 'Integrations such as delivery aggregators, payment gateways, and messaging providers are subject to each provider’s approval, terms, and separate API fees.',
  },
  {
    title: '5. Updates',
    body: 'Features and pricing shown on the public website may evolve as new POS modules roll out. Final quotes are confirmed prior to paid onboarding.',
  },
]

export default function TermsPage() {
  return (
    <section className="mx-auto max-w-3xl px-5 pb-16 pt-12 sm:px-8 sm:pt-16">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Legal</p>
      <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
        Terms of Service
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
