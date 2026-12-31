import { createClient } from '@/lib/supabase/server'

export type UserRole = 'admin' | 'manager' | 'cashier'

export type Profile = {
  id: string
  full_name: string | null
  role: string
}

export function isAdminRole(role?: string | null) {
  return role === 'admin'
}

export function isAdminOrManagerRole(role?: string | null) {
  return role === 'admin' || role === 'manager'
}

export async function getSessionProfile() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, role')
    .eq('id', userId)
    .single()
  if (!profile) return null

  return { supabase, profile: profile as Profile }
}
