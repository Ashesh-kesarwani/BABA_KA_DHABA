'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { OUTLET_COOKIE } from '@/lib/i18n'
import { resolveActiveOutlet } from '@/lib/outlet'

function safeReturnPath(raw: string, fallback: string) {
  return raw.startsWith('/') && !raw.startsWith('//') ? raw : fallback
}

export async function switchOutlet(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const outletId = String(formData.get('outlet_id') ?? '').trim()
  const returnTo = safeReturnPath(String(formData.get('return_to') ?? ''), '/hub')

  const ctx = await resolveActiveOutlet(session)
  // Ignore switch attempts from locked roles or for outlets the user cannot access
  if (ctx.canSwitch && ctx.outlets.some((o) => o.id === outletId)) {
    const cookieStore = await cookies()
    cookieStore.set(OUTLET_COOKIE, outletId, {
      path: '/',
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    })
  }

  revalidatePath('/', 'layout')
  for (const path of [
    '/dashboard',
    '/menu',
    '/tables',
    '/kitchen',
    '/billing',
    '/operations',
    '/inventory',
    '/reports',
    '/reports/advanced',
    '/audit',
    '/hub',
  ]) {
    revalidatePath(path)
  }

  redirect(returnTo)
}
