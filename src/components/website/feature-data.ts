export type FeatureId =
  | 'roles'
  | 'staff'
  | 'menu'
  | 'tables'
  | 'kot'
  | 'billing'
  | 'inventory'
  | 'reports'

export type FeatureItem = {
  id: FeatureId
  eyebrow: string
  title: string
  summary: string
  bullets: string[]
  status: 'live' | 'soon'
}

export const FEATURES: FeatureItem[] = [
  {
    id: 'roles',
    eyebrow: 'Access & Security',
    title: 'Admin & Cashier logins',
    summary:
      'Keep management controls separate from the counter with role-based staff accounts protected by database-level security rules.',
    bullets: [
      'Separate Admin and Cashier permissions',
      'Secure email and password authentication',
      'Row-level security backed by Supabase',
    ],
    status: 'live',
  },
  {
    id: 'staff',
    eyebrow: 'Team Management',
    title: 'Staff account management',
    summary:
      'Admins can create new Cashier accounts, view staff emails, and remove unused accounts right from the dashboard without touching the database.',
    bullets: [
      'Create auto-confirmed Cashier logins in seconds',
      'View all Admin and Cashier accounts in one list',
      'Safe deletion guard for accounts with past bills',
    ],
    status: 'live',
  },
  {
    id: 'menu',
    eyebrow: 'Menu Control',
    title: 'Fast digital menu management',
    summary:
      'Organize dishes into clean categories, update prices in seconds, and mark sold-out items unavailable before a server rings them up.',
    bullets: [
      'Categories and menu items in one clean list',
      'Quick price edits and availability toggles',
      'Consistent prices synced to orders and bills',
    ],
    status: 'live',
  },
  {
    id: 'tables',
    eyebrow: 'Floor Operations',
    title: 'Tables and dine-in orders',
    summary:
      'See every table on your floor at a glance, open orders quickly, add or adjust quantities, and keep running totals accurate.',
    bullets: [
      'Clear table status from open to paid',
      'Rapid item entry for busy shifts',
      'Live order summary before billing',
    ],
    status: 'live',
  },
  {
    id: 'kot',
    eyebrow: 'Kitchen Flow',
    title: 'Kitchen screen & KOTs',
    summary:
      'Send crisp Kitchen Order Tickets straight to the kitchen display in real time so cooks never miss a modification or shout across the pass.',
    bullets: [
      'Realtime kitchen order updates',
      'Printable KOT tickets for every batch',
      'Clear item quantities and table numbers',
    ],
    status: 'live',
  },
  {
    id: 'billing',
    eyebrow: 'GST Ready',
    title: 'GST billing & receipts',
    summary:
      'Close tables in two clicks with automatic CGST and SGST breakdown, payment mode recording, and clean print-friendly bills.',
    bullets: [
      'Automatic GST calculation and totals',
      'Record Cash, UPI, and Card payments',
      'Instant printable invoice for guests',
    ],
    status: 'live',
  },
  {
    id: 'reports',
    eyebrow: 'Insights',
    title: 'Admin sales reports',
    summary:
      'Review paid bills by date range using IST day boundaries, track Cash, UPI, and Card totals, and spot your best-selling dishes.',
    bullets: [
      'Daily sales summary with date filtering',
      'Payment mode split across Cash, UPI & Card',
      'Top-selling items ranked by qty & revenue',
    ],
    status: 'live',
  },
  {
    id: 'inventory',
    eyebrow: 'Inventory & Recipes',
    title: 'Inventory & recipe tracking',
    summary:
      'Track raw ingredients with low-stock alerts, map recipes to menu items, and automatically deduct stock every time a GST bill is created.',
    bullets: [
      'Support for kg, gm, ltr, ml, and pcs units',
      'Low-stock alerts before service begins',
      'Auto stock deduction from menu recipes on billing',
    ],
    status: 'live',
  },
]

export const LIVE_FEATURES = FEATURES.filter((feature) => feature.status === 'live')
export const COMING_NEXT_FEATURES = FEATURES.filter((feature) => feature.status === 'soon')
