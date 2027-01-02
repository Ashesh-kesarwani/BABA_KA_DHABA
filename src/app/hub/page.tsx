import type { Metadata } from 'next'
import Link from 'next/link'
import { getSessionProfile, isAdminOrManagerRole } from '@/lib/auth'
import { resolveActiveOutlet } from '@/lib/outlet'
import { MESSAGES } from '@/lib/i18n'
import { redirect } from 'next/navigation'
import { getServerLang } from '@/lib/i18n-server'
import { cardClass, ghostButtonClass, inputClass } from '@/app/menu/styles'
import { switchOutlet } from './actions'

export const metadata: Metadata = { title: 'Modules' }

type ModuleCard = {
  href: string
  title: string
  desc: string
  tag: string
  adminOnly?: boolean
  managerOrAdmin?: boolean
}

const CORE_MODULES: ModuleCard[] = [
  { href: '/menu', title: 'Menu', desc: 'Categories, prices & availability', tag: 'Core' },
  { href: '/tables', title: 'Tables & Orders', desc: 'Dine-in floor & running orders', tag: 'Core' },
  { href: '/kitchen', title: 'Kitchen (KOT)', desc: 'Live display & printable tickets', tag: 'Core' },
  { href: '/billing', title: 'GST Billing', desc: 'CGST/SGST bills & payment modes', tag: 'Core' },
  { href: '/inventory', title: 'Inventory & Recipes', desc: 'Stock units, low-stock & auto-deduct', tag: 'Admin', adminOnly: true },
  { href: '/reports', title: 'Sales Reports', desc: 'IST daily sales & top 10 items', tag: 'Admin', adminOnly: true },
  { href: '/staff', title: 'Staff Accounts', desc: 'Create & manage Cashier logins', tag: 'Admin', adminOnly: true },
]

const EXPANSION_MODULES: ModuleCard[] = [
  {
    href: '/operations',
    title: 'Operations Desk',
    desc: 'Takeaway/Delivery, Table Shift, Bill Splitter, QR Queue & Shift Tasks',
    tag: 'Shift',
  },
  {
    href: '/shifts',
    title: 'Shift Day-Close & Z-Report',
    desc: 'Opening cash float, Cash In/Out drawer logs, live totals & variance',
    tag: 'Cash',
  },
  {
    href: '/queue',
    title: 'Live Token Queue TV',
    desc: 'Full-screen Preparing vs Ready pickup display for QSR & takeaway',
    tag: 'TV',
  },
  {
    href: '/reservations',
    title: 'Reservations & Waitlist',
    desc: 'Book tables, party size, timing & seating status',
    tag: 'Front Desk',
  },
  {
    href: '/crm',
    title: 'CRM, Loyalty & Feedback',
    desc: 'Customer phone directory, points & QR feedback inbox',
    tag: 'Growth',
  },
  {
    href: '/purchases',
    title: 'Vendors, PO & Wastage',
    desc: 'Suppliers, stock-in purchase orders & wastage logs',
    tag: 'Admin',
    adminOnly: true,
  },
  {
    href: '/inventory/audit',
    title: 'Physical Stock Audit',
    desc: 'Shelf counts, live shortage/surplus variance in ₹ & CSV export',
    tag: 'Inventory',
    managerOrAdmin: true,
  },
  {
    href: '/menu-extras',
    title: 'Menu Tags & Variants',
    desc: 'Veg/Non-Veg badges, HSN code, prep time & Half/Full variants',
    tag: 'Admin',
    adminOnly: true,
  },
  {
    href: '/accounting',
    title: 'Accounting, Expenses & GST',
    desc: 'Daily daybook, expense log, Output vs Input GST & GSTR-1 CSV export',
    tag: 'Finance',
    managerOrAdmin: true,
  },
  {
    href: '/staff-ops',
    title: 'Attendance & Payroll',
    desc: 'Daily staff attendance, shifts, auto-payroll & salary expense sync',
    tag: 'HR',
    managerOrAdmin: true,
  },
  {
    href: '/tasks',
    title: 'Daily Tasks Board',
    desc: 'Opening, kitchen, cleaning, closing checklists & completion progress',
    tag: 'Shift',
  },
  {
    href: '/reports/advanced',
    title: 'GST & CSV Reports',
    desc: 'Tax summary, hourly IST sales, staff sales & CSV export',
    tag: 'Admin',
    adminOnly: true,
  },
  {
    href: '/outlets-manage',
    title: 'Multi-Outlet Directory',
    desc: 'Manage branches, city, address & GSTIN details',
    tag: 'Admin',
    adminOnly: true,
  },
]

const PUBLIC_GUEST_LINKS = [
  { href: '/feedback', title: 'Guest Feedback Form', desc: 'Share this link or QR at tables' },
  { href: '/marketplace', title: 'Partner Integrations', desc: 'Zomato, Swiggy, Razorpay, Tally & WhatsApp status' },
  { href: '/interactions', title: 'Motion UI Kit', desc: 'Live preview of all 10 animated micro-interactions' },
]

export default async function HubPage() {
  const [session, lang] = await Promise.all([
    getSessionProfile(),
    getServerLang(),
  ])
  if (!session) redirect('/login')
  const isAdmin = session.profile.role === 'admin'
  const isManagerOrAdmin = isAdminOrManagerRole(session.profile.role)
  const m = MESSAGES[lang]
  const outletCtx = await resolveActiveOutlet(session)
  const outlets = outletCtx.outlets
  const activeOutletId = outletCtx.activeOutletId ?? ''

  const visibleCore = CORE_MODULES.filter((mod) => (!mod.adminOnly || isAdmin) && (!mod.managerOrAdmin || isManagerOrAdmin))
  const visibleExpansion = EXPANSION_MODULES.filter((mod) => (!mod.adminOnly || isAdmin) && (!mod.managerOrAdmin || isManagerOrAdmin))

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-ember">Workspace</p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
            {m.hubTitle}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink/65">{m.hubSubtitle}</p>
        </div>

        {outletCtx.canSwitch && outlets.length > 0 && (
          <form action={switchOutlet} className="flex items-center gap-2 rounded-2xl border border-ink/10 bg-white px-3 py-2">
            <input type="hidden" name="return_to" value="/hub" />
            <label htmlFor="outlet_id" className="text-xs font-bold text-ink/60">
              {m.activeOutletLabel}:
            </label>
            <select id="outlet_id" name="outlet_id" defaultValue={activeOutletId} className={`${inputClass} py-1.5 text-xs`}>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}{o.city ? ` (${o.city})` : ''}
                </option>
              ))}
            </select>
            <button type="submit" className={ghostButtonClass}>Switch</button>
          </form>
        )}
      </header>

      <section className="mb-10">
        <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-ink/50">
          Core POS
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visibleCore.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`${cardClass} block transition hover:-translate-y-0.5 hover:border-ember/40`}
            >
              <span className="rounded-full bg-cream px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ember">
                {item.tag}
              </span>
              <h3 className="mt-3 font-serif text-xl font-semibold text-ink">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink/65">{item.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-ink/50">
          Operations &amp; Growth Modules
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleExpansion.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`${cardClass} block transition hover:-translate-y-0.5 hover:border-moss/40`}
            >
              <span className="rounded-full bg-moss/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-moss">
                {item.tag}
              </span>
              <h3 className="mt-3 font-serif text-xl font-semibold text-ink">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink/65">{item.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-ink/50">
          Guest &amp; Partner Links
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {PUBLIC_GUEST_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-[1.5rem] border border-dashed border-ink/20 bg-white/70 p-5 transition hover:border-ember"
            >
              <h3 className="font-serif text-lg font-semibold text-ink">{item.title}</h3>
              <p className="mt-1 text-xs text-ink/60">{item.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  )
}
