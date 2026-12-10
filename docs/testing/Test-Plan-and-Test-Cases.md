# Test Plan & Test Cases

## 1. Strategy
- Unit: domain calculations, permissions, validation, inventory/cash calculations.
- Component: forms, cart, dialogs, tables, state handling.
- Integration: database constraints, RLS, transactional sale/receiving, audit.
- E2E: critical cashier, purchase receiving, cash close, stock adjustment workflows.
- Security: role bypass attempts, unauthorized access, input validation, secret exposure.
- Performance: product search, report pagination, concurrent sale posting.
- UAT: store staff execute agreed real-world scenarios.

## 2. Environments
- Local: local Supabase instance (Supabase CLI + Docker) with synthetic seed data; migrations, RLS policies, and transactional integration tests run here first.
- Preview: isolated test data; never production secrets/data.
- Production: controlled release, real business data.

## 3. Entry criteria
- Approved SRS and MVP scope.
- Test environment ready.
- Migrations applied and validated against a local Supabase instance before promotion to preview or production.
- Test users and sample data prepared.
- Critical transaction workflows implemented.

## 4. Exit criteria
- All P0 test cases pass.
- No open critical/high defects.
- UAT accepted.
- Backup/restore and release checklist complete.
- Permission and audit checks completed.

## 5. Test cases
| ID | Scenario | Steps | Expected |
|---|---|---|---|
| AUTH-01 | Valid login | Login with active user | Dashboard access granted |
| AUTH-02 | Invalid login | Enter invalid credentials | Access denied; safe message |
| AUTH-03 | Disabled user | Attempt login/access | Access blocked |
| AUTH-04 | Role restriction | Cashier opens admin route/API | Denied server-side |
| PROD-01 | Create product | Valid unique SKU | Product saved |
| PROD-02 | Duplicate SKU | Create duplicate | Validation/database rejection |
| PROD-03 | Duplicate barcode | Reuse barcode | Rejection |
| PROD-04 | Negative price | Save negative price | Rejection |
| PROD-05 | Inactive product | Add to cart | Cannot sell |
| INV-01 | Opening stock | Record opening quantity | Balance and ledger agree |
| INV-02 | Adjustment | Authorized adjustment with reason | Movement logged, balance updated |
| INV-03 | No reason | Submit adjustment without reason | Rejected |
| INV-04 | Insufficient stock | Sell more than available | Sale blocked by default |
| INV-05 | Ledger reconciliation | Sum movements | Matches balance |
| INV-06 | CPP valuation on purchase | Receive purchase with unit_cost | `inventory_balances.average_cost` recalculated via CPP formula: `round((old_qty * old_avg + received_qty * unit_cost) / new_qty, 6)` |
| INV-07 | CPP snapshot on sale | Post sale with multiple items | Each `sale_items.cost_snapshot` = weighted average cost at sale moment (from `inventory_balances`) |
| INV-08 | CPP immutability | Change product price in catalog | Historical `sale_items.cost_snapshot` unchanged; only future sales use new average |
| INV-09 | Fiscal fields purchase | Create purchase with `con_factura=false` | `monto_neto = monto_iva = monto_total = 0`; with `con_factura=true`, `monto_total = monto_neto + monto_iva` |
| INV-10 | Fiscal fields sale | Create sale with `tipo_comprobante=NOTA_VENTA_INTERNA` | `con_factura=false`, `monto_neto = monto_iva = monto_total = 0`; sale total remains the operational amount |
| INV-11 | Kardex immutability | Post any movement (sale, adjustment, receipt) | `inventory_movements` record created with usuario, fecha/hora, tipo, motivo, documento_respaldo; direct INSERT/UPDATE/DELETE on `inventory_movements` or `inventory_balances` rejected (write paths are security-definer functions); cost changes are recorded in `product_price_history` |
| INV-12 | Costing method config | Attempt change `metodo_valuacion_inventario` from CPP | Rejected by RLS/política; parámetro bloqueado como global de gestión |
| INV-13 | Kardex cost trail | Post opening, purchase and sale movements | Each movement stores `unit_cost`, `total_cost` and `balance_cost`; `balance_cost` matches the CPP after the movement |
| INV-14 | Opening stock cost | Record opening stock with unit cost | Balance quantity and `average_cost` both initialized; ledger records the same unit cost |
| POS-01 | Cash sale | Add items and cash payment | Sale posted, stock deducted, receipt |
| POS-02 | QR payment | QR method sale | Sale posted; no cash drawer increase |
| POS-03 | Mixed payment | Split payment | Amounts sum to total; sale posted |
| POS-04 | Price changed after sale | Change catalog price | Historical sale line unchanged |
| POS-05 | Duplicate submit | Retry same request key | One sale only |
| POS-06 | Concurrent sale | Two requests compete for final stock | No overselling |
| POS-07 | Discount permission | Unauthorized cashier discount | Rejected |
| POS-08 | Sale cancellation | Authorized cancel with reason | Reversal, audit, stock policy applied |
| CASH-01 | Open session | Enter float | Session active |
| CASH-02 | Second open | Open duplicate session | Rejected according to policy |
| CASH-03 | Cash movement | Record expense | Expected cash recalculated |
| CASH-04 | Close exact | Count matches | Difference = 0 |
| CASH-05 | Close variance | Count differs | Difference displayed and recorded |
| PUR-01 | Create PO | Add supplier/items | Draft saved |
| PUR-02 | Receive partial | Receive less than ordered | Partial status, stock increases by received amount |
| PUR-03 | Duplicate receipt | Retry receipt posting | No duplicate stock |
| PUR-04 | Receive invalid qty | Receive negative or excessive quantity | Rejected or approval workflow |
| CUST-01 | Walk-in sale | No customer selected | Sale permitted |
| BILL-01 | Default internal mode | Sale with `billing_mode = INTERNAL_ONLY` | `NOTA_VENTA_INTERNA` issued; no SIAT call; fiscal fields zero |
| BILL-02 | Enable SIAT mode | ADMIN switches `billing_mode` to `SIAT` | Setting persisted; audit event recorded; non-admin rejected |
| BILL-03 | Issue SIAT invoice | Sale with `FACTURA_SIAT` in SIAT mode | CUF, CUFD, sequential number, QR, net/IVA (13%)/total correct |
| BILL-04 | CUFD exhaustion | Reach CUFD invoice limit | SIAT invoice blocked/prompted for renewal; no unsupported numbering |
| BILL-05 | Contingency replay | Network down during emission | Invoice queued as `CONTINGENCY`; replay submits and reconciles |
| BILL-06 | Daily report | Close billing day | Report totals reconcile with issued/not-issued invoices |
| BILL-07 | Annulment window | Annul within and after regulatory cutoff | Allowed within window; after cutoff requires credit/debit note |
| BILL-08 | Mode switch history | Switch `SIAT` → `INTERNAL_ONLY` | Historical invoices unchanged; new sales use internal note |
| BILL-09 | Billing permissions | Cashier opens SIAT configuration | Denied server-side |
| BILL-10 | Invoice immutability | Attempt UPDATE/DELETE on `siat_invoices` | Rejected by RLS/function policy |
| BILL-11 | Pre-adapter billing guard | Set `billing_mode = SIAT` before the emission module is installed | `post_sale` rejects the sale; no fiscal receipt is produced silently |
| BILL-12 | Settings audit | Change `billing_mode` or SIAT settings | `audit_logs` records actor, before/after, never certificates |
| REP-01 | Sales report | Filter date range | Totals reconcile with sales |
| REP-02 | Export | Export filtered report | Export matches visible filter/data |
| AUD-01 | Price change | Change product price | Actor and before/after captured |
| AUD-02 | Adjustment | Post adjustment | Audit event exists |
| SEC-01 | RLS isolation | Query unauthorized data | Access denied |
| SEC-02 | Secret scan | Inspect client build | Service-role secrets absent |
| SEC-03 | File upload | Invalid type/oversized file | Upload rejected |
| UX-01 | Keyboard POS | Scan/search/add/pay using keyboard | Core flow usable |
| UX-02 | Responsive | Tablet viewport | No blocking layout issues |
| UX-03 | Localization | Open main screens and a receipt | All UI text, messages, validation, and receipts in Spanish |

## 6. Defect severity
- Critical: data loss, duplicate financial posting, unauthorized access, inventory corruption; blocks release.
- High: core workflow broken with no reasonable workaround; blocks release.
- Medium: functionality degraded; release requires owner approval/workaround.
- Low: cosmetic or minor usability issue.

## 7. Automation recommendations
Automate calculation and validation tests first. Prioritize E2E tests for login, sale, inventory adjustment, purchase receiving, and cash closing. Do not automate every UI detail before business logic stabilizes.

Implemented E2E coverage: login page, invalid credentials, cash sale end to end (login → POS → payment → receipt), CPP/kardex display, cash session lifecycle (open → sale → manual cash movement → balanced close), and stock count confirmation with its adjustment. The suite provisions its local admin/cashier accounts and replenishes seeded stock through `adjust_inventory_stock`, so it is repeatable against a reset database.
