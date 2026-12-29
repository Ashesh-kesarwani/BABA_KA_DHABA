export type StatusKind = 'live' | 'planned' | 'partner'

export type OutletType = {
  id: string
  name: string
  tagline: string
  highlights: string[]
}

export type SuiteItem = {
  name: string
  category: string
  description: string
  status: StatusKind
  href?: string
}

export type IntegrationGroup = {
  category: string
  description: string
  items: { name: string; status: StatusKind; note: string }[]
}

export type FaqItem = {
  q: string
  a: string
}

export const PLATFORM_STATS = [
  { value: '15', label: 'Live POS modules' },
  { value: '10', label: 'Outlet formats supported' },
  { value: '2', label: 'Role-based staff logins' },
  { value: 'IST', label: 'GST & day-boundary reports' },
]

export const OUTLET_TYPES: OutletType[] = [
  {
    id: 'fine-dine',
    name: 'Fine Dine',
    tagline: 'Calm table service from seating to final GST invoice.',
    highlights: ['Live table status', 'Batch KOT firing', 'Itemized CGST/SGST bills'],
  },
  {
    id: 'qsr',
    name: 'QSR & Fast Food',
    tagline: 'Quick counter billing built for high-volume lunch rushes.',
    highlights: ['Fast menu search', 'UPI/Cash/Card tracking', 'Instant thermal-style print'],
  },
  {
    id: 'cafe',
    name: 'Cafes & Coffee Shops',
    tagline: 'Lightweight browser POS that runs on any laptop or tablet.',
    highlights: ['One-click availability toggle', 'Simple discount controls', 'Daily top-sellers report'],
  },
  {
    id: 'dhaba',
    name: 'Dhabas & Family Dining',
    tagline: 'Built for busy Indian kitchens managing multiple tables at once.',
    highlights: ['Sequential DD- bill numbers', 'Printable kitchen slips', 'Recipe-linked stock tracking'],
  },
  {
    id: 'cloud-kitchen',
    name: 'Cloud Kitchens',
    tagline: 'Keep prep stations synced with live kitchen display tickets.',
    highlights: ['Realtime KOT queue', 'Ready status tracking', 'Low-stock alerts before shift'],
  },
  {
    id: 'bakery',
    name: 'Bakeries & Sweet Shops',
    tagline: 'Control daily counters, stock units, and quick GST billing.',
    highlights: ['kg, gm, ltr, ml & pcs units', 'Fast category menu', 'Role-separated staff login'],
  },
  {
    id: 'bar',
    name: 'Bars & Breweries',
    tagline: 'Clear running table tabs with kitchen & bar ticket flow.',
    highlights: ['One open order per table', 'Add unsent items anytime', 'Payment mode split reports'],
  },
  {
    id: 'food-court',
    name: 'Food Courts & Canteens',
    tagline: 'Simple billing workflow any new cashier learns in minutes.',
    highlights: ['Clean Cashier-only access', 'GST rate config by Admin', 'Quick printable receipts'],
  },
  {
    id: 'desserts',
    name: 'Ice Cream & Desserts',
    tagline: 'Minimal clicks per bill during weekend evening spikes.',
    highlights: ['Category-grouped menu', 'Flat or % discounts', 'IST date-range sales'],
  },
  {
    id: 'chains',
    name: 'Growing Chains',
    tagline: 'Standardize billing, menu pricing, and staff onboarding.',
    highlights: ['Cloud-hosted on Vercel', 'Supabase RLS security', 'Multi-outlet roadmap'],
  },
]

export const PRODUCT_SUITE: SuiteItem[] = [
  {
    name: 'BABA KA DHABA POS',
    category: 'Core Operations',
    description: 'Menu, tables, dine-in orders, live KOT kitchen display, and GST billing in one place.',
    status: 'live',
    href: '/features#billing',
  },
  {
    name: 'BABA KA DHABA Inventory',
    category: 'Stock & Recipes',
    description: 'Ingredient units, low-stock alerts, dish recipes, and automatic deduction when bills are saved.',
    status: 'live',
    href: '/features#inventory',
  },
  {
    name: 'BABA KA DHABA Staff',
    category: 'Team & Roles',
    description: 'Admin-only staff page to create Cashier logins, inspect accounts, and enforce permissions.',
    status: 'live',
    href: '/features#staff',
  },
  {
    name: 'BABA KA DHABA Reports',
    category: 'Analytics',
    description: 'IST sales summary, Cash/UPI/Card split, daily sales table, and top 10 selling dishes.',
    status: 'live',
    href: '/features#reports',
  },
  {
    name: 'QR Scan & Order',
    category: 'Front-of-House',
    description: 'Table-specific digital menu where guests browse and send orders straight to the counter queue.',
    status: 'live',
    href: '/operations',
  },
  {
    name: 'Table Reservations',
    category: 'Front-of-House',
    description: 'Book upcoming tables, manage waitlists, and update guest seating statuses.',
    status: 'live',
    href: '/reservations',
  },
  {
    name: 'CRM & Loyalty',
    category: 'Growth & Retention',
    description: 'Customer phone directory, loyalty points, and public QR feedback inbox.',
    status: 'live',
    href: '/crm',
  },
  {
    name: 'Purchase & Vendors',
    category: 'Supply Chain',
    description: 'Supplier directory, stock-in purchase orders, and kitchen wastage logs.',
    status: 'live',
    href: '/purchases',
  },
  {
    name: 'Shift Checklists & Tasks',
    category: 'Back-Office',
    description: 'Opening, service, and closing shift checklists for floor and kitchen staff.',
    status: 'live',
    href: '/operations',
  },
]

export const INTEGRATION_GROUPS: IntegrationGroup[] = [
  {
    category: 'Online Delivery Aggregators',
    description: 'Unify marketplace delivery orders alongside dine-in tables.',
    items: [
      { name: 'Zomato', status: 'partner', note: 'Requires official aggregator partner API approval' },
      { name: 'Swiggy', status: 'partner', note: 'Requires official aggregator partner API approval' },
    ],
  },
  {
    category: 'Payments & Billing',
    description: 'Record payments smoothly today and connect live gateways later.',
    items: [
      { name: 'Cash, UPI & Card Tracking', status: 'live', note: 'Built into GST billing & reports' },
      { name: 'Browser Thermal Printing', status: 'live', note: 'Print-friendly KOT & tax invoices' },
      { name: 'Razorpay / Paytm / PhonePe', status: 'partner', note: 'Requires merchant KYC & API keys' },
    ],
  },
  {
    category: 'Accounting & ERP',
    description: 'Streamline GST filing and daily ledger reconciliation.',
    items: [
      { name: 'CSV / Excel Exports', status: 'live', note: 'One-click download from /reports/advanced' },
      { name: 'Tally', status: 'partner', note: 'Requires licensed connector integration' },
      { name: 'Zoho Books', status: 'partner', note: 'Requires OAuth API credentials' },
    ],
  },
  {
    category: 'Marketing & Messaging',
    description: 'Send digital bills, feedback prompts, and offers to repeat diners.',
    items: [
      { name: 'WhatsApp Business Campaigns', status: 'partner', note: 'Requires Meta API & message credits' },
      { name: 'SMS Alerts & OTP', status: 'partner', note: 'Requires DLT registration & SMS gateway' },
    ],
  },
  {
    category: 'Apps & Hardware Add-ons',
    description: 'Extend the floor with specialized devices as your outlet scales.',
    items: [
      { name: 'Web Kitchen Display (KDS)', status: 'live', note: 'Works on any tablet or screen browser' },
      { name: 'Captain Ordering App', status: 'planned', note: 'Mobile-first tableside ordering mode' },
      { name: 'Self-Ordering Kiosk', status: 'planned', note: 'Touch-friendly guest checkout flow' },
      { name: 'Biometric Attendance & Waiter Bells', status: 'partner', note: 'Requires external hardware devices' },
    ],
  },
]

export const SHIFT_STORIES = [
  {
    tag: 'Peak Dinner Shift',
    title: 'Zero lost kitchen slips during rush hour.',
    body: 'Cashiers fire only newly added items as fresh KOT batches so cooks see updates instantly on the live kitchen screen or printed slip.',
  },
  {
    tag: 'Counter Control',
    title: 'Owners keep full control without hovering.',
    body: 'Admins manage menu prices, GST rate, recipes, reports, and staff logins — while Cashiers focus strictly on tables, KOTs, and billing.',
  },
  {
    tag: 'Closing Time',
    title: 'Clear daily totals before locking up.',
    body: 'Filter paid bills by IST date range, verify Cash/UPI/Card collections, check low-stock ingredients, and see your top 10 dishes in seconds.',
  },
]

export const HELP_FAQS: FaqItem[] = [
  {
    q: 'How do I create the first Admin account?',
    a: 'Create a user inside Supabase Dashboard -> Authentication -> Users (enable Auto Confirm User), then promote their row in public.profiles to role = "admin".',
  },
  {
    q: 'How does the Admin add a new Cashier?',
    a: 'Open /staff from the Admin navbar, enter the Cashier name, email, and password (6+ characters), and click Create. The account is auto-confirmed with the Cashier role.',
  },
  {
    q: 'How does GST calculation work?',
    a: 'Admins set the outlet GST rate on /billing. Every bill calculates CGST and SGST on the database side, applies amount or % discounts, and assigns sequential DD-XXXXXX bill numbers.',
  },
  {
    q: 'When does inventory stock get deducted?',
    a: 'When a bill is created for an order, every linked recipe ingredient is automatically deducted from stock_items. Low-stock items are highlighted inside /inventory.',
  },
  {
    q: 'Does BABA KA DHABA support live Zomato and Swiggy orders?',
    a: 'Not yet in this build. Live aggregator sync requires official Zomato/Swiggy partner API approval and credentials; check /marketplace for integration status.',
  },
  {
    q: 'Can I print KOTs and GST bills?',
    a: 'Yes. Both /kots/[id] (without prices) and /bills/[id] (with CGST/SGST breakdown) include clean print layouts compatible with standard and thermal browser printers.',
  },
  {
    q: 'Which devices can run BABA KA DHABA?',
    a: 'BABA KA DHABA runs in any modern browser on desktops, laptops, tablets, and phones with an internet connection. Offline desktop mode is not supported yet.',
  },
  {
    q: 'How do I request onboarding or a demo?',
    a: 'Submit the form on /book-demo and your request is saved directly to Supabase so our team can schedule a walkthrough.',
  },
]

export function statusLabel(status: StatusKind) {
  if (status === 'live') return 'Live'
  if (status === 'planned') return 'Planned'
  return 'Partner API'
}

export function statusClass(status: StatusKind) {
  if (status === 'live') return 'bg-moss/12 text-moss border border-moss/20'
  if (status === 'planned') return 'bg-amber-50 text-amber-800 border border-amber-200'
  return 'bg-ink/6 text-ink/65 border border-ink/12'
}
