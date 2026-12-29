'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { OUTLET_COOKIE } from '@/lib/i18n'

export async function switchOutlet(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const outletId = String(formData.get('outlet_id') ?? '').trim()
  const cookieStore = await cookies()
  if (!outletId) {
    cookieStore.delete(OUTLET_COOKIE)
  } else {
    cookieStore.set(OUTLET_COOKIE, outletId, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    })
  }
  revalidatePath('/hub')
  redirect('/hub')
}
