'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile } from '@/lib/auth'

export async function linkCustomerToBill(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const billId = String(formData.get('bill_id') ?? '').trim()
  const phone = String(formData.get('phone') ?? '').trim()
  const name = String(formData.get('name') ?? '').trim()
  if (!billId || phone.length < 7) redirect(`/bills/${billId}?crm=invalid`)

  const { error } = await session.supabase.rpc('link_customer_to_bill', {
    p_bill_id: billId,
    p_phone: phone,
    p_name: name,
  })
  if (error) {
    redirect(
      error.message.includes('already_linked')
        ? `/bills/${billId}?crm=linked`
        : `/bills/${billId}?crm=error`,
    )
  }

  revalidatePath(`/bills/${billId}`)
  revalidatePath('/crm')
  redirect(`/bills/${billId}?crm=saved`)
}
