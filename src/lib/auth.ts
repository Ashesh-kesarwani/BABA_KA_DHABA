import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'

export type UserRole = 'admin' | 'manager' | 'cashier' | 'kitchen'

export type Profile = {
  id: string
  full_name: string | null
  role: string
  outlet_id: string | null
}

export function isAdminRole(role?: string | null) {
  return role === 'admin'
}

export function isAdminOrManagerRole(role?: string | null) {
  return role === 'admin' || role === 'manager'
}

export function isKitchenRole(role?: string | null) {
  return role === 'kitchen'
}

export const getSessionProfile = cache(async () => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return null

  let { data: profile, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, outlet_id')
    .eq('id', userId)
    .single()

  if (error?.code === '42703') {
    const fallback = await supabase
      .from('profiles')
      .select('id, full_name, role')
      .eq('id', userId)
      .single()
    profile = fallback.data ? { ...fallback.data, outlet_id: null } : null
    error = fallback.error
  }

  if (error || !profile) return null

  return { supabase, profile: profile as Profile }
})
