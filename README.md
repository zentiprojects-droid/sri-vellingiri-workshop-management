# Sri Vellingiri Workshop — Borewell Business Management & Operations System

**Developed by:** ZENTIVO DIGITAL  
**Stack:** HTML5, CSS3, Vanilla JavaScript (Modular Namespace Architecture), Chart.js, HTML5 Canvas, LocalStorage

---

## 1. Project Folder Structure

```text
sri-vellingiri-works/
├── index.html                  # Main SPA shell (fixed sidebar, header, modal, toast, print root)
├── assets/
│   ├── icons/
│   │   └── favicon.svg         # Workshop brand icon
│   └── images/                 # Optional local images
├── css/
│   ├── style.css               # Design tokens, typography, sidebar, header, print CSS
│   ├── components.css          # Cards, tables, forms, modals, badges, alerts, print sheets
│   ├── dashboard.css           # KPI grid, Chart.js containers, activity feeds, borewell canvas
│   └── responsive.css          # Desktop, tablet, and mobile drawer breakpoints
├── js/
│   ├── storage.js              # LocalStorage persistence, demo separation, JSON backup/restore
│   ├── calculations.js         # Centralized financial & operational calculation engine
│   ├── ui.js                   # Modals, confirmations, toasts, icons, CSV export, print helper
│   ├── dashboard.js            # 10 live KPIs, 5 Chart.js charts, date filters, 5 activity feeds
│   ├── customers.js            # Customer directory, profile, work & payment history, balances
│   ├── borewell-jobs.js        # Drilling jobs, depth rate calc, Canvas strata profile, materials & profit
│   ├── site-management.js      # Multi-site tracking, inspection notes, optional GPS coordinates
│   ├── inventory.js            # 9 pipe/material categories, Stock In/Out, negative-stock guard, logs
│   ├── equipment.js            # Rig & machinery register, service reminders, repair logs, job usage
│   ├── suppliers.js            # Supplier directory, stock purchase ledger, outstanding payables
│   ├── income.js               # Customer advances, partial/final receipts, direct sales
│   ├── expenses.js             # Fuel, labour, transport, purchases, maintenance & receipt refs
│   ├── quotations.js           # Estimates, optional tax, print/PDF, Convert-to-Job workflow
│   ├── invoices.js             # Billing, dynamic payment tracking (no double-counting), print/PDF
│   ├── reports.js              # 12 business & financial reports with date filter, CSV & print
│   ├── settings.js             # Workshop config, logo upload, tax/prefix defaults, JSON backup/reset
│   └── app.js                  # Router, global search, notification bell, quick actions
└── README.md
```

---

## 2. Setup Instructions

1. **Direct Browser Usage (No Build Step Required):**
   - Open `index.html` directly in any modern browser (Chrome, Edge, Firefox, Safari), **or**
   - Serve the folder with any static server (e.g. VS Code Live Server, `npx serve .`, or `python -m http.server 8080`).
2. **Internet Connection Note:**
   - Chart.js (`4.4.7`) and Google Fonts (`Inter`) load via CDN. All CRUD operations, calculations, tables, modals, and LocalStorage persistence also continue working offline.
3. **Demo Data vs. Live Operations:**
   - On first launch, pre-loaded sample records (`isDemo: true`) are included so you can explore dashboards, charts, jobs, inventory, and reports immediately.
   - Click **Clear Demo Data** (from the Dashboard banner, Profile menu, or **Settings**) when ready to begin live Sri Vellingiri Workshop operations.

---

## 3. Modules Overview

| Module | Purpose |
| :--- | :--- |
| **Dashboard** | Live KPIs (10 metrics), 5 Chart.js charts, date-range filters, and 5 operational activity panels. |
| **Customers** | Auto-ID client database with work history, payment history, linked sites, and outstanding balance. |
| **Borewell Jobs** | Core operations: depth × rate calculator, rig assignment, HTML5 Canvas strata/depth profile, inventory material deduction, job expenses, multiple payments, and job profit. |
| **Site Management** | Multiple sites per customer with borewell point details, inspection notes, and optional GPS coordinates. |
| **Pipe Inventory** | 9 borewell material categories, Stock In/Out, low-stock alerts, movement logs, and strict negative-stock prevention (unless authorized adjustment). |
| **Tools & Machinery** | Drilling rigs, compressors, DTH bits, service due reminders, maintenance logs (linked to Expenses), and job usage history. |
| **Suppliers** | Supplier directory, stock-in purchase totals, payments made, and outstanding payables. |
| **Income** | Tracks advances, partial payments, final invoice settlements, and direct pipe sales across Cash/UPI/Bank. |
| **Expenses** | Categorized operational expenses (Fuel, Labour, Transport, Pipe Purchases, Maintenance, etc.) linked optionally to jobs, suppliers, or equipment. |
| **Quotations** | Itemized drilling & pipe quotes with optional tax, print/PDF export, and one-click conversion into a Borewell Job. |
| **Invoices** | Print/PDF invoices auto-populated from jobs, tracking actual recorded payments and automatically linking job advances without duplication. |
| **Reports** | 12 dynamic reports (Daily, Weekly, Monthly, Yearly, Customer, Job, Pipe Stock, Income, Expense, P&L, Pending Payments, Supplier Purchases) with CSV export & print. |
| **Settings** | Editable business contact info, logo upload, drilling rate/tax/prefix defaults, JSON export/import validation, and reset controls. |

---

## 4. Financial Calculation Rules

- **Drilling Cost:** `max(0, Final Depth - Starting Depth) × Rate per Foot`
- **Job Revenue:** `Drilling Cost + Materials Billed + Additional Charges - Discount`
- **Job Expenses:** `Materials Cost (Purchase Price × Qty) + Logged Job Expenses (Fuel, Labour, Transport, etc.)`
- **Job Profit:** `Job Revenue - Job Expenses`
- **Business Net Profit:** `Total Recorded Income - Total Recorded Expenses`
- **Invoice Paid & Balance:** Only actual recorded `Income` transactions linked to the invoice reduce `Remaining Balance`. Generating an invoice never inflates `Income` until payment is recorded. Unlinked advance payments on a job are automatically linked (not duplicated) when generating an invoice for that job.

---

## 5. Known Limitations & Future Cloud Roadmap

- **Single-Browser LocalStorage:** Data is stored in the active browser's `localStorage` (`svw_erp_database_v1`). Clearing browser site data without a JSON backup will erase local records.
- **Authentication:** The current Profile switcher is a local UI label only. Real multi-user login, role-based permissions (Owner / Admin / Workshop Staff), and cloud sync are designed to plug into `SVW.Storage` via **Supabase Auth + PostgreSQL + Row Level Security (RLS)** in Phase 2.
