# Software Requirements Specification (SRS)
## Small Hardware Store Management System

**Version:** 0.1 — Draft for stakeholder review  
**Status:** Proposed  
**Product type:** Internal web application, customer-facing catalog as a later phase

## 1. Purpose
Provide a simple, reliable system for a small hardware store to manage its catalog, inventory, sales, cash register, purchasing, suppliers, customers, and operational reporting.

The primary success outcome is accurate stock and faster sales processing with traceability for critical operations.

## 2. Scope

### In scope — MVP
- Authentication and role-based permissions
- Dashboard and operational indicators
- Product, category, brand, and unit management
- Barcode/SKU search
- Inventory balances and movement ledger
- Stock adjustments and low-stock notifications
- POS sales, discounts subject to permission, and receipt
- Payment recording, including split payments if approved
- Cash register sessions: opening, cash in/out, closing and reconciliation
- Customers and suppliers
- Purchase orders and receiving
- Basic reports and CSV export
- Audit history for critical events
- Settings, backup/export process, and deployment documentation
- **Optional SIAT electronic invoicing module (configurable, disabled by default):** the billing functionality is built and available, but the client decides whether to activate it. Mode `INTERNAL_ONLY` (default) issues internal receipts only; mode `SIAT` issues electronic invoices compliant with SIAT rules (CUFD/CUF, catalogs, contingency, daily report, annulment).

### Out of scope for MVP
- Public e-commerce and customer accounts
- Online payment gateway
- Delivery route management
- Multi-branch inventory transfers
- Loyalty program
- Accounting system integration other than SIAT invoicing
- Credit/layaway accounts and debt collection
- Advanced demand forecasting
- Mobile native application
- Offline POS operation (SIAT billing contingency applies to invoicing only, not to POS selling)

These items may be added after business discovery and core workflow validation.

## 3. Stakeholders
- Store owner / business sponsor
- Store manager
- Cashiers
- Inventory clerk / warehouse staff
- Accountant or external accounting advisor
- Development and support team

## 4. User roles
### Administrator
Manage users, roles, settings, products, stock, transactions, and reports. Can perform controlled corrections.

### Manager
Manage products, purchasing, inventory adjustments, sales oversight, cash sessions, and reports. Restricted from security-sensitive settings unless granted.

### Cashier
Open/close assigned cash session, create sales, record payments, print/download receipts, view limited customer information. Cannot edit costs, adjust stock, or delete posted sales.

### Inventory Clerk
Manage product details (subject to policy), receive purchases, record stock counts and adjustments, view inventory reports. Cannot access cash totals or sensitive financial reports unless granted.

Role permissions must be configurable or clearly centralized in the permission matrix.

## 5. Functional requirements

### FR-AUTH
- FR-AUTH-01: Users must authenticate before accessing protected screens.
- FR-AUTH-02: Users can log out.
- FR-AUTH-03: Password reset must use the configured secure authentication process.
- FR-AUTH-04: The application must enforce role permissions in server-side/API operations, not only in UI.
- FR-AUTH-05: Administrators can activate/deactivate users.
- FR-AUTH-06: The system records user identity for critical transactions.

### FR-DASH
- FR-DASH-01: Display sales totals for selected day/date range.
- FR-DASH-02: Display number of transactions and average sale.
- FR-DASH-03: Display low-stock products and out-of-stock products.
- FR-DASH-04: Display top-selling products for a selected period.
- FR-DASH-05: Dashboard data must respect the current user's access rights.

### FR-PROD
- FR-PROD-01: Create, view, edit, activate, and deactivate products.
- FR-PROD-02: Each product has a unique internal SKU.
- FR-PROD-03: Barcode is optional but must be unique when provided.
- FR-PROD-04: Products support category, brand, description, unit of measure, cost, sale price, reorder threshold, and status.
- FR-PROD-05: Products support units, meters, kilograms, liters, boxes, packs, rolls, and configurable units.
- FR-PROD-06: Product price and cost must be non-negative.
- FR-PROD-07: Fractional quantity is supported for eligible units.
- FR-PROD-08: Product images can be uploaded; file metadata is stored in the database and binary file in Amazon S3 (private bucket, pre-signed URLs).
- FR-PROD-09: Product search supports name, SKU, and barcode.
- FR-PROD-10: Inactive products cannot be added to new sales.
- FR-PROD-11: Price changes should retain a timestamp and actor; optional price history may be implemented in MVP.

### FR-INV
- FR-INV-01: Inventory is represented by a current balance and an append-only movement ledger.
- FR-INV-02: Movements include opening balance, purchase receipt, sale, return, adjustment, damage/loss, and reversal.
- FR-INV-03: Each movement stores product, quantity delta, before/after balance, type, timestamp, actor, reason, and reference.
- FR-INV-04: Authorized users can record adjustments with mandatory reason.
- FR-INV-05: System warns when stock reaches or falls below reorder threshold.
- FR-INV-06: The system supports stock count entry and reconciliation.
- FR-INV-07: Negative inventory is blocked by default; owner may explicitly approve a policy change after risk review.
- FR-INV-08: Inventory balance updates and associated sale/receipt must be atomic.
- FR-INV-09: Users can filter movement history by product, date, type, and actor.
- FR-INV-10: Stock value and margin use weighted average cost (MVP decision); the method and its assumptions are documented.

### FR-SALE
- FR-SALE-01: Cashier can create a sale by searching or scanning products.
- FR-SALE-02: Cart supports quantity changes and item removal before posting.
- FR-SALE-03: Cart shows subtotal, discount, total, and balance due.
- FR-SALE-04: Discount limits are role-based and configurable.
- FR-SALE-05: Sale can have one or multiple payment records (split payments are in MVP scope).
- FR-SALE-06: Supported payment methods are cash, QR, transfer, card, and other configurable methods.
- FR-SALE-07: The system validates price, product active status, stock availability, and quantity at posting time.
- FR-SALE-08: Sale posting is atomic: sale, sale items, payments, stock movements, and cash movement are committed together or not at all.
- FR-SALE-09: Posted sales receive a unique human-readable receipt number.
- FR-SALE-10: Posted sales cannot be hard-deleted; cancellation requires a reason and creates reversal records.
- FR-SALE-11: Receipt includes store details, date/time, receipt number, items, quantities, prices, discounts, total, payment method, and cashier.
- FR-SALE-12: Receipt can be printed from browser or downloaded as PDF.
- FR-SALE-13: The system can search past sales by receipt number, date, cashier, or customer where applicable.
- FR-SALE-14: Returns/refunds require authorization, reason, reference sale, and stock disposition.

### FR-CASH
- FR-CASH-01: Cashier opens a cash session with opening cash amount.
- FR-CASH-02: Only one active session per cashier/register is allowed unless configured otherwise.
- FR-CASH-03: Cash inflows/outflows are recorded with category, amount, reason, actor, and timestamp.
- FR-CASH-04: Closing shows expected cash based on cash sales and recorded movements.
- FR-CASH-05: Cashier enters counted amount; system calculates difference.
- FR-CASH-06: Closing requires confirmation and creates immutable session summary.
- FR-CASH-07: Managers can review closed sessions and discrepancies.
- FR-CASH-08: Sales using non-cash methods do not increase expected cash drawer balance.

### FR-PUR
- FR-PUR-01: Create purchase order with supplier and line items.
- FR-PUR-02: Purchase orders have draft, submitted, partially received, received, and cancelled states.
- FR-PUR-03: Receiving records actual quantities and unit costs.
- FR-PUR-04: Receipt of goods creates inventory movements and updates stock atomically.
- FR-PUR-05: Purchase cost and supplier invoice/reference are stored.
- FR-PUR-06: Partial receiving is supported.
- FR-PUR-07: Purchase receipt cannot be duplicated accidentally; idempotency or unique receipt reference is required.
- FR-PUR-08: Purchase history is searchable by supplier, date, status, and reference.

### FR-SUP
- FR-SUP-01: Create and maintain supplier records.
- FR-SUP-02: Supplier fields include name, contact, phone, email, address, tax/business identifier (optional), notes, and status.
- FR-SUP-03: Supplier records link to purchase orders and purchase receipts.

### FR-CUST
- FR-CUST-01: Customer record is optional during a walk-in sale.
- FR-CUST-02: Store name, contact name, phone, email, address, and notes as appropriate.
- FR-CUST-03: Customer history shows linked sales.
- FR-CUST-04: Access to customer personal information is restricted to authorized roles.

### FR-REPORT
- FR-REPORT-01: Sales report supports date range, cashier, payment method, and status filters.
- FR-REPORT-02: Inventory report shows stock, reorder level, and inventory value.
- FR-REPORT-03: Product sales report shows quantities, revenue, and gross margin estimate.
- FR-REPORT-04: Cash closing report shows expected/count/difference.
- FR-REPORT-05: Purchases report supports supplier and date range.
- FR-REPORT-06: Reports can be exported to CSV.
- FR-REPORT-07: Reports identify the timezone and date range applied.

### FR-AUDIT
- FR-AUDIT-01: Log critical actions: login/security events where available, product price changes, inventory adjustments, sale posting/cancellation, refunds, purchase receiving, cash opening/closing, user/role changes, and settings changes.
- FR-AUDIT-02: Audit record includes actor, action, entity, entity ID, timestamp, reason where required, and metadata without secrets.
- FR-AUDIT-03: Audit records cannot be edited/deleted through the application.
- FR-AUDIT-04: Authorized users can search audit events.

### FR-SET
- FR-SET-01: Configure store name, address, contact, currency, timezone, receipt footer, and default payment methods.
- FR-SET-02: Configure product categories, brands, units, and reorder defaults.
- FR-SET-03: Configure discount permissions and stock policy.
- FR-SET-04: Manage users and roles.

### FR-BILL — Configurable SIAT billing module
- FR-BILL-01: The system must always include the SIAT billing functionality; activation is a configuration decision.
- FR-BILL-02: An ADMIN can set `billing_mode` to `INTERNAL_ONLY` (default) or `SIAT`. The change is audited and never modifies historical documents.
- FR-BILL-03: In `INTERNAL_ONLY` mode, sales issue `NOTA_VENTA_INTERNA` only and no SIAT service is contacted; fiscal fields are stored with zero tax.
- FR-BILL-04: In `SIAT` mode, each sale may issue a `FACTURA_SIAT` or an internal note, subject to a configurable default policy.
- FR-BILL-05: SIAT invoices include CUF, CUFD, sequential invoice number per branch/point of sale/modality, customer identification (NIT/CI), SIN catalog codes, net/IVA/total breakdown (IVA 13%), QR code, and regulatory legends.
- FR-BILL-06: The system manages the CUFD lifecycle: request, activation, validity control, exhaustion, expiry, and reporting of unused CUFDs.
- FR-BILL-07: The system supports significant events and contingency mode, queueing invoices offline and submitting them later.
- FR-BILL-08: The system generates the daily report reconciling issued/not-issued invoices, amounts by payment method, and events.
- FR-BILL-09: Invoice annulment is allowed within the regulatory window; outside it, a credit/debit note workflow applies.
- FR-BILL-10: SIN catalog mappings are maintained for products/services, units of measure, payment methods, and identity document types.
- FR-BILL-11: SIAT invoices and billing configuration changes are immutable/audited; mode switches preserve historical tax documents.
- FR-BILL-12: SIAT credentials and certificates are stored server-side only and never exposed to the client bundle.

## 6. Business rules
- BR-01: SKU is unique and required.
- BR-02: Barcode is unique when present.
- BR-03: Posted transactions are immutable; corrections are reversals.
- BR-04: A sale must not reduce inventory below zero under default policy.
- BR-05: The stock balance must equal the sum of inventory movement deltas, subject to opening balance.
- BR-06: Stock movement and transaction posting must be atomic.
- BR-07: Price and cost are stored as decimal values with appropriate precision; do not use floating-point arithmetic for currency.
- BR-08: Sale price is captured on sale line; later price changes do not alter historical sales.
- BR-09: A cash session must be open before a cashier can post cash sales if register control is enabled.
- BR-10: Refund/cancellation requires reason and authorized role.
- BR-11: Quantities are positive on document lines; movement direction is represented by movement type/delta.
- BR-12: All timestamps are stored in UTC and displayed in configured store timezone.
- BR-13: **Inventory valuation uses Costo Promedio Ponderado móvil (CPP).** UEPS (LIFO) está descartado por no alinearse con normas contables/fiscales bolivianas (DS N° 24051, NC 2); PEPS (FIFO) se evita por alta fricción operativa en ferretería con productos físicamente indistinguibles (clavos, tornillos, codos PVC, cables, lijas). El método CPP refleja el costo promedio actual tras cada compra, protegiendo al dueño de vender por debajo del costo de reposición. La política de valuación es un parámetro global de gestión bloqueado (no modificable por usuarios sobre datos históricos). En cada `venta_detalle`, se almacena `precio_unitario_venta` y `costo_promedio_momento` para congelar la utilidad bruta histórica. Precisión: `DECIMAL(18,6)` para costos unitarios, `DECIMAL(18,2)` para importes finales.
- BR-14: Discounts and manual price overrides are auditable.
- BR-15: Billing is configurable, not mandatory: `billing_mode = INTERNAL_ONLY` is the default; the client may activate `SIAT` at any time. Activating or deactivating billing never rewrites historical documents.
- BR-16: SIAT invoices are immutable and correlative; gaps must be reported or justified per SIAT rules, and annulment outside the regulatory window requires a credit/debit note.
- BR-17: Only an ADMIN can change billing mode or SIAT configuration; every change is audited. SIAT credentials and certificates never leave the server.

## 7. Use cases
- UC-01 Authenticate
- UC-02 Open cash session
- UC-03 Search product
- UC-04 Complete sale
- UC-05 Cancel/return sale
- UC-06 Register inventory adjustment
- UC-07 Create purchase order
- UC-08 Receive purchase
- UC-09 Manage product
- UC-10 Manage supplier/customer
- UC-11 Close cash session
- UC-12 Review dashboard/reports
- UC-13 Manage users and permissions
- UC-14 Export report
- UC-15 Configure billing mode and SIAT settings (optional)
- UC-16 Issue SIAT invoice at POS (when billing mode is SIAT)
- UC-17 Manage SIAT contingency and daily report (when billing mode is SIAT)

## 8. User journeys
### Cashier sale
Login → open cash session → search/scan products → add quantities → verify totals → select payment → post sale → receipt → continue sale.

### Receiving inventory
Login → select supplier/purchase → enter received quantities and cost → confirm → inventory movement generated → purchase status updated → review receipt.

### Stock count
Select product/location → enter counted quantity → system calculates variance → enter reason → authorized approval → adjustment movement → audit record.

### Cash close
Review expected cash → count physical cash → enter count → system calculates difference → submit closing → manager reviews discrepancies.

## 9. Non-functional requirements
- NFR-01 Usability: core POS actions should be possible with minimal navigation and keyboard-friendly controls.
- NFR-02 Performance: product search target under 2 seconds for expected dataset; dashboard target under 5 seconds under normal load.
- NFR-03 Reliability: transaction posting must be atomic and protected against duplicate submission.
- NFR-04 Security: HTTPS, secure authentication, least privilege, server-side validation, RLS, no secrets in client bundle.
- NFR-05 Privacy: collect only necessary customer data; provide controlled access and retention practices.
- NFR-06 Availability: target availability depends on AWS Amplify/API Gateway/Lambda and Supabase **free-tier** limits; production owner must understand quotas, cold starts, and outage procedures. The deployment target is **$0/month**, so availability features that require paid services (provisioned concurrency, multi-region, WAF) are out of scope.
- NFR-07 Backup: establish automated database backup policy and periodic restore test. Free-tier backup guarantees must be checked before production.
- NFR-08 Auditability: critical operations are traceable.
- NFR-09 Maintainability: modular code, linting, type checking, tests, migrations, documented setup.
- NFR-10 Accessibility: keyboard navigation, labels, contrast, clear validation messages.
- NFR-11 Responsive: usable on desktop and tablet; mobile supported for selected workflows.
- NFR-12 Data integrity: database constraints, unique indexes, foreign keys, and transaction boundaries.
- NFR-13 Localization: all user-facing UI text, messages, and receipts must be in Spanish (mandatory for MVP); Bs currency; configurable timezone and date formats. Code identifiers and documentation may remain in English.
- NFR-14 Scalability: support initially one store and a modest product/transaction volume; avoid architecture that blocks future branches.

## 10. Assumptions and dependencies
- Store owner will provide product list, categories, opening stock, suppliers, prices, users, and business rules.
- The store has stable internet for cloud POS.
- A barcode scanner, if used, behaves as keyboard input.
- Receipt printer compatibility is validated during discovery.
- Local tax and invoicing rules are confirmed by business/accounting stakeholder.
- Deployment uses AWS Amplify Hosting (SPA), API Gateway/Lambda (transactions), and Amazon S3 (files when enabled); Supabase remains the database/auth platform. **The target running cost is $0/month using free-tier allowances.**
- AWS free-tier allowances for Amplify Hosting, API Gateway requests, and S3 expire after 12 months (Lambda requests/compute are always free); the owner must decide before month 12 whether to accept a small bill, reduce usage, or migrate.
- AWS and Supabase free tiers may have quotas, cold starts, restrictions, or backup limitations; verify before go-live.

## 11. Risks
- Incorrect opening inventory
- Inconsistent product units
- Staff bypassing procedures
- Network outages
- Free-tier limits or service changes
- Duplicate sales due to retry
- Unauthorized discounts or adjustments
- Unclear tax/invoice requirements
- Poor product data quality

## 12. MVP success metrics
- At least 95% of sales recorded in the system during pilot.
- Stock discrepancies reduced compared with baseline.
- Typical sale completed within 60 seconds for known products.
- 100% of posted sales linked to cashier and payment records.
- All stock adjustments include an authorized actor and reason.
- Owner can reconcile daily cash and sales from reports.
