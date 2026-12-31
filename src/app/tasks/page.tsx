import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { getIndiaTodayDate, isIsoDate } from '@/lib/accounting'
import {
  STAFF_ROLE_LABELS,
  TASK_CATEGORIES,
  TASK_CATEGORY_LABELS,
  TASK_PRIORITIES,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
} from '@/lib/hr'
import { resolveActiveOutlet } from '@/lib/outlet'
import { isMissingSchemaError } from '@/lib/supabase/errors'
import {
  cardClass,
  dangerButtonClass,
  ghostButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from '@/app/menu/styles'
import {
  createTaskAction,
  deleteTaskTemplateAction,
  generateRecurringTasksAction,
  updateTaskStatusAction,
} from '@/app/staff-ops/actions'

export const metadata: Metadata = { title: 'Daily Tasks' }

const dtFmt = new Intl.DateTimeFormat('en-IN', {
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

const PRIORITY_BADGES: Record<TaskPriority, string> = {
  low: 'bg-cream text-ink/60',
  medium: 'bg-amber-100 text-amber-800',
  high: 'bg-red-100 text-red-700',
}

type StaffRef = { id: string; full_name: string; role: string }
type TaskRow = {
  id: string
  title: string
  description: string
  category: TaskCategory
  assigned_to: string | null
  assigned_role: string
  due_date: string
  priority: TaskPriority
  status: TaskStatus
  completed_at: string | null
}
type TemplateRow = {
  id: string
  title: string
  category: TaskCategory
  assigned_role: string
  priority: TaskPriority
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; category?: string; notice?: string; error?: string }>
}) {
  const session = await getSessionProfile()
  if (!session) redirect('/login')

  const { supabase, profile } = session
  const isPriv = isAdminOrManagerRole(profile.role)
  const outletCtx = await resolveActiveOutlet(session)
  const query = await searchParams
  const today = getIndiaTodayDate()
  const dueDate = typeof query.date === 'string' && isIsoDate(query.date) ? query.date : today
  const catFilter =
    typeof query.category === 'string' && (TASK_CATEGORIES as readonly string[]).includes(query.category)
      ? query.category
      : 'all'

  let tasksQ = supabase
    .from('tasks')
    .select('id, title, description, category, assigned_to, assigned_role, due_date, priority, status, completed_at')
    .eq('due_date', dueDate)
    .order('category')
    .order('created_at')
  let staffQ = supabase.from('staff_profiles').select('id, full_name, role').eq('is_active', true).order('full_name')
  let tplQ = supabase
    .from('task_templates')
    .select('id, title, category, assigned_role, priority')
    .eq('is_active', true)
    .order('category')

  if (outletCtx.activeOutletId) {
    tasksQ = tasksQ.eq('outlet_id', outletCtx.activeOutletId)
    staffQ = staffQ.eq('outlet_id', outletCtx.activeOutletId)
    tplQ = tplQ.eq('outlet_id', outletCtx.activeOutletId)
  }

  const [tasksRes, staffRes, tplRes] = await Promise.all([
    tasksQ,
    isPriv ? staffQ : Promise.resolve({ data: [], error: null }),
    isPriv ? tplQ : Promise.resolve({ data: [], error: null }),
  ])

  const missingMigration = isMissingSchemaError(tasksRes.error)
  const allTasks = missingMigration ? [] : ((tasksRes.data ?? []) as TaskRow[])
  const visibleTasks = catFilter === 'all' ? allTasks : allTasks.filter((t) => t.category === catFilter)
  const staff = (staffRes.data ?? []) as StaffRef[]
  const staffMap = new Map(staff.map((s) => [s.id, s.full_name]))
  const templates = missingMigration ? [] : ((tplRes.data ?? []) as TemplateRow[])

  const totalDone = allTasks.filter((t) => t.status === 'completed').length
  const totalCount = allTasks.length
  const overallPct = totalCount > 0 ? Math.round((totalDone / totalCount) * 100) : 0

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">
            Checklists · {outletCtx.activeOutletName}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
            Daily tasks board
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/65">
            Opening, kitchen, cleaning, closing, and inventory checklists for {dueDate}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/staff-ops" className={ghostButtonClass}>
            {isPriv ? 'Attendance & Staff' : 'My Attendance'}
          </Link>
          {isPriv && !missingMigration && (
            <form action={generateRecurringTasksAction}>
              <input type="hidden" name="due_date" value={dueDate} />
              <button type="submit" className={primaryButtonClass}>
                Generate Recurring ({templates.length})
              </button>
            </form>
          )}
        </div>
      </header>

      {missingMigration && (
        <div className="mb-6 rounded-2xl border border-ember/30 bg-amber-50 px-5 py-4 text-sm text-amber-950">
          Run <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">supabase/migrations/20261231050000_hr_payroll_tasks.sql</code> in Supabase SQL Editor.
        </div>
      )}
      {query.notice && (
        <p role="status" className="mb-6 rounded-2xl border border-moss/25 bg-moss/10 px-4 py-3 text-sm font-medium text-moss">
          Task board updated ({query.notice}).
        </p>
      )}
      {query.error && (
        <p role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          Could not update task ({query.error}).
        </p>
      )}

      {/* Overall & category progress bars */}
      <section className={`${cardClass} mb-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className={labelClass}>Daily Completion Progress</p>
            <p className="mt-1 font-serif text-3xl font-semibold text-ink">
              {totalDone} / {totalCount} Tasks Done
              <span className="ml-2 font-sans text-sm font-bold text-moss">({overallPct}%)</span>
            </p>
          </div>
          <form method="get" className="flex items-center gap-2">
            <input name="date" type="date" defaultValue={dueDate} className={`${inputClass} py-1.5 text-xs`} />
            <button type="submit" className={ghostButtonClass}>Go</button>
          </form>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-cream">
          <div
            className="h-full rounded-full bg-moss transition-all"
            style={{ width: `${overallPct}%` }}
          />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {TASK_CATEGORIES.map((cat) => {
            const catTasks = allTasks.filter((t) => t.category === cat)
            const done = catTasks.filter((t) => t.status === 'completed').length
            const pct = catTasks.length > 0 ? Math.round((done / catTasks.length) * 100) : 0
            return (
              <Link
                key={cat}
                href={`/tasks?date=${dueDate}&category=${cat}`}
                className={`rounded-2xl border px-3.5 py-2.5 transition ${
                  catFilter === cat
                    ? 'border-ember bg-ember/8'
                    : 'border-ink/10 bg-cream/35 hover:border-ember/40'
                }`}
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink/60">
                  {TASK_CATEGORY_LABELS[cat]}
                </p>
                <p className="mt-0.5 text-sm font-bold text-ink">
                  {done} / {catTasks.length} done
                </p>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white">
                  <div className="h-full rounded-full bg-ember" style={{ width: `${pct}%` }} />
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      <div className={`grid gap-6 ${isPriv ? 'lg:grid-cols-[360px_1fr]' : ''} lg:items-start`}>
        {isPriv && (
          <div className="space-y-6">
            <section className={cardClass}>
              <h2 className="font-serif text-2xl font-semibold text-ink">Create Task</h2>
              <form action={createTaskAction} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="t-title" className={labelClass}>Title</label>
                  <input id="t-title" name="title" required maxLength={140} placeholder="Sanitize tandoor area" className={`mt-1.5 ${inputClass}`} />
                </div>
                <div>
                  <label htmlFor="t-desc" className={labelClass}>Details</label>
                  <input id="t-desc" name="description" maxLength={400} placeholder="Optional instructions" className={`mt-1.5 ${inputClass}`} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="t-cat" className={labelClass}>Category</label>
                    <select id="t-cat" name="category" defaultValue="opening" className={`mt-1.5 ${inputClass}`}>
                      {TASK_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{TASK_CATEGORY_LABELS[c]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="t-prio" className={labelClass}>Priority</label>
                    <select id="t-prio" name="priority" defaultValue="medium" className={`mt-1.5 ${inputClass}`}>
                      {TASK_PRIORITIES.map((p) => (
                        <option key={p} value={p}>{p.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="t-staff" className={labelClass}>Assign Staff</label>
                    <select id="t-staff" name="assigned_to" defaultValue="" className={`mt-1.5 ${inputClass}`}>
                      <option value="">Any / By role</option>
                      {staff.map((s) => (
                        <option key={s.id} value={s.id}>{s.full_name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="t-role" className={labelClass}>Assign Role</label>
                    <select id="t-role" name="assigned_role" defaultValue="" className={`mt-1.5 ${inputClass}`}>
                      <option value="">Any role</option>
                      {Object.entries(STAFF_ROLE_LABELS).map(([val, lbl]) => (
                        <option key={val} value={val}>{lbl}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="t-due" className={labelClass}>Due Date</label>
                  <input id="t-due" name="due_date" type="date" defaultValue={dueDate} className={`mt-1.5 ${inputClass}`} />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <input type="checkbox" name="is_recurring" className="accent-ember" />
                  Save as recurring daily checklist template
                </label>
                <button type="submit" disabled={missingMigration} className={`w-full ${primaryButtonClass} disabled:opacity-50`}>
                  Add Task
                </button>
              </form>
            </section>

            {templates.length > 0 && (
              <section className={cardClass}>
                <h3 className="font-serif text-xl font-semibold text-ink">Recurring Templates</h3>
                <div className="mt-3 divide-y divide-ink/10 text-xs">
                  {templates.map((tpl) => (
                    <div key={tpl.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div>
                        <p className="font-semibold text-ink">{tpl.title}</p>
                        <p className="text-ink/55">{TASK_CATEGORY_LABELS[tpl.category]} · {tpl.priority}</p>
                      </div>
                      <form action={deleteTaskTemplateAction}>
                        <input type="hidden" name="id" value={tpl.id} />
                        <button type="submit" className={dangerButtonClass}>Delete</button>
                      </form>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        <section className={cardClass}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              {catFilter === 'all' ? 'All Tasks' : `${TASK_CATEGORY_LABELS[catFilter as TaskCategory]} Tasks`} ({visibleTasks.length})
            </h2>
            {catFilter !== 'all' && (
              <Link href={`/tasks?date=${dueDate}`} className="text-xs font-bold text-ember hover:underline">
                Show All Categories
              </Link>
            )}
          </div>

          {visibleTasks.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-ink/15 bg-cream/40 px-4 py-8 text-center text-sm text-ink/55">
              No tasks scheduled for {dueDate}.
            </p>
          ) : (
            <div className="divide-y divide-ink/10">
              {visibleTasks.map((task) => {
                const isDone = task.status === 'completed'
                const assignee = task.assigned_to
                  ? staffMap.get(task.assigned_to) ?? 'Assigned Staff'
                  : task.assigned_role
                    ? `Role: ${task.assigned_role}`
                    : 'All staff'
                return (
                  <div key={task.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold uppercase text-ember">
                          {TASK_CATEGORY_LABELS[task.category]}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${PRIORITY_BADGES[task.priority]}`}>
                          {task.priority}
                        </span>
                        <span className="text-[11px] font-medium text-ink/55">{assignee}</span>
                      </div>
                      <p className={`mt-1 text-sm font-semibold ${isDone ? 'line-through text-ink/45' : 'text-ink'}`}>
                        {task.title}
                      </p>
                      {task.description && <p className="mt-0.5 text-xs text-ink/60">{task.description}</p>}
                      {isDone && task.completed_at && (
                        <p className="mt-1 text-[11px] font-medium text-moss">
                          Completed at {dtFmt.format(new Date(task.completed_at))}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {task.status === 'pending' && (
                        <form action={updateTaskStatusAction}>
                          <input type="hidden" name="task_id" value={task.id} />
                          <input type="hidden" name="due_date" value={dueDate} />
                          <input type="hidden" name="status" value="in_progress" />
                          <button type="submit" className={ghostButtonClass}>Start</button>
                        </form>
                      )}
                      {!isDone ? (
                        <form action={updateTaskStatusAction}>
                          <input type="hidden" name="task_id" value={task.id} />
                          <input type="hidden" name="due_date" value={dueDate} />
                          <input type="hidden" name="status" value="completed" />
                          <button type="submit" className={`${primaryButtonClass} py-2 text-xs`}>
                            Mark Done
                          </button>
                        </form>
                      ) : (
                        <form action={updateTaskStatusAction}>
                          <input type="hidden" name="task_id" value={task.id} />
                          <input type="hidden" name="due_date" value={dueDate} />
                          <input type="hidden" name="status" value="pending" />
                          <button type="submit" className={ghostButtonClass}>Reopen</button>
                        </form>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
