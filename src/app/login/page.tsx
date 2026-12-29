import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Brand } from '@/components/brand'
import { createClient } from '@/lib/supabase/server'
import { BrandPanel } from './brand-panel'
import { LoginForm } from './login-form'

export const metadata: Metadata = { title: 'Login' }

const messages: Record<string, string> = {
  missing: 'Email aur password dono bharein.',
  invalid: 'Email ya password galat hai.',
  confirm: 'Pehle apna email verify karein.',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (data?.claims) redirect('/dashboard')

  const message = error ? messages[error] ?? 'Login nahi ho paya. Dobara try karein.' : null

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-cream px-4 py-8 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-ember/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-moss/20 blur-3xl" />
      <section className="relative grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-ink/10 bg-white shadow-[0_28px_80px_-36px_rgba(29,26,22,0.45)] lg:grid-cols-[1.05fr_0.95fr]">
        <BrandPanel />
        <div className="flex flex-col justify-center p-7 sm:p-10 lg:p-12">
          <div className="mb-10 lg:hidden">
            <Brand />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Staff login</p>
          <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
            Wapas swagat hai.
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink/65">
            Apne DineDesk account se login karein.
          </p>
          <div className="mt-8">
            <LoginForm message={message} />
          </div>
          <p className="mt-8 text-center text-xs text-ink/65">
            Naya account? Apne restaurant Admin se sampark karein.
          </p>
        </div>
      </section>
    </main>
  )
}
