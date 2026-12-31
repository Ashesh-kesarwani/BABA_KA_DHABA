'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { isIsoDate } from '@/lib/accounting'
import {
  ATTENDANCE_STATUSES,
  SALARY_TYPES,
  STAFF_ROLES,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  isMonthYear,
} from '@/lib/hr'
import { resolveActiveOutlet } from '@/lib/outlet'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function requireManagerOrAdmin() {
  const session = await getSessionProfile()
  if (!session) redirect('/login')
  if (!isAdminOrManagerRole(session.profile.role)) redirect('/dashboard')
  return session
}

export async function saveStaffProfileAction(formData: FormData) {
  const session = await requireManagerOrAdmin()
  const outletCtx = await resolveActiveOutlet(session)

  const id = String(formData.get('id') ?? '').trim()
  const fullName = String(formData.get('full_name') ?? '').trim().slice(0, 100)
  const role = String(formData.get('role') ?? 'helper').trim()
  const salaryType = String(formData.get('salary_type') ?? 'monthly').trim()
  const baseSalary = Math.max(0, Number(formData.get('base_salary') ?? 0))
  const phone = String(formData.get('phone') ?? '').trim().slice(0, 20)
  const joiningDate = String(formData.get('joining_date') ?? '').trim()
  const isActive = formData.get('is_active') !== 'false'

  if (
    !outletCtx.activeOutletId ||
    !fullName ||
    !(STAFF_ROLES as readonly string[]).includes(role) ||
    !(SALARY_TYPES as readonly string[]).includes(salaryType) ||
    !Number.isFinite(baseSalary) ||
    (joiningDate && !isIsoDate(joiningDate))
  ) {
    redirect('/staff-ops?error=invalid')
  }

  const payload = {
    outlet_id: outletCtx.activeOutletId,
    full_name: fullName,
    role,
    salary_type: salaryType,
    base_salary: Math.round(baseSalary * 100) / 100,
    phone,
    ...(joiningDate ? { joining_date: joiningDate } : {}),
    is_active: isActive,
    updated_at: new Date().toISOString(),
  }

  const { error } = id && UUID_RE.test(id)
    ? await session.supabase
        .from('staff_profiles')
        .update(payload)
        .eq('id', id)
        .eq('outlet_id', outletCtx.activeOutletId)
    : await session.supabase.from('staff_profiles').insert(payload)

  if (error) redirect('/staff-ops?error=save')

  revalidatePath('/staff-ops')
  revalidatePath('/staff-ops/payroll')
  revalidatePath('/tasks')
  redirect(`/staff-ops?notice=${id ? 'staff-updated' : 'staff-added'}`)
}

export async function markAttendanceAction(formData: FormData) {
  const session = await requireManagerOrAdmin()
  const staffId = String(formData.get('staff_id') ?? '').trim()
  const date = String(formData.get('date') ?? '').trim()
  const status = String(formData.get('status') ?? 'present').trim()
  const checkIn = String(formData.get('check_in') ?? '').trim() || null
  const checkOut = String(formData.get('check_out') ?? '').trim() || null
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 200)
  const month = String(formData.get('month') ?? '').trim()

  if (!UUID_RE.test(staffId) || !(ATTENDANCE_STATUSES as readonly string[]).includes(status)) {
    redirect('/staff-ops?error=invalid')
  }
  if (date && !isIsoDate(date)) redirect('/staff-ops?error=invalid')

  const { error } = await session.supabase.rpc('mark_attendance', {
    p_staff_id: staffId,
    p_date: date || null,
    p_status: status,
    p_check_in: checkIn,
    p_check_out: checkOut,
    p_notes: notes,
  })
  if (error) redirect('/staff-ops?error=save')

  revalidatePath('/staff-ops')
  revalidatePath('/staff-ops/payroll')
  revalidatePath('/audit')
  const qs = new URLSearchParams({ notice: 'attendance' })
  if (month && isMonthYear(month)) qs.set('month', month)
  if (date && isIsoDate(date)) qs.set('date', date)
  redirect(`/staff-ops?${qs.toString()}`)
}

export async function generatePayrollAction(formData: FormData) {
  const session = await requireManagerOrAdmin()
  const outletCtx = await resolveActiveOutlet(session)
  const month = String(formData.get('month_year') ?? '').trim()
  const workingDays = Math.min(31, Math.max(1, Math.floor(Number(formData.get('working_days') ?? 30))))

  if (!outletCtx.activeOutletId || !isMonthYear(month)) {
    redirect('/staff-ops/payroll?error=invalid')
  }

  const { error } = await session.supabase.rpc('generate_monthly_payroll', {
    p_outlet_id: outletCtx.activeOutletId,
    p_month_year: month,
    p_working_days: workingDays,
  })
  if (error) redirect(`/staff-ops/payroll?month=${encodeURIComponent(month)}&error=save`)

  revalidatePath('/staff-ops/payroll')
  revalidatePath('/audit')
  redirect(`/staff-ops/payroll?month=${encodeURIComponent(month)}&notice=generated`)
}

export async function adjustPayrollAction(formData: FormData) {
  await requireManagerOrAdmin()
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const payrollId = String(formData.get('payroll_id') ?? '').trim()
  const month = String(formData.get('month_year') ?? '').trim()
  const deductions = Math.max(0, Number(formData.get('deductions') ?? 0))
  const advances = Math.max(0, Number(formData.get('advances') ?? 0))
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 240)

  if (!UUID_RE.test(payrollId) || !Number.isFinite(deductions) || !Number.isFinite(advances)) {
    redirect(`/staff-ops/payroll?month=${encodeURIComponent(month)}&error=invalid`)
  }

  const { error } = await session.supabase.rpc('update_payroll_adjustments', {
    p_payroll_id: payrollId,
    p_deductions: deductions,
    p_advances: advances,
    p_notes: notes,
  })
  if (error) redirect(`/staff-ops/payroll?month=${encodeURIComponent(month)}&error=save`)

  revalidatePath('/staff-ops/payroll')
  revalidatePath('/audit')
  redirect(`/staff-ops/payroll?month=${encodeURIComponent(month)}&notice=updated`)
}

export async function payPayrollAction(formData: FormData) {
  const session = await requireManagerOrAdmin()
  const payrollId = String(formData.get('payroll_id') ?? '').trim()
  const month = String(formData.get('month_year') ?? '').trim()
  const syncExpense = formData.get('sync_expense') === 'on'
  const paymentMode = String(formData.get('payment_mode') ?? 'bank_transfer').trim()

  if (!UUID_RE.test(payrollId)) {
    redirect(`/staff-ops/payroll?month=${encodeURIComponent(month)}&error=invalid`)
  }

  const { error } = await session.supabase.rpc('mark_payroll_paid', {
    p_payroll_id: payrollId,
    p_sync_expense: syncExpense,
    p_payment_mode: paymentMode,
  })
  if (error) redirect(`/staff-ops/payroll?month=${encodeURIComponent(month)}&error=save`)

  revalidatePath('/staff-ops/payroll')
  revalidatePath('/accounting')
  revalidatePath('/accounting/gst')
  revalidatePath('/audit')
  redirect(`/staff-ops/payroll?month=${encodeURIComponent(month)}&notice=paid`)
}

export async function createTaskAction(formData: FormData) {
  const session = await requireManagerOrAdmin()
  const outletCtx = await resolveActiveOutlet(session)

  const title = String(formData.get('title') ?? '').trim().slice(0, 140)
  const description = String(formData.get('description') ?? '').trim().slice(0, 400)
  const category = String(formData.get('category') ?? 'opening').trim()
  const priority = String(formData.get('priority') ?? 'medium').trim()
  const rawAssigned = String(formData.get('assigned_to') ?? '').trim()
  const assignedTo = rawAssigned && UUID_RE.test(rawAssigned) ? rawAssigned : null
  const assignedRole = String(formData.get('assigned_role') ?? '').trim().slice(0, 30)
  const dueDate = String(formData.get('due_date') ?? '').trim()
  const isRecurring = formData.get('is_recurring') === 'on'

  if (
    !outletCtx.activeOutletId ||
    !title ||
    !(TASK_CATEGORIES as readonly string[]).includes(category) ||
    !(TASK_PRIORITIES as readonly string[]).includes(priority) ||
    (dueDate && !isIsoDate(dueDate))
  ) {
    redirect('/tasks?error=invalid')
  }

  if (isRecurring) {
    const { data: tpl, error: tplErr } = await session.supabase
      .from('task_templates')
      .insert({
        outlet_id: outletCtx.activeOutletId,
        title,
        description,
        category,
        assigned_to: assignedTo,
        assigned_role: assignedRole,
        priority,
        is_active: true,
        created_by: session.profile.id,
      })
      .select('id')
      .single()
    if (tplErr || !tpl) redirect('/tasks?error=save')

    await session.supabase.rpc('generate_daily_tasks_from_templates', {
      p_outlet_id: outletCtx.activeOutletId,
      p_due_date: dueDate || null,
    })
  } else {
    const { error } = await session.supabase.from('tasks').insert({
      outlet_id: outletCtx.activeOutletId,
      title,
      description,
      category,
      assigned_to: assignedTo,
      assigned_role: assignedRole,
      due_date: dueDate || undefined,
      priority,
      status: 'pending',
      created_by: session.profile.id,
    })
    if (error) redirect('/tasks?error=save')
  }

  revalidatePath('/tasks')
  redirect(`/tasks?date=${encodeURIComponent(dueDate)}&notice=${isRecurring ? 'template-created' : 'created'}`)
}

export async function generateRecurringTasksAction(formData: FormData) {
  const session = await requireManagerOrAdmin()
  const outletCtx = await resolveActiveOutlet(session)
  const dueDate = String(formData.get('due_date') ?? '').trim()
  if (!outletCtx.activeOutletId) redirect('/tasks?error=save')

  const { error } = await session.supabase.rpc('generate_daily_tasks_from_templates', {
    p_outlet_id: outletCtx.activeOutletId,
    p_due_date: dueDate && isIsoDate(dueDate) ? dueDate : null,
  })
  if (error) redirect('/tasks?error=save')

  revalidatePath('/tasks')
  redirect(`/tasks?date=${encodeURIComponent(dueDate)}&notice=generated`)
}

export async function updateTaskStatusAction(formData: FormData) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const taskId = String(formData.get('task_id') ?? '').trim()
  const status = String(formData.get('status') ?? '').trim()
  const dueDate = String(formData.get('due_date') ?? '').trim()
  if (!UUID_RE.test(taskId) || !(TASK_STATUSES as readonly string[]).includes(status)) {
    redirect('/tasks?error=invalid')
  }

  const { error } = await session.supabase.rpc('update_task_status', {
    p_task_id: taskId,
    p_status: status,
  })
  if (error) redirect(`/tasks?date=${encodeURIComponent(dueDate)}&error=forbidden`)

  revalidatePath('/tasks')
  revalidatePath('/audit')
  redirect(`/tasks?date=${encodeURIComponent(dueDate)}&notice=updated`)
}

export async function deleteTaskTemplateAction(formData: FormData) {
  const session = await requireManagerOrAdmin()
  const id = String(formData.get('id') ?? '').trim()
  if (!UUID_RE.test(id)) redirect('/tasks?error=invalid')

  await session.supabase.from('task_templates').delete().eq('id', id)
  revalidatePath('/tasks')
  redirect('/tasks?notice=template-deleted')
}
