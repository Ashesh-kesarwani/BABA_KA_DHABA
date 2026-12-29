'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function requireAdmin() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (session.profile.role !== 'admin') redirect('/dashboard')
  return session
}

export async function createCashier(formData: FormData) {
  await requireAdmin()

  const fullName = String(formData.get('full_name') ?? '').trim().slice(0, 80)
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const password = String(formData.get('password') ?? '')

  if (!fullName || !EMAIL_PATTERN.test(email)) redirect('/staff?error=invalid')
  if (password.length < 6) redirect('/staff?error=weak')

  const admin = createAdminClient()
  if (!admin) redirect('/staff?error=env')

  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  })

  if (error) {
    if (
      error.code === 'email_exists' ||
      error.code === 'user_already_exists' ||
      /already/i.test(error.message)
    ) {
      redirect('/staff?error=exists')
    }
    if (/password|weak/i.test(error.message)) {
      redirect('/staff?error=weak')
    }
    redirect('/staff?error=create')
  }

  revalidatePath('/staff')
  redirect('/staff?notice=created')
}

export async function deleteCashier(formData: FormData) {
  const session = await requireAdmin()

  const id = String(formData.get('id') ?? '').trim()
  if (!UUID_PATTERN.test(id)) redirect('/staff?error=invalid')
  if (id === session.profile.id) redirect('/staff?error=self')

  const { data: target } = await session.supabase
    .from('profiles')
    .select('role')
    .eq('id', id)
    .single()

  if (!target || target.role !== 'cashier') redirect('/staff?error=role')

  const admin = createAdminClient()
  if (!admin) redirect('/staff?error=env')

  const { error } = await admin.auth.admin.deleteUser(id)
  if (error) redirect('/staff?error=has-records')

  revalidatePath('/staff')
  redirect('/staff?notice=deleted')
}
