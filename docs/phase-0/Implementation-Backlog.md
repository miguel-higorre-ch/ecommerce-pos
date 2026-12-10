# Implementation Backlog (MVP)

**Status:** Phase 0 deliverable
**Source:** Project-Implementation-Prompt.md phases, SRS FRs, Project-Plan estimates
**Priorities:** P0 = must-have for MVP, P1 = should-have, P2 = nice-to-have/deferred.
**Estimates** are person-days for one AI-assisted developer and are indicative.

## Phase 1 — Foundation

| ID | Story | Priority | Depends on | Est |
|---|---|---|---|---|
| F-01 | npm-workspace monorepo scaffold (`apps/web`, `packages/shared`, `packages/validation`, `supabase/`, `docs/`, `.github/`) | P0 | — | 1 |
| F-02 | TypeScript strict, lint (oxlint), format, Vitest, Playwright, CI pipeline | P0 | F-01 | 1 |
| F-03 | Tailwind + shadcn/ui, app shell, sidebar/topbar, Spanish string layer | P0 | F-01 | 1 |
| F-04 | Supabase local stack (`config.toml`), initial migration, `gen:types` | P0 | F-01 | 1 |
| F-05 | Supabase Auth, `profiles` + roles, RLS baseline, protected routes, `/login` | P0 | F-04 | 2 |
| F-06 | Environment handling (`.env.example`), seed data, local db reset script | P0 | F-04 | 0.5 |
| F-07 | AWS Amplify Hosting app + `amplify.yml`, branch previews, SPA rewrites, production branch | P0 | F-02 | 1 |
| F-08 | Transactional API on API Gateway + Lambda (AWS SAM), `/api/*` rewrite, CloudWatch alarms | P0 | F-02 | 1.5 |

## Phase 2 — Catalog

| ID | Story | Priority | Depends on | Est |
|---|---|---|---|---|
| C-01 | Categories, brands, units CRUD | P0 | F-05 | 1 |
| C-02 | Products CRUD, validation, search by name/SKU/barcode (pg_trgm) | P0 | F-05 | 2 |
| C-03 | Product image upload to Amazon S3 (private bucket + pre-signed URLs) | P1 | C-02 | 1 |
| C-04 | CSV import/export with per-row error report | P1 | C-02 | 1.5 |
| C-05 | Price history + audit trigger on price change | P1 | C-02 | 0.5 |

## Phase 3 — Inventory

| ID | Story | Priority | Depends on | Est |
|---|---|---|---|---|
| I-01 | `inventory_balances` + `inventory_movements`, triggers, reconciliation | P0 | C-02 | 1 |
| I-02 | Inventory list + movement history UI | P0 | I-01 | 1 |
| I-03 | Adjust stock (mandatory reason, role-gated, atomic) | P0 | I-01 | 1 |
| I-04 | Stock count sheet + variance + confirm to adjustments | P1 | I-03 | 1.5 |
| I-05 | Opening stock movement + low-stock alerts | P0 | I-01 | 0.5 |
| I-06 | Reconciliation test (balance == sum of deltas) | P0 | I-01 | 0.5 |

## Phase 4 — POS

| ID | Story | Priority | Depends on | Est |
|---|---|---|---|---|
| P-01 | POS cart, search/scan, quantity (fractional units) | P0 | C-02 | 2 |
| P-02 | Discount rules by role/setting | P1 | P-01 | 1 |
| P-03 | Payment dialog: split payments, change, totals validation | P0 | P-01 | 1.5 |
| P-04 | `POST /api/sales` transactional posting, idempotency, weighted-average cost snapshot | P0 | I-01 | 2 |
| P-05 | Receipt render/print/PDF + reprint | P0 | P-04 | 1 |
| P-06 | Sales history + filters | P1 | P-04 | 1 |
| P-07 | Void/refund with reversal, stock disposition, audit | P1 | P-04 | 2 |

## Phase 5 — Cash

| ID | Story | Priority | Depends on | Est |
|---|---|---|---|---|
| K-01 | Open/close cash session (float, counted, variance) | P0 | P-04 | 1 |
| K-02 | Cash in/out movements | P1 | K-01 | 1 |
| K-03 | Expected cash calculation + close report | P0 | K-01 | 1 |
| K-04 | Manager review of sessions/variances | P1 | K-03 | 0.5 |

## Phase 6 — Purchasing

| ID | Story | Priority | Depends on | Est |
|---|---|---|---|---|
| U-01 | Suppliers CRUD | P0 | F-05 | 0.5 |
| U-02 | Purchase order create/edit/status | P0 | U-01 | 1.5 |
| U-03 | Receive goods (full/partial), weighted-average recompute, idempotency | P0 | I-01 | 2 |
| U-04 | Receiving history | P1 | U-03 | 0.5 |

## Phase 7 — Reports and Administration

| ID | Story | Priority | Depends on | Est |
|---|---|---|---|---|
| R-01 | Sales report with filters | P0 | P-04 | 1 |
| R-02 | Inventory valuation report (weighted average) | P0 | I-01 | 1 |
| R-03 | Purchases and cash reports | P1 | U-03, K-03 | 1 |
| R-04 | CSV export respecting filters/permissions | P1 | R-01..R-03 | 0.5 |
| R-05 | Audit log viewer with filters | P1 | F-05 | 1 |
| R-06 | Users and roles administration | P0 | F-05 | 1 |
| R-07 | Store settings (currency, tax text, receipt, thresholds, `billing_mode`) | P0 | F-05 | 1 |
| R-08 | Utilidad Real Operativa report (sales vs. `cost_snapshot`) | P1 | P-04 | 1 |
| R-09 | Simulador de Impacto Tributario report (IVA 13% + IT projection) | P1 | R-08 | 1 |

## Phase 8 — Billing / SIAT (configurable add-on)

**Priority:** P0 **when the client enables invoicing**; the module is built once and shipped disabled (`billing_mode = INTERNAL_ONLY`).
**Estimates are additional to the base MVP total.**

| ID | Story | Priority | Depends on | Est |
|---|---|---|---|---|
| B-01 | `BillingProvider` interface + `InternalReceiptProvider` extraction from current receipt flow | P0 | P-05 | 1 |
| B-02 | `billing_mode` setting (`INTERNAL_ONLY` default / `SIAT`) + admin UI + audit | P0 | R-07, B-01 | 1 |
| B-03 | SIAT settings screen: NIT, business name, economic activity, branch/POS, modality, environment (`TEST`/`PRODUCTION`), resolution, legend | P0 | B-02 | 1.5 |
| B-04 | SIN catalog mappings (product/service, unit, payment method, ID document) | P0 | B-03 | 1 |
| B-05 | CUFD lifecycle: request, activate, validity, exhaustion, expiry, unused reporting | P0 | B-03 | 1.5 |
| B-06 | CUF generation + SIAT invoice emission from POS (customer NIT/CI, net/IVA/total, QR, XML) | P0 | B-05, P-04 | 2 |
| B-07 | Contingency/significant events queue + replay and reconciliation | P1 | B-06 | 2 |
| B-08 | Daily report generation and submission | P1 | B-06 | 1 |
| B-09 | Annulment within window + credit/debit note workflow | P1 | B-06 | 1.5 |
| B-10 | Billing audit events, role guards, and immutable invoice policy | P0 | B-06 | 0.5 |
| B-11 | Mode-switch regression suite: historical documents unchanged, `INTERNAL_ONLY` makes no SIAT calls | P0 | B-02, B-06 | 0.5 |

## Phase 9 — QA, UAT, Deployment

| ID | Story | Priority | Depends on | Est |
|---|---|---|---|---|
| Q-01 | Unit tests: money, tax, permissions, costing | P0 | Phases 2–7 | 2 |
| Q-02 | Integration + RLS tests against local Supabase | P0 | Phases 2–7 | 2 |
| Q-03 | E2E Playwright: login, sale, adjustment, receiving, cash close | P0 | Phases 2–7 | 2 |
| Q-04 | Security review: secrets, RLS, Supabase advisors | P0 | Q-02 | 1 |
| Q-05 | Performance checks (search, concurrent sale) | P2 | Q-03 | 1 |
| Q-06 | UAT scenarios + defect fixes | P0 | Q-01..Q-04 | 3 |
| Q-07 | Production deploy on AWS Amplify + API Gateway/Lambda, backup/restore test, training, go-live checklist | P0 | Q-06 | 2 |

## Cross-cutting (applied within every story)

- Spanish UI text, loading/empty/error/success states, confirmation for destructive actions.
- Server-side permission checks; no secret in the client bundle.
- Audit event for critical actions; idempotency for posting operations.
- Migration + `gen:types` + tests included in the same change.

## Recommended first vertical slice

After Foundation, deliver **Auth + Products CRUD end-to-end** (F-05 → C-02): login, role guard, list/search, create/edit, RLS enforcement, and integration tests. It proves the full stack (monorepo, Supabase, RLS, Lambda/API Gateway boundary, Amplify Hosting, CI) before inventory and POS build on it.
