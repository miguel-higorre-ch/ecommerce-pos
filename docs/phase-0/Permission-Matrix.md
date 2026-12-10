# Permission Matrix

**Status:** Phase 0 deliverable
**Source:** SRS §4, Project-Implementation-Prompt.md §Initial permissions
**Enforcement:** server-side only — AWS Lambda/API Gateway for transactional operations and PostgreSQL RLS for data access. Hiding a control in the UI is never sufficient.

Roles: **ADM** = Administrator (owner), **MGR** = Manager, **CSH** = Cashier, **INV** = Inventory Clerk.

Legend: **✓** full, **◐** limited or governed by a setting, **✗** no access.

| Capability | ADM | MGR | CSH | INV |
|---|---|---|---|---|
| Sign in / sign out | ✓ | ✓ | ✓ | ✓ |
| View dashboard (sales KPIs) | ✓ | ✓ | ◐ own session | ✗ |
| View dashboard (inventory/low stock) | ✓ | ✓ | ✗ | ✓ |
| View products, categories, brands, units | ✓ | ✓ | ✓ | ✓ |
| Create / edit products | ✓ | ✓ | ✗ | ◐ policy-gated |
| Edit cost / sale price | ✓ | ✓ | ✗ | ✗ |
| Deactivate products | ✓ | ✓ | ✗ | ✗ |
| Import / export products (CSV) | ✓ | ✓ | ✗ | ◐ import only |
| View inventory balances and movements | ✓ | ✓ | ◐ POS context | ✓ |
| Record stock adjustments (with reason) | ✓ | ✓ | ✗ | ◐ policy-gated |
| Perform stock counts | ✓ | ✓ | ✗ | ✓ |
| View low-stock alerts | ✓ | ✓ | ✗ | ✓ |
| Use POS (create sales) | ✓ | ✓ | ✓ | ✗ |
| Apply discounts | ✓ | ◐ up to limit | ◐ limited setting | ✗ |
| Manual price override | ✓ | ◐ | ✗ | ✗ |
| Record payments (cash/card/QR/transfer) | ✓ | ✓ | ✓ | ✗ |
| Split payments | ✓ | ✓ | ✓ | ✗ |
| Void sale / issue refund | ✓ | ✓ | ✗ (request) | ✗ |
| Open / close cash session | ✓ | ✓ | ◐ own session | ✗ |
| Record cash in/out movements | ✓ | ✓ | ◐ own session | ✗ |
| Review cash sessions and variances | ✓ | ✓ | ✗ | ✗ |
| Create / edit suppliers | ✓ | ✓ | ✗ | ✗ |
| View suppliers | ✓ | ✓ | ◐ | ✓ |
| Create / edit purchase orders | ✓ | ✓ | ✗ | ✗ |
| Receive goods (full/partial) | ✓ | ✓ | ✗ | ✓ |
| View purchase history | ✓ | ✓ | ✗ | ✓ |
| Create / edit customers | ✓ | ✓ | ◐ create | ✗ |
| View customer history | ✓ | ✓ | ◐ assigned | ✗ |
| View sales reports | ✓ | ✓ | ✗ | ✗ |
| View inventory reports | ✓ | ✓ | ✗ | ◐ |
| View purchase reports | ✓ | ✓ | ✗ | ◐ |
| View cash reports | ✓ | ✓ | ✗ | ✗ |
| View cost and margin | ✓ | ✓ | ✗ | ✗ |
| Export reports to CSV | ✓ | ✓ | ✗ | ◐ inventory only |
| View / search audit log | ✓ | ✗ | ✗ | ✗ |
| Manage users and roles | ✓ | ✗ | ✗ | ✗ |
| Manage store settings | ✓ | ✗ | ✗ | ✗ |
| Configure billing mode (`INTERNAL_ONLY` / `SIAT`) | ✓ | ✗ | ✗ | ✗ |
| Configure SIAT settings and SIN catalog mappings | ✓ | ✗ | ✗ | ✗ |
| Issue SIAT invoice at POS | ✓ | ✓ | ◐ only if `billing_mode = SIAT` | ✗ |
| Manage CUFD / contingency events | ✓ | ◐ | ✗ | ✗ |
| Annul invoice / issue credit-debit note | ✓ | ◐ within window | ✗ | ✗ |
| View billing / fiscal reports | ✓ | ✓ | ✗ | ✗ |
| Backup / export database | ✓ | ✗ | ✗ | ✗ |
| Public catalog (Phase 2, anon) | manage published flag | manage published flag | ✗ | ✗ |

Notes:
- **◐ limited** means the exact boundary is a setting (discount ceiling, negative-stock policy, clerk product-edit policy); defaults must be defined in `store_settings` before Phase 1 finishes.
- The Inventory Clerk is intentionally excluded from prices, costs, cash, and financial reports unless explicitly granted.
- RLS policies must mirror this matrix at the table level, and Lambda handlers must re-check the caller's role before any transactional write.
- Any disagreement between a UI control and this table is a defect in the UI, not a change to permissions.
