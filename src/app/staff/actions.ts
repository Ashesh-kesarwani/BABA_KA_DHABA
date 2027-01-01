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
  const session = await requireAdmin()

  const fullName = String(formData.get('full_name') ?? '').trim().slice(0, 80)
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const password = String(formData.get('password') ?? '')
  const rawRole = String(formData.get('role') ?? 'cashier').trim()
  const role = rawRole === 'manager' || rawRole === 'kitchen' || rawRole === 'cashier' ? rawRole : 'cashier'
  const outletIdRaw = String(formData.get('outlet_id') ?? '').trim()
  const outletId = UUID_PATTERN.test(outletIdRaw) ? outletIdRaw : null

  if (!fullName || !EMAIL_PATTERN.test(email)) redirect('/staff?error=invalid')
  if (password.length < 6) redirect('/staff?error=weak')

  const admin = createAdminClient()
  if (!admin) redirect('/staff?error=env')

  const { data: created, error } = await admin.auth.admin.createUser({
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

  const newUserId = created?.user?.id
  if (newUserId) {
    const profilePatch: Record<string, unknown> = { role, full_name: fullName }
    if (outletId) profilePatch.outlet_id = outletId
    await admin.from('profiles').update(profilePatch).eq('id', newUserId)

    let resolvedOutletId = outletId
    if (!resolvedOutletId) {
      const { data: defOutlet } = await session.supabase
        .from('outlets')
        .select('id')
        .order('created_at')
        .limit(1)
        .maybeSingle()
      resolvedOutletId = (defOutlet as { id?: string } | null)?.id ?? null
    }
    if (resolvedOutletId) {
      await admin
        .from('user_outlets')
        .upsert({ user_id: newUserId, outlet_id: resolvedOutletId }, { onConflict: 'user_id,outlet_id' })
      await admin
        .from('staff_profiles')
        .upsert(
          {
            profile_id: newUserId,
            outlet_id: resolvedOutletId,
            full_name: fullName,
            role,
            salary_type: 'monthly',
            base_salary: 0,
            is_active: true,
          },
          { onConflict: 'profile_id' },
        )
    }
  }

  revalidatePath('/staff')
  revalidatePath('/staff-ops')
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

export async function updateRbacSettings(formData: FormData) {
  const session = await requireAdmin()
  const rawPct = String(formData.get('cashier_max_discount_pct') ?? '0').trim()
  const pct = Number(rawPct)
  const pin = String(formData.get('manager_pin') ?? '').trim()

  if (!Number.isFinite(pct) || pct < 0 || pct > 100) redirect('/staff?error=threshold')
  if (pin && !/^[0-9]{4,8}$/.test(pin)) redirect('/staff?error=pin-format')

  const { error } = await session.supabase.rpc('set_rbac_settings', {
    p_cashier_max_discount_pct: Math.round(pct * 100) / 100,
    p_manager_pin: pin || null,
  })
  if (error) redirect('/staff?error=rbac-save')

  revalidatePath('/staff')
  revalidatePath('/billing')
  revalidatePath('/operations')
  revalidatePath('/audit')
  redirect('/staff?notice=rbac-updated')
}

export async function updateStaffRole(formData: FormData) {
  const session = await requireAdmin()
  const id = String(formData.get('id') ?? '').trim()
  const role = String(formData.get('role') ?? '').trim()
  if (!UUID_PATTERN.test(id) || (role !== 'manager' && role !== 'cashier' && role !== 'kitchen')) {
    redirect('/staff?error=invalid')
  }

  const { error } = await session.supabase.rpc('update_staff_role', {
    p_profile_id: id,
    p_role: role,
  })
  if (error) redirect('/staff?error=role-update')

  revalidatePath('/staff')
  revalidatePath('/audit')
  redirect('/staff?notice=role-updated')
}

export async function assignStaffOutlet(formData: FormData) {
  const session = await requireAdmin()
  const id = String(formData.get('id') ?? '').trim()
  const outletId = String(formData.get('outlet_id') ?? '').trim()
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(outletId)) {
    redirect('/staff?error=invalid')
  }

  const { error } = await session.supabase.rpc('assign_staff_outlet', {
    p_profile_id: id,
    p_outlet_id: outletId,
  })
  if (error) redirect('/staff?error=outlet-update')

  revalidatePath('/staff')
  revalidatePath('/audit')
  redirect('/staff?notice=outlet-updated')
}
