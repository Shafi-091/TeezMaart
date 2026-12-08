# T SMART — Backend Package (Supabase PostgreSQL + RLS + RPCs + Edge Function)

Database schema, multi-tenant Row Level Security (RLS), transactional PL/pgSQL RPCs, Storage policies, and Deno Edge Function controller for **T SMART**.

---

## Directory Structure

```text
backend/
├── package.json                                              # Supabase CLI dev scripts
├── .env.example                                              # Environment variable template (no secrets)
├── README.md                                                 # Setup & deployment guide
└── supabase/
    ├── config.toml                                           # Supabase local/project CLI configuration
    ├── schema_complete.sql                                   # Single consolidated 1-step SQL deployment file
    ├── verify_schema.sql                                     # Schema, FK, RLS, and RPC verification query
    ├── migrations/
    │   ├── 202612070001_initial_schema.sql                   # 10 core tables + composite (id, shop_id) FKs
    │   ├── 202612070002_rls_policies.sql                     # Multi-tenant RLS & owner/cashier role checks
    │   ├── 202612070003_auth_and_pos_rpcs.sql                # Shop registration & initial POS/stock RPCs
    │   ├── 202612070004_product_and_stock_enhancements.sql   # Product images, MRP, variant alerts, Storage bucket
    │   ├── 202612070005_pos_enhancements.sql                 # Idempotent bills, negative-stock toggle, invoice seq
    │   ├── 202612070006_business_modules_enhancements.sql    # Customer address, expense categories, cancel_sale
    │   ├── 202612070007_settings_and_returns.sql             # Tax modes, partial/full returns, unique phone index
    │   └── 202612080001_cleanup_rpc_overloads.sql            # Drops superseded RPC overloads cleanly
    └── functions/
        └── manage-staff/
            ├── deno.json                                     # Deno imports for Supabase Edge Runtime
            └── index.ts                                      # Owner-only API route to create/toggle cashiers
```

---

## Architecture Summary

### Core Data Models (Strictly 10 Tables)
1. `shops` — Shop profile, owner reference, and shop logo URL.
2. `users` — Staff members linked to `auth.users` and scoped to `shop_id` with `owner` or `cashier` role.
3. `shop_settings` — Currency, invoice prefix/sequence, receipt format (`58mm`/`80mm`/`a4`), GST rate/mode (`cgst_sgst`/`igst`), tax-inclusive toggle, negative-stock toggle, custom sizes/colors.
4. `products` — Base T-shirt styles, category, description, image URL, and `is_active` archive flag.
5. `product_variants` — Size × Color combinations maintaining independent SKU, cost, selling price, optional MRP, `stock_qty`, and low-stock alert threshold.
6. `customers` — Shopper records with partial unique mobile index per shop (`idx_customers_shop_unique_phone`).
7. `sales` — Invoices with sequential numbering, `client_bill_key` idempotency, payment method (`UPI`, `Cash`, `Card`), status (`Paid`, `Returned`, `Cancelled`, `Refunded`), and owner cancellation audit metadata.
8. `sale_items` — Line items including `returned_qty` tracking for partial/full returns.
9. `expenses` — Owner-only expense entries (`Rent`, `Electricity`, `Transport`, `Packaging`, `Other expenses`, etc.).
10. `stock_movements` — Full audit trail (`Opening Stock`, `Stock In`, `Stock Out`, `Damaged`, `Adjustment`, `Sale`, `Return`, `Cancel`).

### Transactional RPCs (`SECURITY DEFINER`)
- `register_shop_owner(p_shop_name, p_full_name)` — Initializes shop, owner profile, default settings, and Walk-in customer.
- `upsert_product_with_variants(...)` — Atomic product + Color×Size variant matrix upsert and opening stock logging.
- `delete_or_archive_product(p_product_id, p_archive_only)` — Deletes unused products or archives products linked to past sales.
- `adjust_variant_stock(p_variant_id, p_movement_type, p_quantity, p_reason)` — Owner-only stock additions, reductions, damaged logging, and exact physical adjustments.
- `create_pos_sale(...)` — Atomic checkout with idempotency check, variant row locking (`FOR UPDATE`), authoritative price/tax calculation, stock validation/deduction, and movement logging.
- `process_sale_return(p_sale_id, p_reason, p_items)` — Restores returned quantities (full or per-item) into variant stock and logs `Return` movements.
- `cancel_sale(p_sale_id, p_reason)` — Owner-only bill cancellation that restores stock and logs audit trail.

### Edge Function Controller (`manage-staff`)
- Path: `/functions/v1/manage-staff`
- Verifies caller JWT and confirms `role = 'owner'` in `public.users`.
- Actions:
  - `create_cashier`: Provisions an Auth user + `public.users` row locked to caller's `shop_id`.
  - `toggle_active`: Enables or disables staff login inside caller's `shop_id`.

---

## Deployment Instructions

### Option 1: 1-Click SQL Editor Setup (Fastest)
1. Create a free or paid project in [Supabase](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the entire contents of `supabase/schema_complete.sql`, and click **Run**.
3. Open another query, paste `supabase/verify_schema.sql`, and run it to confirm:
   - Exactly **10 tables** exist in `public` with `rls_enabled = true`.
   - All foreign keys, RLS policies, and RPC functions are active.
4. *(Optional)* To allow shop owners to add Cashier accounts directly from Settings, deploy the Edge Function using Supabase CLI:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase functions deploy manage-staff
   ```
   > Supabase automatically injects `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into deployed Edge Functions.

### Option 2: Supabase CLI Ordered Migrations
```bash
npm install
npx supabase login
npx supabase link --project-ref <your-project-ref>
npm run db:push
npm run functions:deploy
```

### Option 3: Local Supabase Development (Requires Docker + Supabase CLI)
```bash
cp .env.example .env
npm install
npm start
npm run db:reset
npm run functions:serve
```

After backend setup, copy your project's **Project URL** and **Anon Public Key** (from **Project Settings → API**) to connect the **Frontend** package (`frontend.zip`).
