# Current State Assessment & Gap Analysis

**Status:** Initial template; no formal current-state assessment has been performed.

## 1. Known context
The target is a small hardware store. Existing processes, software, spreadsheets, paper records, product count, staff roles, and business policies have not yet been confirmed.

## 2. Discovery checklist
Interview owner and staff; observe a typical sale and purchase receiving process.

| Area | Questions / evidence to collect |
|---|---|
| Sales | How are sales recorded? Receipt format? Discounts? Returns? |
| Inventory | Is stock tracked? How accurate? How often counted? |
| Product data | Existing Excel, SKU, barcode, units, duplicate products? |
| Purchasing | How are suppliers, orders, deliveries, and costs tracked? |
| Cash | Opening float, cash expenses, QR/card reconciliation, close procedure? |
| Customers | Walk-in vs registered customers? Credit sales? |
| Suppliers | Supplier list, payment terms, contact details? |
| Reports | Which daily/monthly reports owner uses? |
| Devices | PC, tablet, barcode scanner, printer, internet, router? |
| Accounting/tax | Current invoicing process and applicable requirements? |
| Security | Who has access? Shared passwords? |
| Backup | Current backup method and data ownership? |

## 3. As-Is / To-Be worksheet
Fill during discovery.

| Process | Current state (As-Is) | Problem / gap | Proposed To-Be | Priority |
|---|---|---|---|---|
| Product lookup | TBD | TBD | Search by name/SKU/barcode | P0 |
| Sales | TBD | TBD | POS transaction and receipt | P0 |
| Stock control | TBD | TBD | Ledger + balance + alerts | P0 |
| Receiving | TBD | TBD | Purchase receipt updates stock | P1 |
| Cash close | TBD | TBD | Session reconciliation | P0 |
| Reports | TBD | TBD | Filtered operational reports | P1 |
| Returns | TBD | TBD | Controlled reversal workflow | P1 |

## 4. Gap categories
- **Process:** missing standard procedures, unclear approval limits.
- **Data:** no SKU, inconsistent names, duplicate products, unknown stock.
- **Technology:** existing device/printer compatibility, connectivity.
- **Control:** no audit trail, untracked discounts or adjustments.
- **Reporting:** inability to reconcile sales, cash, and inventory.
- **Compliance:** tax/invoice requirements not yet established.

## 5. Data migration readiness
Before launch:
- Clean product names and categories.
- Assign unique SKU.
- Normalize units.
- Validate cost and selling prices.
- Assign reorder thresholds.
- Count opening inventory physically.
- Resolve duplicate barcodes/SKUs.
- Import into staging and reconcile totals.
- Obtain owner sign-off on opening stock.

## 6. Recommendation
Do not assume existing processes are adequate or replace them without observation. Discovery should confirm which workflows are mandatory, which can be simplified, and what data can be migrated.
