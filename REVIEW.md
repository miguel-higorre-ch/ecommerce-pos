# StoreOps Project Review

## Implementation update — fiscal foundation sprint (2026-12-10)

The schema gaps identified below have been closed by migrations `20261210000001`–`20261210000005`:

- **CPP móvil locked:** `numeric(18,6)` costs, 6-decimal weighted-average recalculation, and a kardex that stores `unit_cost`, `total_cost` and `balance_cost` on every movement.
- **Fiscal decoupling:** `store_settings` singleton with locked `metodo_valuacion_inventario = CPP_MOVIL`, `billing_mode` (`INTERNAL_ONLY` default / `SIAT`), IVA rate and default receipt type.
- **Sales/purchases:** fiscal amounts and `tipo_comprobante` snapshotted on `sales`; per-line tax snapshot on `sale_items`; `con_factura` and supplier invoice fields on goods receipts; `customers` and append-only `audit_logs`.
- **SIAT schema ready:** `siat_settings`, `siat_cufd`, `siat_catalog_mappings`, `siat_invoices`, `siat_contingency_events`, `siat_daily_reports`, with RLS.
- **Billing guard:** `post_sale` refuses to run when `billing_mode = SIAT` until the emission adapter is installed, preventing silent non-fiscal receipts.
- **Cash reconciliation:** `post_sale` links the sale to the cashier's open `cash_sessions` row and writes the net cash-drawer movement (`SALE`/`REFUND`, tendered minus change). The fiscal rewrite initially dropped this; the new cash E2E test caught the regression and it was fixed.
- **UI:** opening stock accepts a 6-decimal unit cost; inventory shows CPP and per-movement costs.

Verified locally with `supabase db reset` plus RPC smoke tests: internal sale, idempotency, CPP after purchase, kardex costs, opening-stock cost, SIAT-mode guard, settings audit, and cashier/admin RLS boundaries.

**Still pending:** SIAT emission adapter (CUF/CUFD lifecycle, API calls, contingency, daily report, annulment — Phase 8), purchase fiscal capture in the UI/RPCs, broader integration/RLS test automation, and cost-column visibility hardening for cashiers.

**E2E suite:** `e2e/global-setup.ts` provisions an admin and a cashier account and tops up seeded stock through the audited RPC. Specs cover login, a full cash sale to receipt, CPP/kardex display, cash open → sale → manual movement → balanced close, and stock count confirmation with its adjustment.

---

## Overview

**StoreOps** is a full-stack inventory and point-of-sale management system for a hardware store (ferretería). It's a monorepo built with npm workspaces, using React 19 + Vite on the frontend and Supabase (PostgreSQL + Auth) on the backend.

---

## Architecture

### Monorepo Structure

```
store-ops/
├── apps/web/          # Frontend React application
├── packages/shared/   # Shared types: roles, permissions, money formatting
└── packages/validation# Zod validation schemas
```

### Key Technologies

- **React 19** with React Router 7
- **Vite** for build/dev server
- **Tailwind CSS v4** for styling
- **TanStack Query** for data fetching/ caching
- **Supabase** for backend (Auth + PostgREST + Realtime)
- **Zod** for schema validation
- **class-variance-authority** + **tailwind-merge** for component variants
- **React Hook Form** + **zodResolver** for form handling

---

## Packages

### `@storeops/shared`

Contains:

- **`ROLES`**: `['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_CLERK']`
- **`Role`** type and `ROLE_LABELS` i18n mapping
- **`CAPABILITIES`**: 50+ granular capabilities (e.g., `dashboard.sales`, `products.view`, `cash.openClose`, `admin.users`)
- **`PERMISSIONS`**: Role-capability matrix mapping each capability to allowed roles
- **`can(role, capability)`**: Check if a role has a capability
- **`assertCapability(role, capability)`**: Throw if insufficient permission
- **`formatCurrency(amount, currency, locale)`**: Money formatting (BOB default)
- **`formatQuantity(quantity, locale)`**: Quantity formatting

### `@storeops/validation`

Contains Zod schemas for:

- **Login**: email + password
- **Product**: SKU, name, barcode, description, category_id, brand_id, unit_id, cost_price, sale_price, minimum_stock, is_active
- **Category**: name (max 120 chars)
- **Brand**: name (max 120 chars)
- **Unit**: name, abbreviation, allows_fraction
- **Checkout**: idempotencyKey, items array, payments array, discountTotal, notes
- **Purchase Order**: supplier, reference, notes, items (no duplicate products)
- **Receiving**: idempotencyKey, supplierReference, notes, items (no duplicate lines)
- **Supplier**: name, contactName, phone, email, address, taxId, notes, isActive
- **Role**: enum of valid roles
- **Helpers**: `nonNegativeNumber`, `positiveQuantity`

---

## Database Schema (inferred from API queries)

Tables (via Supabase public schema):

| Table | Key Fields |
|---|---|
| `profiles` | id, user_id, role, is_active |
| `categories` | id, name |
| `brands` | id, name |
| `units_of_measure` | id, name, abbreviation, allows_fraction |
| `products` | id, sku, name, barcode, description, category_id, brand_id, unit_id, cost_price, sale_price, minimum_stock, is_active |
| `product_price_history` | id, product_id, old_price, new_price, changed_at |
| `cash_sessions` | id, opened_by, opening_float, status, opened_at, closed_at, counted_cash, variance, expected_cash, notes |
| `cash_movements` | id, session_id, movement_type, amount, reason, reference_type, reference_id, created_at |
| `suppliers` | id, name, contact_name, phone, email, address, tax_id, notes, is_active |
| `purchase_orders` | id, supplier_id, supplier_reference, notes, status, created_at |
| `purchase_order_items` | id, purchase_order_id, product_id, quantity_ordered, unit_cost |
| `goods_receipts` | id, purchase_order_id, received_at |
| `goods_receipt_items` | id, receipt_id, product_id, quantity, unit_cost |
| `sales` | id, receipt_number, cash_session_id, total, change_total, status, created_at |
| `sale_items` | id, sale_id, product_id, quantity, unit_price, total |
| `sale_payments` | id, sale_id, method, amount, reference |
| `inventory_balances` | product_id, quantity_on_hand, updated_at |
| `inventory_movements` | id, product_id, movement_type, delta, reason, created_at |
| `stock_counts` | id, created_at, status, notes |
| `stock_count_items` | id, count_id, product_id, counted_quantity |

Enums: `payment_method` (CASH, CARD, QR, TRANSFER), `cash_session_status` (OPEN, CLOSED), `po_status` (DRAFT, SUBMITTED, PARTIAL, RECEIVED, CANCELLED), `stock_count_status` (DRAFT, CONFIRMED, CANCELLED), `inventory_movement_type` (OPENING, PURCHASE, SALE, RETURN, DAMAGE, REVERSAL), `sale_status` (COMPLETED, VOIDED)

---

## Key Observations

### Strengths

1. **Good separation of concerns** - Clear separation between API, queries, types, and UI components in each feature folder.

2. **Granular permission system** - 50+ capabilities with a detailed role-capability matrix provides fine-grained access control.

3. **Zod-based validation** - All form data is validated on the frontend with Zod, and the schemas are shared with the validation package.

4. **TanStack Query integration** - Each feature has proper query keys, mutations with automatic invalidation, and stale-while-revalidate patterns.

5. **Money/quantity formatting** - Shared `formatCurrency` and `formatQuantity` functions using Intl.NumberFormat with Bolivian locale (es-BO).

6. **Supabase best practices** - Using `supabase.rpc()` for stored procedures, proper error handling, and auth-aware queries.

7. **Responsive layout** - AppLayout has both mobile and desktop navigation modes.

8. **Internationalization** - All strings extracted to `i18n.ts` with Spanish (es-BO) localization.

9. **Form handling** - react-hook-form with zodResolver for all form types.

### Potential Issues & Improvements

#### 1. **Environment Variables**

The `.env.example` only has Supabase URL/anon key. Missing environment variables may cause runtime errors:

```
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=
```

The code throws if these are missing (supabase.ts lines 6-9).

#### 2. **Type Safety: `supabase.from()` returns**

The code uses `supabase.from('table').select('*')` without TypeScript narrowing. The ` Database` type from `@storeops/shared` is imported but I need to verify the Supabase types are properly generated.

Looking at `packages/shared/src/database.types.ts` - this is generated by `supabase gen types typescript --local`. This should be run periodically when the schema changes.

#### 3. **Server-side rendering / API routes**

The web app has a `/api/sales` endpoint (referenced in `sales/api.ts` line 75) that handles POST requests in production:

```ts
const response = await fetch('/api/sales', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify(input),
})
```

This API route is not visible in the frontend code - it likely exists elsewhere or needs to be created. This is the server-side fallback for `postSale()`.

#### 4. **Stored Procedures Dependencies**

Many APIs call Supabase RPC functions:

- `open_cash_session`
- `close_cash_session`
- `record_cash_movement`
- `adjust_inventory_stock`
- `record_opening_stock`
- `create_stock_count`
- `save_stock_count_items`
- `confirm_stock_count`
- `create_purchase_order`
- `update_purchase_order`
- `submit_purchase_order`
- `cancel_purchase_order`
- `receive_purchase_order`

These RPC functions must exist in the Supabase database. If the Supabase project is freshly created, these need to be set up via SQL migrations.

#### 5. **No Server-Side Code**

The monorepo only has frontend code (`apps/web/`) and shared validation packages. There's no Express/Next.js/api routes directory within the frontend app itself (the `/api/sales` endpoint must be somewhere else, perhaps in a different project or the Supabase Edge Functions).

#### 6. **Product Update Schema Mismatch**

In `catalog/api.ts`:

```ts
export async function updateProduct(id: string, input: ProductUpdate): Promise<Product>
```

But `ProductUpdate` is typed as `Tables['products']['Update']` which comes from Supabase types. The validation schema `productSchema` from `@storeops/validation` has fields like `cost_price`, `sale_price`, etc. But the `ProductUpdate` Supabase type may have different optional fields. Need to verify consistency.

#### 7. **Cash Session Open/Close Logic**

- `openCashSession` calls `supabase.rpc('open_cash_session')` - RPC must exist
- `closeCashSession` calls `supabase.rpc('close_cash_session')` - RPC must exist
- The `expectedCash` utility function calculates expected cash by summing opening float + movements
- The variance is calculated as `counted - expected`

Potential bug: In `CashPage.tsx`, when closing a session:

```ts
const value = Number(countedCash)
if (countedCash.trim() === '' || Number.isNaN(value) || value < 0) {
  setCloseError(t('cash.actionError'))
  return
}
```

But `countedCash` is initialized as `''` (empty string), so `countedCash.trim() === ''` will be true on initial render, which is correct - it prevents closing without entering a value.

#### 8. **Inventory Count Workflow**

The stock count flow creates a count via `supabase.rpc('create_stock_count')`, then users count items via `saveStockCountItems`, then confirm via `confirmStockCount`. This is a good workflow, but the RPC functions must handle the DRAFT → CONFIRMED → adjusted state transitions properly.

#### 9. **No Error Boundaries**

The React app doesn't appear to have error boundaries. If any API call fails or throws, it may crash the UI. The try/catch blocks in components handle expected errors, but unexpected errors could propagate up.

#### 10. **`useProductInvalidation` corner case**

In `catalog/queries.ts`:

```ts
function useProductInvalidation(id?: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: catalogKeys.products })
    if (id) {
      void queryClient.invalidateQueries({ queryKey: catalogKeys.product(id) })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.priceHistory(id) })
    }
  }
}
```

When `id` is undefined (e.g., creating a new product), only the `catalogKeys.products` list is invalidated - the new product won't appear until the list refetches. This is fine for creation but worth noting.

#### 11. **Date handling simplicity**

Filters use ISO date strings:

```ts
if (filters.from) query = query.gte('opened_at', `${filters.from}T00:00:00`)
if (filters.to) query = query.lte('opened_at', `${filters.to}T23:59:59.999`)
```

This works but assumes the database column is comparable as a string (TIMESTAMP or TIMESTAMPTZ). Supabase/PostgreSQL handles this correctly with ISO format strings.

#### 12. **`productSchema` allows `category_id` and `brand_id` to be optional UUIDs**

```ts
category_id: optionalUuid,
brand_id: optionalUuid,
```

Where `optionalUuid` allows empty string, null, or valid UUID. This is correct for products that may not belong to a category/brand yet.

---

## Code Quality Assessment

### What's Working Well

| Area | Rating |
|---|---|
| Architecture/Structure | 9/10 |
| Type Safety | 8/10 |
| Validation | 9/10 |
| Query Management (TanStack Query) | 9/10 |
| UI Consistency | 8/10 |
| i18n/Localization | 8/10 |
| Permission System | 9/10 |
| Error Handling | 7/10 |

### Areas for Improvement

1. **Add API routes** - The `/api/sales` endpoint needs to be implemented or the project needs a server component.

2. **SQL migrations** - The RPC functions need to be documented/migrated.

3. **Database type generation** - Ensure `supabase gen types typescript --local` is in the CI/CD pipeline.

4. **Error boundaries** - Consider adding React error boundaries for robustness.

5. **Testing** - Vitest is configured but I only saw a few test files. More component and integration tests would be valuable.

6. **Type imports** - `productSchema` from `@storeops/validation` is separate from `ProductInput` typed via Supabase DB types. Ensure they stay in sync.

---

## Recommendations

1. **Implement the `/api/sales` endpoint** - This is the server-side handler for `postSale()` in production.

2. **Set up Supabase SQL migrations** - Document and version the RPC functions and any DB changes.

3. **Add CI/CD pipeline** - Include `typecheck`, `lint`, and `test` scripts (already in package.json).

4. **Generate database types** - Run `supabase gen types typescript --local > packages/shared/src/database.types.ts` as part of setup.

5. **Add unit tests** for the validation schemas and utility functions.

6. **Add React error boundaries** at the layout level to catch unexpected errors.

7. **Document the RPC functions** - Create a README or SQL file listing all required stored procedures.

8. **Consider adding a `supabase` script in package.json** to run migrations or start the Supabase emulator.
