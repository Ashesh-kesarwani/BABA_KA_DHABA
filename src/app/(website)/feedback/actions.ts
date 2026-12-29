'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function submitFeedback(formData: FormData) {
  const rating = Math.floor(Number(formData.get('rating') ?? 0))
  const customerName = String(formData.get('customer_name') ?? '').trim().slice(0, 80)
  const phone = String(formData.get('phone') ?? '').trim().slice(0, 20)
  const comment = String(formData.get('comment') ?? '').trim().slice(0, 1000)

  if (rating < 1 || rating > 5) redirect('/feedback?error=rating')

  const supabase = await createClient()
  const { error } = await supabase.from('customer_feedback').insert({
    rating,
    customer_name: customerName,
    phone,
    comment,
  })
  if (error) redirect('/feedback?error=save')
  redirect('/feedback?sent=1')
}
