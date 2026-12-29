'use server'

import { createClient } from '@/lib/supabase/server'

export type DemoFormValues = {
  name: string
  phone: string
  restaurant: string
  message: string
}

export type DemoFormState = {
  status: 'idle' | 'success' | 'error'
  message: string
  fieldErrors: Partial<Record<keyof DemoFormValues, string>>
  values: DemoFormValues
}

function readField(formData: FormData, key: keyof DemoFormValues) {
  const raw = formData.get(key)
  return typeof raw === 'string' ? raw.trim() : ''
}

export async function submitDemoRequest(
  _prevState: DemoFormState,
  formData: FormData,
): Promise<DemoFormState> {
  const values: DemoFormValues = {
    name: readField(formData, 'name'),
    phone: readField(formData, 'phone'),
    restaurant: readField(formData, 'restaurant'),
    message: readField(formData, 'message'),
  }

  const fieldErrors: DemoFormState['fieldErrors'] = {}

  if (!values.name) {
    fieldErrors.name = 'Please enter your name.'
  } else if (values.name.length > 120) {
    fieldErrors.name = 'Name must be 120 characters or fewer.'
  }

  const digitsOnly = values.phone.replace(/\D/g, '')
  if (!values.phone) {
    fieldErrors.phone = 'Please enter your phone number.'
  } else if (values.phone.length > 30 || digitsOnly.length < 7 || digitsOnly.length > 15) {
    fieldErrors.phone = 'Enter a valid phone number (7–15 digits).'
  }

  if (!values.restaurant) {
    fieldErrors.restaurant = 'Please enter your restaurant name.'
  } else if (values.restaurant.length > 160) {
    fieldErrors.restaurant = 'Restaurant name must be 160 characters or fewer.'
  }

  if (values.message.length > 2000) {
    fieldErrors.message = 'Message must be 2,000 characters or fewer.'
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields and try again.',
      fieldErrors,
      values,
    }
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return {
      status: 'error',
      message: 'Demo booking is temporarily unavailable. Please reach out via email or phone.',
      fieldErrors: {},
      values,
    }
  }

  try {
    const supabase = await createClient()
    // Insert only — do not chain .select() because visitors have no SELECT permission.
    const { error } = await supabase.from('demo_requests').insert({
      name: values.name,
      phone: values.phone,
      restaurant: values.restaurant,
      message: values.message,
    })

    if (error) {
      console.error('Demo request insert failed:', error.code, error.message)
      return {
        status: 'error',
        message: 'Could not save your request right now. Please try again in a moment.',
        fieldErrors: {},
        values,
      }
    }

    return {
      status: 'success',
      message:
        'Thank you! Your demo request has been received. Our team will contact you shortly to confirm a time.',
      fieldErrors: {},
      values: { name: '', phone: '', restaurant: '', message: '' },
    }
  } catch (err) {
    console.error('Demo request unexpected error:', err)
    return {
      status: 'error',
      message: 'Something went wrong while submitting your request. Please try again.',
      fieldErrors: {},
      values,
    }
  }
}
