# UAT & Acceptance Criteria

## 1. UAT approach
Store owner, manager, cashier, and inventory staff validate the MVP using realistic but non-production data first. Production pilot may follow after acceptance and backup verification.

## 2. Acceptance criteria
### Catalog
- [ ] Products can be created, edited, searched, deactivated.
- [ ] SKU uniqueness enforced.
- [ ] Barcode search works where available.
- [ ] Unit, cost, sale price, and reorder level are correct.
- [ ] Product import is validated and errors are reported.

### Inventory
- [ ] Opening stock is imported/recorded and signed off.
- [ ] Sales, receiving, returns, and adjustments produce ledger entries.
- [ ] Stock balance reconciles with movements.
- [ ] Low-stock alerts work.
- [ ] Unauthorized adjustments are blocked.
- [ ] **CPP valuation verified:** stock balance `average_cost` updated via weighted average formula after each purchase/receipt; historical sale prices (`cost_snapshot`) frozen at sale time.
- [ ] **Kardex immutability verified:** every movement (sale, adjustment, receipt) has immutable record in `inventory_movements` with usuario, fecha/hora, tipo, motivo, documento_respaldo; direct stock/cost edits blocked by RLS.

### Sales
- [ ] Cashier can complete a typical sale within agreed time.
- [ ] Totals and discounts calculate correctly.
- [ ] Payment amounts reconcile.
- [ ] Stock is deducted only once.
- [ ] Receipt contains required store and transaction information.
- [ ] Sale cancellation/return follows approval and reversal rules.

### Cash
- [ ] Opening float recorded.
- [ ] Cash and non-cash sales distinguished.
- [ ] Cash movements recorded.
- [ ] Expected cash, counted cash, and variance calculated.
- [ ] Closed sessions cannot be edited without controlled correction.

### Purchasing
- [ ] Supplier and PO can be created.
- [ ] Partial/full receiving updates stock correctly.
- [ ] Duplicate receipt prevented.
- [ ] Purchase history available.

### Reporting
- [ ] Daily sales report reconciles.
- [ ] Inventory report shows quantity and costing method (CPP).
- [ ] Cash closing report is usable.
- [ ] CSV export matches report filters.
- [ ] **Fiscal fields in reports:** `monto_neto`, `monto_iva` (0 mientras no facture), `monto_total` displayed correctly in sales/inventory/purchase reports.
- [ ] **Tipo de comprobante:** reports distinguish `NOTA_VENTA_INTERNA` vs `FACTURA_SIAT` when applicable.
- [ ] **Utilidad Real Operativa y Simulador Tributario:** both reports generate consistent outputs.

### Billing / SIAT (optional module)
- [ ] Default `INTERNAL_ONLY` mode works untouched: sales issue internal notes and never contact SIAT.
- [ ] ADMIN can activate `SIAT` mode and configure NIT, business name, branch/POS, modality, environment, and legends.
- [ ] In `SIAT` mode, the cashier can issue an invoice or an internal note according to the configured policy.
- [ ] Issued invoices contain CUF, CUFD, sequential number, customer ID, SIN catalog codes, net/IVA/total (13%), and QR.
- [ ] CUFD lifecycle works: activation, exhaustion, expiry, and unused reporting.
- [ ] Contingency mode queues invoices and replays them successfully.
- [ ] Daily report reconciles issued and not-issued invoices.
- [ ] Annulment within the regulatory window works; outside it, credit/debit note flow is required.
- [ ] Switching billing modes leaves all historical documents unchanged.
- [ ] Only ADMIN can change billing configuration; all changes are audited.

### Localization
- [ ] All user-facing screens, messages, validation text, and receipts display in Spanish.

### Security & administration
- [ ] Role access validated.
- [ ] User activation/deactivation works.
- [ ] Critical actions audited.
- [ ] No privileged keys in frontend.

## 3. UAT scenarios
1. Register/import 10 sample products.
2. Record opening stock for all products.
3. Open cashier session.
4. Perform cash sale.
5. Perform QR/transfer sale.
6. Perform sale with permitted discount.
7. Attempt unauthorized discount.
8. Receive a purchase order partially.
9. Adjust stock with reason.
10. Return an item from a sale.
11. Close cash session with exact amount.
12. Close session with variance and review it.
13. Run sales and inventory reports.
14. Export report.
15. Review audit trail.
16. **(Optional billing)** Keep `INTERNAL_ONLY` mode and verify a sale issues only an internal note.
17. **(Optional billing)** Activate `SIAT` mode in `TEST` environment, issue an invoice, and verify CUF/CUFD/QR/correlativo.
18. **(Optional billing)** Simulate a contingency event, queue an invoice, and replay it.
19. **(Optional billing)** Generate the daily report and reconcile issued/not-issued invoices.
20. **(Optional billing)** Switch back to `INTERNAL_ONLY` and verify historical invoices are unchanged.

## 4. Sign-off
**Project:** Hardware Store Management System  
**Version/build:** __________________  
**UAT dates:** __________________

Business owner:
- Name: __________________
- Decision: Accepted / Accepted with conditions / Rejected
- Outstanding issues: __________________
- Signature/date: __________________

Store manager: __________________

Developer: __________________

## 5. Acceptance conditions
Acceptance requires no unresolved Critical or High severity defects, agreed P0 criteria passing, data reconciliation approved, and store staff trained. Conditional acceptance must list owner, due date, and workaround for each outstanding issue.
