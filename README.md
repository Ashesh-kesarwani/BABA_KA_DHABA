# BABA KA DHABA

BABA KA DHABA is a web-based restaurant POS and public website built with Next.js, TypeScript, Tailwind CSS, and Supabase.
It covers daily dine-in operations including menus, tables, orders, live kitchen tickets (KOT), GST billing, inventory tracking, and sales reports.
It also includes a public marketing website with a demo request form connected to Supabase.

## Features

### Public Website
- Home page (`/`) with product overview, workflow steps, and Staff Login link
- Features page (`/features`) describing the POS modules
- Pricing page (`/pricing`) with monthly/annual plan toggle and FAQs
- About page (`/about`) and Contact page (`/contact`)
- Book Demo page (`/book-demo`) with a validated form that saves requests to Supabase (`demo_requests`)

### POS App
- Role-based staff login (`/login`) and dashboard (`/dashboard`)
- Menu management (`/menu`) with categories, items, prices, and availability toggles
- Tables and dine-in orders (`/tables`, `/tables/[id]`) with one open order per table and price snapshots when items are added
- Kitchen Order Tickets and live kitchen screen (`/kitchen`, `/kots/[id]`) that send only unsent items, update in real time, mark tickets ready, and support printing (without prices)
- GST billing (`/billing`, `/billing/[orderId]`, `/bills/[id]`) with configurable GST rate, amount or percent discounts, database-side CGST/SGST calculation, Cash/UPI/Card payment modes, sequential bill numbers (`DD-XXXXXX`), and printable bills
- Inventory and recipes (`/inventory`, `/inventory/recipe/[id]`) with stock units (`kg`, `gm`, `ltr`, `ml`, `pcs`), low-stock alerts, menu-item recipes, and automatic stock deduction when a bill is created
- Sales reports (`/reports`) for paid bills with IST (`Asia/Kolkata`) date filtering, total sales and bill count, daily sales table, payment mode breakdown, and top 10 selling items
- Row Level Security (RLS) enabled on all 14 Supabase tables, plus an auth proxy (`src/proxy.ts`) that keeps website pages public while redirecting unauthenticated POS requests to `/login`

## Roles: Admin vs Cashier

### Admin
- Full access to all POS features
- Add, edit, and delete menu categories and menu items
- Add, edit, and delete tables
- Update the GST rate
- Manage inventory stock items and menu-item recipes (`/inventory`, `/inventory/recipe/[id]`)
- View sales reports (`/reports`)
- Take orders, send KOTs, mark KOTs ready, and create/print bills

### Cashier
- Log in to the POS dashboard (`/dashboard`)
- View the menu (read-only) and tables
- Create, update, and clear table orders
- Send KOTs to the kitchen, view the kitchen screen, mark KOTs ready, and print KOTs
- Create, view, and print bills with discounts and Cash/UPI/Card payment mode
- Cannot add/edit/delete menu items or categories, manage tables, or change the GST rate
- Cannot access `/inventory` or `/reports` (redirected to `/dashboard`)

## Tech Stack
- **Framework:** Next.js 16 (App Router)
- **UI:** React 19, Tailwind CSS 4
- **Language:** TypeScript 5
- **Backend & Database:** Supabase (Auth, PostgreSQL, Row Level Security, Realtime) via `@supabase/supabase-js` and `@supabase/ssr`
- **Deployment:** Vercel

## Folder Structure
```text
.
├── src/
│   ├── app/
│   │   ├── (website)/         # Public website (/, /features, /pricing, /about, /contact, /book-demo)
│   │   ├── login/             # Staff login
│   │   ├── dashboard/         # Post-login home and logout action
│   │   ├── menu/              # Menu categories and items
│   │   ├── tables/            # Table list and order screen (/tables/[id])
│   │   ├── kitchen/           # Live kitchen display screen
│   │   ├── kots/[id]/         # Printable KOT view
│   │   ├── billing/           # GST settings, saved bills, and bill creation (/billing/[orderId])
│   │   ├── bills/[id]/        # Printable bill view
│   │   ├── inventory/         # Stock items and recipes (/inventory/recipe/[id])
│   │   └── reports/           # Admin sales reports
│   ├── components/            # Shared POS shell, brand, and website components
│   ├── lib/                   # Auth helper and Supabase server/proxy clients
│   └── proxy.ts               # Auth session refresh and route protection
├── supabase/
│   ├── migrations/            # Core POS SQL migrations (profiles, menu, tables/orders, billing, kot)
│   ├── reports.sql            # Sales report database function
│   ├── inventory.sql          # Inventory/recipes tables and stock-deducting create_bill()
│   └── website.sql            # Public demo_requests table
├── .env.local.example         # Template for required environment variables
└── package.json
```

## Local Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/Ashesh-kesarwani/BABA_KA_DHABA.git
   cd BABA_KA_DHABA
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create your local environment file from the template:
   ```bash
   cp .env.local.example .env.local
   ```
   Open `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from **Supabase Dashboard -> Project Settings -> API Keys**. Do not commit `.env.local`.

4. Start the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

## Supabase Setup

### 1. Run SQL Files in Order
Open **Supabase Dashboard -> SQL Editor** and run these files one by one in this exact order:

1. `supabase/migrations/20261229000000_profiles.sql`
2. `supabase/migrations/20261229010000_menu.sql`
3. `supabase/migrations/20261229020000_tables_orders.sql`
4. `supabase/migrations/20261229030000_billing.sql`
5. `supabase/migrations/20261229040000_kot.sql`
6. `supabase/reports.sql`
7. `supabase/inventory.sql` *(must run after billing because it updates `create_bill()` to deduct stock)*
8. `supabase/website.sql` *(standalone table for public `/book-demo` submissions)*

### 2. Create the First Admin User
1. Go to **Supabase Dashboard -> Authentication -> Users** and create a new user account. Every new user gets the `cashier` role automatically.
2. Copy that user's **User UID** from the Users list.
3. Run this query in **SQL Editor** (replace the placeholder with the copied User UID):
   ```sql
   update public.profiles
   set role = 'admin'
   where id = '<user-uid-from-auth-users>';
   ```

## Vercel Deployment
1. Open [vercel.com](https://vercel.com), click **Add New -> Project**, and import the GitHub repository (`Ashesh-kesarwani/BABA_KA_DHABA`).
2. Keep the default **Next.js** framework preset and set the production branch to `main`.
3. Under **Environment Variables**, add the same two variables from `.env.local.example` using your Supabase project values:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
4. Click **Deploy**.
5. After deployment finishes, open **Supabase Dashboard -> Authentication -> URL Configuration** and add your Vercel URL to **Site URL** and **Redirect URLs**.

## Live Demo
Coming soon

## Limitations
- No Zomato or Swiggy integration
- No real payment gateway integration (payment mode is recorded manually as Cash, UPI, or Card)
- No offline billing
- No multi-outlet support
