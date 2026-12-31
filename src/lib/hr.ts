export const STAFF_ROLES = [
  'admin',
  'manager',
  'cashier',
  'kitchen',
  'chef',
  'waiter',
  'cleaner',
  'delivery',
  'helper',
] as const

export type StaffRole = (typeof STAFF_ROLES)[number]

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  admin: 'Admin',
  manager: 'Manager',
  cashier: 'Cashier',
  kitchen: 'Kitchen',
  chef: 'Chef',
  waiter: 'Waiter',
  cleaner: 'Cleaner',
  delivery: 'Delivery',
  helper: 'Helper',
}

export const SALARY_TYPES = ['monthly', 'daily', 'hourly'] as const
export type SalaryType = (typeof SALARY_TYPES)[number]

export const ATTENDANCE_STATUSES = ['present', 'absent', 'half_day', 'leave'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  half_day: 'Half Day',
  leave: 'Leave',
}

export const ATTENDANCE_BADGES: Record<AttendanceStatus, string> = {
  present: 'bg-moss/12 text-moss',
  absent: 'bg-red-100 text-red-700',
  half_day: 'bg-amber-100 text-amber-800',
  leave: 'bg-sky-100 text-sky-800',
}

export const TASK_CATEGORIES = ['opening', 'kitchen', 'cleaning', 'closing', 'inventory'] as const
export type TaskCategory = (typeof TASK_CATEGORIES)[number]

export const TASK_CATEGORY_LABELS: Record<TaskCategory, string> = {
  opening: 'Opening',
  kitchen: 'Kitchen',
  cleaning: 'Cleaning',
  closing: 'Closing',
  inventory: 'Inventory',
}

export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]

export const TASK_STATUSES = ['pending', 'in_progress', 'completed'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export function getIndiaMonthYear(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date())
  return parts.slice(0, 7)
}

export function isMonthYear(value: string): boolean {
  return /^\d{4}-\d{2}$/.test(value)
}
