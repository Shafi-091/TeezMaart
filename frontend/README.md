# T SMART — Frontend Package

Modern, lightweight SaaS frontend for **T SMART** (T-shirt shop billing, POS, inventory, customers, expenses, and reports).
Built as a **zero-build static web application** (HTML5 + CSS3 + modular vanilla JavaScript) with pre-bundled local dependencies in `vendor/`.

---

## Directory Structure

```text
frontend/
├── index.html                    # App shell, dark navy sidebar, topbar, modals, script bootstrap
├── package.json                  # Dependencies & local serving scripts
├── netlify.toml                  # Netlify security headers & static publish config
├── vercel.json                   # Vercel security headers config
├── .env.example                  # Reference Supabase client config variables
├── styles/
│   ├── tokens.css                # Design system tokens (colors, shadows, spacing, typography)
│   ├── layout.css                # Sidebar shell, topbar, auth-mode layout, mobile drawer
│   └── components.css            # Tables, forms, variant matrix, POS layout, 58mm/80mm/A4 invoices
├── vendor/
│   ├── lucide.min.js             # Local Lucide icons UMD bundle
│   └── supabase.min.js           # Local @supabase/supabase-js UMD client
└── src/
    ├── config.js                 # Optional pre-configured SUPABASE_URL & SUPABASE_ANON_KEY
    ├── app.js                    # Hash router, protected routes, owner/cashier role guards
    ├── data/
    │   └── mockData.js           # Reactive state container & shared formatting/CSV/toast utils
    ├── services/
    │   ├── supabaseClient.js     # Reads window.TSMART_ENV or localStorage connection settings
    │   ├── authService.js        # Login, Shop Owner signup, logout, password reset, session sync
    │   └── shopApi.js            # Supabase queries, Storage uploads, and transactional RPC callers
    ├── components/
    │   ├── icons.js              # Lucide icon refresh helper
    │   ├── FormControls.js       # Reusable inputs, selects, toggles, accessible modal manager
    │   ├── SearchFilterBar.js    # Search + multi-filter + reset toolbar
    │   ├── DataTable.js          # Sortable, paginated reusable table component
    │   ├── InvoicePrint.js       # 58mm thermal, 80mm thermal, and A4 invoice preview + print/PDF
    │   └── Layout.js             # Role-filtered sidebar, collapse toggle, notifications, profile menu
    └── pages/
        ├── AuthPages.js          # Sign In, Create Shop Account, Connect DB, Forgot/Reset Password
        ├── DashboardPage.js      # Live KPIs, recent sales, low-stock variants, recent expenses
        ├── BillingPosPage.js     # Two-panel POS, Color x Size picker, shortcuts, Hold/Resume
        ├── SalesHistoryPage.js   # Filters, invoice viewer, item returns, owner bill cancellation
        ├── ProductsPage.js       # T-shirt catalog, Color x Size variant matrix, image upload, archive
        ├── StockManagementPage.js# Stock In/Out/Damaged/Adjustment, low-stock alerts, audit log
        ├── CustomersPage.js      # Add/edit/search customers, purchase totals & order history
        ├── ExpensesPage.js       # Categories (Rent, Electricity, Transport, Packaging, Other), filters
        ├── ReportsPage.js        # Computed P&L, payment breakdown, top sellers, CSV export, print
        └── SettingsPage.js       # Shop Profile (logo), Billing, Tax/GST, Inventory, Staff, My Profile
```

---

## Prerequisites

- Deploy the **T SMART Backend** (`backend.zip`) first to obtain your **Supabase Project URL** and **Supabase Anon Public Key**.
- No Node build step is required (`vendor/lucide.min.js` and `vendor/supabase.min.js` are bundled locally). Node.js (`>= 18`) is only needed if you want to run `npm install && npm start` locally.

---

## Configuration (Choose Either Option)

- **Option A — Configure in Browser (Recommended for zero-edit deploy):**
  Open the running app, click **Connect DB** on the Sign In screen, and paste your **Supabase Project URL** and **Anon Public Key**.
- **Option B — Pre-configure for All Staff (`src/config.js`):**
  Edit `src/config.js` before deploying:
  ```js
  window.TSMART_ENV = {
    SUPABASE_URL: 'https://your-project-ref.supabase.co',
    SUPABASE_ANON_KEY: 'your-public-anon-key'
  };
  ```
  > **Security Warning:** Only use your **public Anon Key** on the frontend. Never put `service_role` keys in frontend files.

---

## Running Locally

### Option 1: Using npm (`serve`)
```bash
npm install
npm start
# Opens at http://localhost:4173
```

### Option 2: Any Static File Server (Zero npm install)
```bash
# Python 3
python -m http.server 4173
```

---

## Deploying to Production

Because the frontend uses hash routing (`#/login`, `#/dashboard`, `#/billing`, etc.) and pre-bundled vendor scripts, deploy the `frontend/` directory directly:

- **Netlify:** Drag and drop the `frontend/` folder into **Netlify Drop**, or connect repo with Publish Directory `.` (`netlify.toml` is included).
- **Vercel:** Run `vercel --prod` inside `frontend/` or import with Framework Preset **Other** and Output Directory `.` (`vercel.json` is included).
- **Cloudflare Pages / GitHub Pages / Nginx / S3:** Upload the contents of `frontend/` as the web root.

After deploying, add your production URL (e.g. `https://your-app.netlify.app/**`) to **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs** so password recovery emails redirect back to `#/reset-password`.
