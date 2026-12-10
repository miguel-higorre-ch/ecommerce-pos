# ERD and Migration Plan

**Status:** Phase 0 deliverable
**Source:** SDD-TDD.md §4–§5; SRS FR/BR; FDD workflows
**Decisions applied:** weighted average costing; split payments; AWS Lambda/API Gateway for transactions; hybrid CRUD (supabase-js + RLS); AWS Amplify Hosting for the SPA.

## 1. Conceptual ERD

```mermaid
erDiagram
  PROFILES ||--o{ SALES : creates
  CUSTOMERS ||--o{ SALES : buys
  SALES ||--|{ SALE_ITEMS : contains
  SALES ||--o{ SALE_PAYMENTS : paid_by
  PRODUCTS ||--o{ SALE_ITEMS : sold
  PRODUCTS ||--o{ INVENTORY_MOVEMENTS : tracked
  PRODUCTS ||--|| INVENTORY_BALANCES : has
  CATEGORIES ||--o{ PRODUCTS : groups
  BRANDS ||--o{ PRODUCTS : brands
  UNITS_OF_MEASURE ||--o{ PRODUCTS : measured_in
  PRODUCTS ||--o{ PRODUCT_PRICE_HISTORY : records
  SUPPLIERS ||--o{ PRODUCTS : supplies
  SUPPLIERS ||--o{ PURCHASE_ORDERS : supplies
  PURCHASE_ORDERS ||--|{ PURCHASE_ORDER_ITEMS : contains
  PURCHASE_ORDERS ||--o{ GOODS_RECEIPTS : receives
  GOODS_RECEIPTS ||--|{ GOODS_RECEIPT_ITEMS : contains
  PRODUCTS ||--o{ GOODS_RECEIPT_ITEMS : received
  CASH_REGISTERS ||--o{ CASH_SESSIONS : has
  PROFILES ||--o{ CASH_SESSIONS : opens
  CASH_SESSIONS ||--o{ CASH_MOVEMENTS : records
  CASH_SESSIONS ||--o{ SALES : contains
  STOCK_COUNTS ||--|{ STOCK_COUNT_ITEMS : contains
  PRODUCTS ||--o{ STOCK_COUNT_ITEMS : counted
  PROFILES ||--o{ AUDIT_LOGS : acts
  SALES ||--o| SIAT_INVOICES : bills
  SIAT_CUFD ||--o{ SIAT_INVOICES : authorizes
  SIAT_CUFD ||--o{ SIAT_DAILY_REPORTS : reports
  SIAT_CATALOG_MAPPINGS }o--|| PRODUCTS : maps
  PROFILES ||--o{ SIAT_CONTINGENCY_EVENTS : registers
```

## 2. Entity notes and key rules

- **profiles** links 1:1 to `auth.users.id`. Stores name, email, role, active, last_login. Roles: `ADMIN`, `MANAGER`, `CASHIER`, `INVENTORY_CLERK`.
- **products**: `sku` unique + required; `barcode` unique when present; `cost_price` numeric(18,6) non-negative; `sale_price` numeric(12,2); `iva_rate` numeric(5,4) default 0.13; optional `sin_product_code`; `unit_id` FK; `minimum_stock` numeric; `is_active`. Fiscal totals live on sales/purchases, not on the catalog.
- **inventory_balances**: `product_id` PK/FK, `quantity_on_hand` numeric(12,3), `average_cost` numeric(18,6), `updated_at`. This is the cached balance; the ledger (`inventory_movements`) is authoritative. **Weighted average** is maintained here on every receiving.
- **inventory_movements**: append-only; `movement_type`, `quantity_delta` (signed), `balance_before`, `balance_after`, `unit_cost` numeric(18,6), `total_cost` numeric(18,2), `balance_cost` numeric(18,6), `reference_type`, `reference_id`, `reason`, `created_by`, `created_at`, optional `idempotency_key`.
- **sales / sale_items / sale_payments**: posted sales immutable. `sales` snapshots `billing_mode`, `tipo_comprobante`, `con_factura`, `monto_neto`, `monto_iva`, `monto_total` and optional `customer_id` plus customer document snapshots. When the cashier has an open session, the sale stores `cash_session_id` and posts a net `SALE`/`REFUND` row to `cash_movements` (cash tendered minus change). `sale_items` stores price, SKU/name snapshots, `cost_snapshot` numeric(18,6), `iva_rate`, fiscal line amounts and `sin_product_code` snapshot. Split payments = multiple `sale_payments` rows.
- **purchase_orders / purchase_order_items**: ordered vs received quantities; status `DRAFT`, `SUBMITTED`, `PARTIAL`, `RECEIVED`, `CANCELLED`; `con_factura` flag; unit costs numeric(18,6).
- **goods_receipts / goods_receipt_items**: one row per receiving event, supports partial receipts and prevents duplicate posting; `con_factura`, `supplier_invoice_number`, `monto_neto`, `monto_iva`, `monto_total`; unit costs numeric(18,6). Purchase line costs are net of IVA.
- **cash_registers / cash_sessions / cash_movements**: session expected cash = opening float + cash sales − cash refunds + cash in − cash out.
- **stock_counts / stock_count_items**: recorded counts and variances; confirmation generates `ADJUST` movements with reason `count`.
- **audit_logs**: insert-only; no update/delete policy for any client role. Settings changes are captured by triggers.
- **store_settings** (singleton): store identity, currency/timezone, receipt footer, manager discount limit, negative-stock policy; `metodo_valuacion_inventario` locked to `CPP_MOVIL`; `iva_rate`; `billing_mode` (`INTERNAL_ONLY` default | `SIAT`); `tipo_comprobante_default`; `siat_environment` (`TEST` | `PRODUCTION`).
- **siat_settings** (singleton, only used in SIAT mode): `nit`, `business_name`, `economic_activity_code`, `branch_code`, `pos_code`, `modality` (`ELECTRONIC_ONLINE` | `COMPUTERIZED_ONLINE`), `environment`, `resolution_number`, `legend`, `certificate_ref` (server-side reference, never in the client), `updated_by`, `updated_at`.
- **siat_cufd**: `id`, `code`, `pos_code`, `modality`, `environment`, `valid_from`, `valid_to`, `status` (`ACTIVE`, `EXHAUSTED`, `EXPIRED`, `UNUSED_REPORTED`), `max_invoices`, `issued_count`, `raw_response`, `created_at`.
- **siat_catalog_mappings**: `entity_type` (`PRODUCT`, `UNIT`, `PAYMENT_METHOD`, `ID_DOCUMENT`, `ECONOMIC_ACTIVITY`), `entity_id`, `internal_code`, `sin_code`, `description`, `is_active`.
- **siat_invoices**: `id`, `sale_id` FK unique, `cuf`, `cufd_id` FK, `invoice_number`, `invoice_number_text`, `issued_at`, `environment`, customer document snapshots, `monto_neto`, `monto_iva`, `monto_total`, `status` (`ISSUED`, `VOIDED`, `CONTINGENCY`, `REJECTED`), `qr_data`, `xml_payload`, `siat_response`, `voided_at`, `voided_by`, `void_reason`. Append-only: client roles cannot UPDATE/DELETE; only the SIAT adapter function may change status through controlled RPCs.
- **siat_contingency_events**: `id`, `event_code`, `description`, `started_at`, `ended_at`, `status`, `created_by`.
- **siat_daily_reports**: `id`, `report_date`, `environment`, `cufd_id` FK, `invoices_issued`, `invoices_not_issued`, `total_amount`, `amounts_by_payment_method` (jsonb), `contingency_summary` (jsonb), `submitted_at`, `siat_response`; unique per environment/date.

## 3. Weighted average costing (CPP móvil)

On a purchase receipt line:

```
new_qty  = balance.quantity_on_hand + received_qty
new_cost = round((balance.quantity_on_hand * balance.average_cost
                  + received_qty * unit_cost) / new_qty, 6)
```

- Run inside the same transaction as the stock movement and balance update.
- Costs use `numeric(18,6)`; monetary amounts use `numeric(18,2)`.
- Every `inventory_movements` row stores `unit_cost`, `total_cost` and `balance_cost` (running average after the movement).
- Sales snapshot the current average cost into `sale_items.cost_snapshot` for margin reporting.
- Opening stock may set the initial unit cost; it establishes the first CPP value.
- Adjustments do not change average cost. LIFO/PEPS are not supported.

## 4. Migration order (implemented)

| # | File suffix | Contents |
|---|---|---|
| 001 | `extensions` | `pg_trgm` + `gen_random_uuid()` |
| 002 | `enums` | `app_role` |
| 003 | `profiles` | profiles + `auth.users` trigger |
| 004 | `profiles_rls` | RLS baseline + `current_user_role()` |
| 005 | `reference_data` | categories, brands, units_of_measure |
| 006 | `products` | products + product_price_history |
| 007 | `catalog_rls` | catalog RLS |
| 008 | `catalog_triggers` | updated_at and price-history triggers |
| 009 | `inventory` | inventory_balances + inventory_movements |
| 010 | `inventory_functions` | kardex trigger, adjustments, opening stock |
| 011 | `inventory_rls` | inventory RLS |
| 012 | `stock_counts` | stock_counts + stock_count_items |
| 013 | `stock_count_functions` | count confirmation |
| 014 | `stock_count_rls` | count RLS |
| 015 | `sale_movement_permission` | cashier movement permission |
| 016 | `sales` | sales + sale_items + sale_payments |
| 017 | `sales_functions` | `post_sale` |
| 018 | `sales_rls` | sales RLS |
| 019 | `cash` | cash registers, sessions, movements |
| 020 | `cash_functions` | cash lifecycle + cash-aware sale |
| 021 | `cash_rls` | cash RLS |
| 022 | `purchasing` | suppliers, purchase orders, goods receipts |
| 023 | `purchasing_functions` | order lifecycle + receiving |
| 024 | `purchasing_rls` | purchasing RLS |
| 025 | `fiscal_foundation` | billing enums, store_settings, customers, audit_logs, product tax fields, numeric(18,6) costs, kardex cost columns |
| 026 | `sales_purchases_fiscal` | fiscal amounts/type on sales and goods receipts, line tax snapshots |
| 027 | `siat` | siat_settings, cufd, catalog mappings, invoices, contingency, daily reports |
| 028 | `fiscal_rls` | RLS for settings/customers/audit/SIAT + settings audit triggers |
| 029 | `cpp_and_billing_functions` | CPP trigger, opening cost, fiscal sale snapshot, billing guard, 6-decimal receiving |
| — | `seed` | synthetic data for local development only |

**Billing status:** migrations 025–029 implement the fiscal schema, the `billing_mode` toggle and the SIAT tables. Invoice emission (CUF/CUFD lifecycle, SIAT API calls, contingency replay, daily report submission) is Phase 8. Until that adapter is installed, `post_sale` refuses to run when `billing_mode = 'SIAT'` so the store cannot silently issue non-fiscal receipts. `INTERNAL_ONLY` (default) works end to end.

Rules:
- One migration per logical change; never edit an applied migration.
- Migrations must be backward compatible for zero-downtime deploys (expand/contract).
- Every migration is applied and tested on the local Supabase instance before any remote push (see SDD §9 and Deployment plan).
- `supabase gen types typescript` output is committed after schema changes.

## 5. Indexes

- `products(sku)` unique, `products(barcode)` unique where not null, `products USING gin (name gin_trgm_ops)`.
- `inventory_movements(product_id, created_at)`, `sales(created_at)`, `sales(receipt_number)` unique, `audit_logs(created_at)`, all foreign keys.
- Idempotency: unique `(idempotency_key)` on `sales` and on receiving operations.

## 6. RLS outline

- Enable RLS on every table; default deny.
- Read policies by role per `Permission-Matrix.md`.
- `products`, `categories`, `brands`, `units_of_measure`, `suppliers`, `customers`: writes limited to ADMIN/MANAGER (clerk policy-gated for products).
- `sales`, `sale_items`, `sale_payments`, `inventory_movements`, `cash_movements`, `goods_receipts`: client inserts only through Lambda/API Gateway (or insert-only with function checks); no update/delete for clients.
- `audit_logs`: no update/delete for any client role.
- `siat_settings`: select for ADMIN only; update through a controlled RPC; never exposes certificates.
- `siat_cufd`, `siat_invoices`, `siat_contingency_events`, `siat_daily_reports`: select for ADMIN/MANAGER; all writes via security-definer SIAT functions only; no UPDATE/DELETE for clients; immutable invoice rows.
- `siat_catalog_mappings`: read for authenticated; write for ADMIN only.
- Cost and margin columns exposed only through role-gated views.
