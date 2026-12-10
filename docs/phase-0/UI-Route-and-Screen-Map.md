# UI Route and Screen Map

**Status:** Phase 0 deliverable
**Source:** FDD §1, §10; SDD §8; SRS use cases
**Router:** React Router. All routes except `/login` require an authenticated session. Route guards check role **and** the server re-checks permissions.

## 1. Route map

| Route | Screen | Allowed roles | Notes |
|---|---|---|---|
| `/login` | Login | anon | Email + password; password reset link |
| `/` | Dashboard | ADM, MGR, CSH◐, INV | Content adapts to role |
| `/pos` | Point of Sale | ADM, MGR, CSH | Keyboard-first, scanner-friendly |
| `/sales` | Sales history | ADM, MGR | Filters: date, cashier, status |
| `/sales/:id` | Sale detail / receipt | ADM, MGR | Void/refund actions (ADM/MGR) |
| `/products` | Product list | all | Search, filter, import/export |
| `/products/new` | Product create | ADM, MGR, INV◐ | |
| `/products/:id` | Product detail | all | Stock, movements, price history |
| `/products/:id/edit` | Product edit | ADM, MGR, INV◐ | Cost/price ADM/MGR only |
| `/inventory` | Inventory list | all | Balances, low stock, value |
| `/inventory/:productId` | Movement history | ADM, MGR, CSH◐, INV | Adjust action gated |
| `/inventory/counts` | Stock counts list | ADM, MGR, INV | |
| `/inventory/counts/:id` | Count sheet | ADM, MGR, INV | Variance + confirm |
| `/purchases` | Purchase orders list | ADM, MGR, INV | |
| `/purchases/new` | Create PO | ADM, MGR | |
| `/purchases/:id` | PO detail | ADM, MGR, INV | |
| `/purchases/:id/receive` | Receive goods | ADM, MGR, INV | Partial receiving |
| `/suppliers` | Supplier list | ADM, MGR, INV◐ | |
| `/suppliers/:id` | Supplier detail | ADM, MGR, INV◐ | |
| `/customers` | Customer list | ADM, MGR, CSH◐ | |
| `/customers/:id` | Customer detail / history | ADM, MGR, CSH◐ | |
| `/cash` | Cash register | ADM, MGR, CSH | Current session, open/close |
| `/cash/sessions/:id` | Session detail | ADM, MGR, CSH◐ | Movements, variance |
| `/reports/sales` | Sales report | ADM, MGR | |
| `/reports/inventory` | Inventory report | ADM, MGR, INV◐ | Shows costing method (weighted average) |
| `/reports/purchases` | Purchases report | ADM, MGR, INV◐ | |
| `/reports/cash` | Cash report | ADM, MGR | |
| `/admin/users` | Users & roles | ADM | |
| `/admin/settings` | Store settings | ADM | Currency, tax text, receipt, thresholds |
| `/admin/audit` | Audit log | ADM | Filters by actor, action, entity, date |
| `/403` | Forbidden | all | Rendered when role check fails |
| `*` | Not found | all | |

◐ = limited by role/setting per `Permission-Matrix.md`.

## 2. Shared layout

- Persistent sidebar: Dashboard, POS, Sales, Products, Inventory, Purchases, Suppliers, Customers, Cash, Reports, Admin (role-gated).
- Top bar: store name, current cash-session indicator, user menu (profile, sign out).
- Global states on every screen: loading, empty, error, success/toast.
- Destructive actions require a confirmation dialog and, where the SRS requires it, a reason.

## 3. Key screens

### POS (`/pos`)
- Left: search/scan field (autofocus), product grid, category filter.
- Right: cart (qty editable, fractional units allowed), discount, customer selector, totals, pay button.
- Shortcuts: search focus, pay, cancel line. Barcode scanner behaves as keyboard input.
- Payment dialog: one or more payment rows (split), change calculation for cash, validation that payments equal total.

### Dashboard (`/`)
- ADM/MGR: today's sales, transaction count, average sale, cash position, low stock, recent sales.
- CSH: own session summary.
- INV: low stock and inventory alerts only.

### Inventory (`/inventory`)
- Stock table: product, balance, reorder level, value (weighted average).
- Row actions (role-gated): adjust, view movements, start count.

### Cash (`/cash`)
- Open session (float), active session summary, cash in/out list, close with counted cash and variance comparison.

### Reports (`/reports/*`)
- Date-range filter using store timezone, default today.
- Table + chart + CSV export (respects filters and permissions).

## 4. Receipt

- Rendered in Spanish. Store header, receipt number, date/time (store timezone), cashier, line items (qty × price, discounts), total, payment method(s), footer text.
- Printable (browser print) and downloadable as PDF. Reprintable from sales history.
