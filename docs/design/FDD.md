# Functional Design Document

**UI language:** all user-facing labels, messages, validation text, and receipts are in Spanish (MVP requirement). Code identifiers and documentation may remain in English.

## 1. Navigation
- Dashboard
- Point of Sale
- Sales history
- Products
- Inventory
- Stock counts
- Purchases
- Suppliers
- Customers
- Cash register
- Reports
- Users & roles (admin)
- Settings

## 2. Product workflow
1. User opens Products.
2. Search/filter list.
3. Create or edit product.
4. Validate SKU, barcode, unit, price, cost, category.
5. Save.
6. If opening stock is entered, create a separate authorized opening-stock movement.
7. Product becomes available for sale if active.

## 3. POS workflow
1. User must have sales permission.
2. Verify/open cash session according to store policy.
3. Scan barcode or search.
4. Add product to cart; validate active status.
5. Set quantity; validate fractional unit rules.
6. Review cart and discount.
7. Select customer optionally.
8. Choose payment method(s), amount(s), and reference as applicable.
9. Verify total paid equals total due; calculate change for cash.
10. Submit with client idempotency key.
11. Server revalidates stock, pricing, permissions, and session.
12. Atomic transaction creates sale, line snapshots, payments, movements, and audit.
13. Return receipt number.
14. UI shows receipt and print/download action.

## 4. Inventory adjustment
- Select product.
- Show current balance and movement history.
- Select adjustment type.
- Enter counted/target quantity or delta.
- Enter mandatory reason.
- Preview new balance.
- Confirm.
- Permission check and atomic movement/balance update.
- Record audit log.

## 5. Purchase workflow
Draft purchase order → supplier selected → items and quantities/cost entered → submit/order → goods received (full or partial) → receiving clerk confirms quantities → posting creates inventory movements → purchase status updated → receipt/reference stored.

## 6. Cash session
Opening: cashier selects register, enters opening amount, confirms.
During session: cash sales, authorized cash in/out, expenses categorized.
Closing: system calculates expected cash; cashier counts physical cash; variance shown; cashier confirms; manager reviews threshold discrepancies.

## 7. Return/cancellation
- Locate posted sale.
- Select line items and quantities to return.
- Provide reason.
- Authorized user confirms.
- Refund payment handling recorded.
- Stock disposition selected: return to sellable stock, damaged, or not restocked.
- Reversal/return records link to original sale.
- Audit event created.

## 8. Report behavior
- Date filters use store timezone.
- Default date range is today.
- Report totals reconcile to posted transactions.
- Cancelled transactions are excluded from sales totals but visible with status.
- Export respects permission and filters.
- Inventory valuation displays costing method and as-of date.

## 9. Error handling
- Validation errors are shown next to fields.
- Business rule errors explain how to correct them.
- Network errors offer retry, but transaction retry must reuse idempotency key.
- Unauthorized access returns a safe error.
- Transaction conflicts are handled with a message to refresh/retry.
- No sensitive backend details exposed to end users.

## 10. Screen inventory
| Screen | Main elements |
|---|---|
| Login | credentials, password reset |
| Dashboard | KPIs, low stock, recent sales |
| POS | search/scanner, cart, total, payment |
| Product list | filters, table, create/edit |
| Product detail | product data, price history, stock, movements |
| Inventory | stock list, adjustment, count |
| Purchase list | status, supplier, date |
| Purchase detail | lines, receiving |
| Cash | session, cash movements, close |
| Sales history | filters, receipt, return/cancel |
| Reports | date filters, charts/tables, export |
| Users | users, roles, status |
| Settings | store configuration |
