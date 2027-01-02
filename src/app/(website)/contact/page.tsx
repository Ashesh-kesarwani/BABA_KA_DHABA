import type { Metadata } from 'next'
import Link from 'next/link'
import { DemoForm } from '@/components/website/demo-form'
import { CurtainReveal } from '@/components/ui/website-motion'
import { ClockIcon, LoginIcon, MailIcon, PhoneIcon } from '@/components/website/icons'

export const metadata: Metadata = {
  title: 'Contact',
  description:
    'Contact BABA KA DHABA for pricing questions, onboarding help, or to book a live restaurant POS demo.',
}

export default function ContactPage() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-ember/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-moss/15 blur-3xl" />

      <div className="relative mx-auto max-w-6xl px-5 pb-8 pt-12 sm:px-8 sm:pt-16">
        <CurtainReveal>
        <div className="grid overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-lg lg:grid-cols-[0.95fr_1.05fr]">
          <div className="pp-hero-gradient relative flex flex-col justify-between p-7 text-white sm:p-10 lg:p-12">
            <div className="pointer-events-none absolute -right-20 top-10 h-64 w-64 rounded-full bg-ember/25 blur-3xl" />
            <div className="relative">
              <span className="pp-dark-badge inline-block rounded-full px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]">
                Contact
              </span>
              <h1 className="mt-4 font-serif text-3xl font-medium leading-[1.2] sm:text-4xl">
                Let&apos;s talk about your restaurant.
              </h1>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#9eaab4]">
                Have a question about GST billing, hardware, onboarding, or setting up your menu?
                Send us a message and we will get back to you promptly.
              </p>

              <ul className="mt-9 space-y-5 text-sm">
                <li className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cream/10 text-ember">
                    <MailIcon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-cream/55">
                      Email
                    </p>
                    <p className="mt-0.5 font-medium text-cream">hello@babakadhaba.in</p>
                  </div>
                </li>
                <li className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cream/10 text-ember">
                    <PhoneIcon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-cream/55">
                      Phone
                    </p>
                    <p className="mt-0.5 font-medium text-cream">+91 98000 00000</p>
                  </div>
                </li>
                <li className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cream/10 text-ember">
                    <ClockIcon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-cream/55">
                      Support Hours
                    </p>
                    <p className="mt-0.5 font-medium text-cream">Mon–Sat · 9 AM – 8 PM IST</p>
                  </div>
                </li>
              </ul>
            </div>

            <div className="relative mt-10 rounded-2xl border border-cream/15 bg-cream/8 p-5">
              <p className="text-xs font-semibold text-cream/85">Already using BABA KA DHABA?</p>
              <Link
                href="/login"
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-cream px-4 py-2 text-xs font-bold text-moss transition hover:bg-ember hover:text-white"
              >
                <LoginIcon className="h-4 w-4" />
                Go to Staff Login
              </Link>
            </div>
          </div>

          <div className="p-7 sm:p-10 lg:p-12">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
              Book Demo / Enquiry
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl">
              Send us a message
            </h2>
            <p className="mt-2 text-sm text-ink/65">
              Share your restaurant details and our team will reach out to schedule a walkthrough.
            </p>
            <div className="mt-7">
              <DemoForm submitLabel="Send Message & Request Demo" />
            </div>
          </div>
        </div>
        </CurtainReveal>
      </div>
    </section>
  )
}
