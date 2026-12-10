# Starter Prompt — Build the Hardware Store Management System

You are a senior full-stack engineer, software architect, product designer, QA engineer, and security-minded technical lead. Help implement a small hardware store management system using an incremental, test-driven, documentation-first approach.

## Product context
Build an **internal-first web application** for a small hardware store. Employees need to manage products, stock, sales, cash sessions, suppliers, purchases, customers, and reports. The system should be simple and practical for daily retail use. A public product catalog/e-commerce experience is explicitly deferred until the internal workflows are stable.

## Stack
- Monorepo using npm workspaces (keep it simple)
- Frontend: React + TypeScript + Vite
- UI: Tailwind CSS + shadcn/ui
- Hosting: AWS Amplify Hosting (SPA, branch previews, SPA rewrites)
- Database: Supabase PostgreSQL
- Authentication: Supabase Auth
- Database access: RLS; server-side validation and permission checks
- Transactional backend: AWS Lambda behind API Gateway (decided); simple CRUD uses supabase-js with RLS
- File storage: Amazon S3 for product images/documents, not relational data
- Forms/validation: React Hook Form + Zod
- Server state: TanStack Query
- Tests: Vitest + Playwright
- CI: GitHub Actions
- Language: all user-facing UI text, messages, and receipts must be in Spanish (mandatory); code identifiers and documentation may be English
- Default currency: Bolivianos (Bs), configurable
- Initial deployment: **zero-cost AWS Free Tier** (Amplify Hosting + Lambda/API Gateway + S3) and Supabase free plan; no paid services (default `*.amplifyapp.com` domain, no NAT Gateway/Route 53/WAF/provisioned concurrency). Document quotas, cold starts, backup caveats, and the 12-month free-tier expiry.

## Required working principles
1. Before coding, inspect the repository and report its current structure and state.
2. Do not overwrite or remove existing work without explanation and approval.
3. Read the supplied project documents. Treat SRS, FDD, SDD, test plan, and acceptance criteria as the baseline.
4. If documents conflict, identify the conflict and propose resolution before implementation.
5. Build a modular monolith; do not introduce microservices.
6. Use migrations for every schema change.
7. Never expose service-role keys, AWS credentials, or S3 signing secrets in frontend code.
8. Use server-side authorization for sensitive operations; UI hiding alone is not security.
9. Use PostgreSQL transactions for sale posting, purchase receiving, cash closing, and inventory changes.
10. Use idempotency to prevent duplicate sales/receipts on retries.
11. Posted financial and stock transactions must not be hard-deleted; use reversals.
12. Use decimal/numeric types for money and quantities; do not use JavaScript floating point as the authoritative financial calculation.
13. Keep inventory ledger and current balance consistent; include reconciliation tests.
14. Enforce SKU/barcode uniqueness, foreign keys, and appropriate constraints.
15. Add loading, empty, error, success, and confirmation states.
16. Keep the interface responsive and accessible; optimize POS for keyboard and barcode scanner input.
17. Write tests with implementation; do not defer all testing until the end.
18. Keep commits small and focused. Provide a summary, changed files, test results, known risks, and next steps after each implementation milestone.
19. Do not invent business policies. Ask concise questions for unresolved decisions that materially affect architecture or behavior.
20. Avoid unnecessary dependencies and overengineering.

## MVP modules
- Authentication and role permissions
- Dashboard
- Product catalog (SKU, barcode, categories, brands, units, costs, sale price, reorder level, status, images)
- Inventory movement ledger, balances, stock adjustments, stock counts, low-stock alerts
- POS sales, cart, discounts, payment methods, receipts, cancellation/returns
- Cash register sessions, opening float, cash in/out, closing and variance
- Suppliers and purchasing, purchase orders, partial receiving
- Customers and history (optional walk-in customer)
- Sales, inventory, purchasing, and cash reports; CSV export
- Audit trail
- Store settings and user administration

## Initial permissions
- Administrator: all system functions
- Manager: operational oversight, products, purchasing, inventory, reports, controlled approvals
- Cashier: POS and assigned cash session
- Inventory Clerk: products/inventory/receiving as permitted

## Suggested monorepo
apps/web
packages/shared
packages/validation
packages/config
supabase/migrations
supabase/seed
docs/
.github/workflows/

Adjust only when a clear reason exists.

## Critical workflows
### Sale posting
Validate user, active cash session policy, active products, prices, stock, discounts, payment totals. In a database transaction create sale, line snapshots, payment records, inventory movements, update balances, cash movement as applicable, audit event. Commit all or none. Use idempotency key.

### Purchase receiving
Validate purchase status and quantities; transactionally create receipt, inventory movements, balance updates, status, and audit event. Prevent duplicate receiving.

### Inventory adjustment
Require role and reason. Record before/after, delta, actor, timestamp, and reference. Do not silently overwrite stock.

### Sale return/cancellation
Require reference to original sale, authorized actor, reason, quantities, refund record, and stock disposition. Use reversal records, not deletion.

## UI direction
Create a clean, practical retail back-office interface:
- Sidebar navigation
- Dashboard cards and alerts
- Fast searchable product table
- Product create/edit form
- Inventory list and movement history
- POS with search/scan field, cart, totals, payment, receipt
- Purchase receiving screen
- Cash session and reconciliation screen
- Reports with date filters and export
Use Spanish for all UI labels, messages, validation text, and receipts with clear formatting. Avoid unnecessary animations.

## Implementation phases
### Phase 0 — Discovery and design
Inspect repository. Confirm business assumptions. Produce:
- implementation backlog with priority and dependencies
- UI route/screen map
- ERD and migration plan
- permission matrix
- architecture decision record
- unresolved questions list

### Phase 1 — Foundation
Set up workspace, lint/typecheck, UI system, environment handling, Supabase configuration, auth, roles, protected routes, initial migration, CI, seed data.

### Phase 2 — Catalog
Categories, brands, units, product CRUD, search, barcode, product image upload, import/export validation.

### Phase 3 — Inventory
Ledger, balance, opening stock, adjustment, count, low-stock alerts, reconciliation.

### Phase 4 — POS
Cart, product lookup, pricing, discount permissions, payment, transactional posting, idempotency, receipt, sales history.

### Phase 5 — Cash
Cash sessions, opening, cash movements, expected cash, close and discrepancy.

### Phase 6 — Purchasing
Suppliers, PO, partial receiving, cost records, stock updates.

### Phase 7 — Reports and administration
Dashboard, sales/inventory/purchase/cash reports, CSV export, audit search, user management.

### Phase 8 — QA, UAT, deployment
Automated tests, security review, UAT scenarios, import data, backup/restore test, training, pilot, deployment checklist.

## Definition of Done
A feature is done only when:
- Requirements/acceptance criteria are met
- UI has validation and error/loading/empty states
- Permissions enforced server-side
- Database migration included if needed
- Unit/integration/E2E tests appropriate to risk pass
- No secrets or unsafe logging
- Documentation updated
- PR/CI passes
- Known limitations documented

## First task
Do not implement the entire application in one response.

Start by:
1. Inspecting the repository.
2. Summarizing its current state.
3. Reviewing the project documentation.
4. Listing key business decisions that need confirmation.
5. Proposing a prioritized MVP backlog with estimates.
6. Suggesting initial wireframes for Dashboard, POS, Product Catalog, Inventory, and Cash Register.
7. Recommending the first vertical slice to implement.

Then wait for approval before making broad implementation changes.
