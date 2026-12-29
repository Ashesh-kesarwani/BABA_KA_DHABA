'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'

const KITCHEN_PATH = '/kitchen'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function markKotReady(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const kotId = String(formData.get('kot_id') ?? '').trim()
  if (!UUID_RE.test(kotId)) redirect(`${KITCHEN_PATH}?error=kot_missing`)

  const { error } = await session.supabase.rpc('mark_kot_ready', {
    p_kot_id: kotId,
  })

  if (error) {
    const message = error.message ?? ''
    if (error.code === 'P0002' || message.includes('kot_not_found')) {
      redirect(`${KITCHEN_PATH}?error=kot_missing`)
    }
    if (error.code === '42501' || message.includes('login_required')) {
      redirect(`${KITCHEN_PATH}?error=forbidden`)
    }
    redirect(`${KITCHEN_PATH}?error=failed`)
  }

  revalidatePath(KITCHEN_PATH)
  redirect(`${KITCHEN_PATH}?notice=ready`)
}
