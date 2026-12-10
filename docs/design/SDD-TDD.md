# System Design Document / Technical Design Document

## 1. Architecture
Use a modular monolith with a React SPA hosted on **AWS Amplify Hosting** and server-side transactional endpoints implemented as **AWS Lambda functions behind API Gateway**. PostgreSQL is the source of truth. Avoid business-critical transaction logic implemented only in the browser.

### Logical components
- Presentation: React pages, feature components, form validation, client state.
- Application/API: authenticated endpoints, authorization, DTO validation, use-case orchestration (Lambda + API Gateway).
- Domain: product, sale, inventory, purchase, cash session, reporting rules.
- Persistence: Supabase PostgreSQL, migrations, constraints, indexes.
- Identity: Supabase Auth; application roles/permissions.
- File storage: Amazon S3 private bucket for product images and documents.
- Observability: structured server logs in Amazon CloudWatch, audit events, error monitoring selected during implementation.

## 2. Technology decisions
- React + TypeScript + Vite
- Tailwind CSS + shadcn/ui
- TanStack Query for server state (recommended)
- React Hook Form + Zod for forms and validation
- Supabase PostgreSQL/Auth
- Local Supabase stack (Supabase CLI + Docker) for development: schema, migrations, RLS policies, seeds, and transactional SQL must be applied and validated locally before any remote environment
- AWS Amplify Hosting for the SPA (GitHub-connected builds, branch previews, CloudFront delivery)
- AWS Lambda + API Gateway (HTTP API) for privileged transaction logic, deployed as infrastructure as code (AWS SAM)
- Amazon S3 for files (private bucket, pre-signed URLs); deferred until image upload is implemented
- Vitest for unit/component tests
- Playwright for end-to-end tests
- GitHub Actions for CI and API deployment; Amplify for frontend preview deployments

## 3. Monorepo
Initial setup may use npm workspaces. Avoid adding unnecessary packages until a concrete need exists.

Suggested folders:
- `apps/web`: frontend
- `packages/shared`: shared types and constants
- `packages/validation`: schemas
- `supabase/migrations`: versioned SQL migrations
- `supabase/seed`: development seed data
- `docs`: approved project documentation

## 4. Database design

### Core entities
- `profiles`: auth user profile and active status
- `roles` / `user_roles`: roles and optional permissions
- `store_settings`: store configuration
- `categories`
- `brands`
- `units_of_measure`
- `products`
- `product_price_history` (recommended)
- `suppliers`
- `customers`
- `purchase_orders`
- `purchase_order_items`
- `goods_receipts`
- `goods_receipt_items`
- `sales`
- `sale_items`
- `sale_payments`
- `cash_registers`
- `cash_sessions`
- `cash_movements`
- `inventory_movements`
- `inventory_balances` (derived/cached balance; ledger remains authoritative)
- `stock_counts`
- `stock_count_items`
- `audit_logs`

### ERD (conceptual)
```mermaid
erDiagram
  PROFILES ||--o{ SALES : creates
  CUSTOMERS ||--o{ SALES : buys
  SALES ||--|{ SALE_ITEMS : contains
  PRODUCTS ||--o{ SALE_ITEMS : sold
  SALES ||--o{ SALE_PAYMENTS : paid_by
  PRODUCTS ||--o{ INVENTORY_MOVEMENTS : tracked
  SUPPLIERS ||--o{ PURCHASE_ORDERS : supplies
  PURCHASE_ORDERS ||--|{ PURCHASE_ORDER_ITEMS : contains
  PURCHASE_ORDERS ||--o{ GOODS_RECEIPTS : receives
  GOODS_RECEIPTS ||--|{ GOODS_RECEIPT_ITEMS : contains
  PRODUCTS ||--o{ GOODS_RECEIPT_ITEMS : received
  CASH_REGISTERS ||--o{ CASH_SESSIONS : has
  PROFILES ||--o{ CASH_SESSIONS : opens
  CASH_SESSIONS ||--o{ CASH_MOVEMENTS : records
  PROFILES ||--o{ AUDIT_LOGS : acts
```

### Data dictionary (key fields)
#### products
- `id`: UUID primary key
- `sku`: unique, required
- `barcode`: nullable unique
- `name`: required
- `description`: nullable
- `category_id`, `brand_id`: foreign keys
- `unit_id`: foreign key
- `cost_price`: decimal, nonnegative
- `sale_price`: decimal, nonnegative
- `minimum_stock`: decimal, nonnegative
- `is_active`: boolean
- `image_blob_url`: nullable (S3 object URL; column name retained for compatibility)
- `created_at`, `updated_at`

#### sales
- `id`: UUID
- `receipt_number`: unique human-readable identifier
- `status`: posted, cancelled, partially_returned, returned
- `customer_id`: nullable
- `cash_session_id`: nullable only if policy permits
- `subtotal`, `discount_total`, `total`: decimal
- `created_by`, `created_at`
- `cancelled_by`, `cancelled_at`, `cancellation_reason`

#### sale_items
- `id`, `sale_id`, `product_id`
- `product_name_snapshot`, `sku_snapshot`
- `quantity`, `unit_price`, `discount`, `line_total`
- cost snapshot (for margin analysis)
- Product snapshots preserve historical receipt accuracy.

#### sale_payments
- `id`, `sale_id`, `payment_method`, `amount`, `reference`, `created_at`

#### inventory_movements
- `id`, `product_id`, `movement_type`
- `quantity_delta` (signed decimal)
- `balance_before`, `balance_after`
- `reference_type`, `reference_id`
- `reason`, `created_by`, `created_at`
- `idempotency_key` where applicable

#### inventory_balances
- `product_id`, `quantity_on_hand`, `updated_at`
- maintained in same database transaction as movements; reconcile against ledger.

#### purchase_orders
- `id`, `supplier_id`, `order_number`, `status`
- `ordered_at`, `expected_at`, `created_by`, `notes`

#### purchase_order_items
- `id`, `purchase_order_id`, `product_id`, `quantity_ordered`, `quantity_received`, `unit_cost`

#### cash_sessions
- `id`, `register_id`, `opened_by`, `opened_at`, `opening_amount`
- `closed_by`, `closed_at`, `expected_cash`, `counted_cash`, `difference`, `status`

#### audit_logs
- `id`, `actor_id`, `action`, `entity_type`, `entity_id`, `reason`, `metadata`, `created_at`
- Metadata must not contain passwords, tokens, or unnecessary personal information.

## 5. Database rules and transaction safety
- Use decimal/numeric database types for currency and quantities.
- Foreign keys and unique constraints protect relationships.
- Posting a sale uses one transaction:
  1. Validate authorization and cash session.
  2. Validate active products, prices, quantities, stock.
  3. Lock affected balance rows or use safe atomic updates.
  4. Create sale and sale lines with snapshots.
  5. Create payment rows.
  6. Create inventory movements and update balances.
  7. Create cash movement where payment is cash.
  8. Create audit event.
  9. Commit.
- A retry must not create duplicate sales; use idempotency key and unique constraint.
- Purchase receipt posting similarly creates receipt, stock movements, balance updates, and audit records atomically.
- Cancellation/refund uses reversal records and never deletes the original posting.
- A periodic reconciliation query compares inventory balance with movement ledger.

## 6. Security
- HTTPS only.
- Supabase Auth for identity.
- Least-privilege role policies.
- RLS on all exposed tables.
- Privileged service key only on server; never expose it to browser.
- Validate inputs server-side using schema validation.
- Enforce permissions in server endpoints and database policies.
- Rate-limit login and sensitive endpoints as feasible.
- Restrict upload type, size, and authorization; S3 objects stay private and are served through time-limited pre-signed URLs.
- Audit privileged operations.
- Secrets stored in AWS Amplify environment variables (public build-time values only), AWS Secrets Manager/SSM Parameter Store (Lambda), and Supabase secret configuration — never in the repository.
- Avoid logging personal data and credentials.
- Use separate development, preview, and production environments.
- Review dependency updates and security advisories.

## 7. API/interface design
API endpoints should use authenticated requests and consistent error responses. Suggested routes:
- `GET /api/products?search=&category=&status=`
- `POST /api/products`
- `PATCH /api/products/:id`
- `GET /api/inventory/products/:id/movements`
- `POST /api/inventory/adjustments`
- `POST /api/sales` (transactional posting)
- `GET /api/sales/:id`
- `POST /api/sales/:id/cancel`
- `POST /api/sales/:id/returns`
- `POST /api/cash-sessions`
- `POST /api/cash-sessions/:id/close`
- `POST /api/purchases`
- `POST /api/purchases/:id/receive`
- `GET /api/reports/sales`
- `GET /api/reports/inventory`

Simple CRUD uses direct supabase-js calls with RLS and validation. Transactional business operations (sale posting, receiving, cash close) are implemented as server-controlled **AWS Lambda functions behind API Gateway** and reached through the Amplify Hosting `/api/*` rewrite. The browser never holds AWS credentials or the Supabase service-role key.

## 8. UI design
- Desktop-first dashboard and POS, responsive tablet/mobile.
- Navigation sidebar: Dashboard, POS, Products, Inventory, Purchases, Customers, Suppliers, Cash, Reports, Users, Settings.
- POS layout: product search on top/left, cart visible, totals and payment action prominent.
- Use confirmation dialogs for destructive/irreversible actions.
- Provide empty, loading, error, and success states.
- All user-facing UI text, messages, and receipts must be in Spanish (mandatory for MVP); code identifiers and documentation may remain in English. i18n scaffolding is optional and must not delay shipping.

## 9. Non-functional and operational
- Database indexes on SKU, barcode, product name search, dates, foreign keys, receipt number.
- Paginate product and report queries.
- Do not download entire product table for each search.
- Monitor Amplify Hosting, API Gateway, Lambda, and Supabase quota and usage.
- Document free-plan limitations and paid upgrade triggers (Amplify build minutes, Lambda/API Gateway requests, Supabase compute/storage).
- Configure CloudWatch alarms for Lambda errors, API 5xx rate, and throttling.
- Validate every migration and RLS change against a local Supabase instance before deploying to a remote (preview or production) Supabase project.
- Backup/export and restore verification must be defined before production.

## 10. Architecture decision records
- ADR-001: Internal-first app; customer portal deferred.
- ADR-002: PostgreSQL as structured database; Amazon S3 is file storage.
- ADR-003: Modular monolith; no microservices for MVP.
- ADR-004: Immutable posted transactions; correction via reversal.
- ADR-005: Cloud-first; offline POS out of MVP.
- ADR-012: AWS Amplify Hosting for the SPA; API Gateway + Lambda for transactions.
