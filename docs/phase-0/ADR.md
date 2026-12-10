# Architecture Decision Record (ADR)

**Status:** Phase 0 deliverable. These decisions are approved for the MVP and supersede open wording in earlier drafts.

---

## ADR-001 — Internal-first application

**Context:** A public e-commerce experience would add payments, delivery, returns, and fraud handling before core store operations are reliable.

**Decision:** Build an internal staff application first. A read-only public catalog is Phase 2 and out of MVP scope.

**Consequences:** Smaller MVP, fewer security surfaces. Public catalog and online ordering are deferred.

---

## ADR-002 — Supabase PostgreSQL as source of truth; Amazon S3 for files

**Context:** The store needs relational data, auth, and file storage.

**Decision:** Supabase PostgreSQL stores all business data. Amazon S3 (private bucket) stores product images and documents. Files are served through short-lived pre-signed URLs under least-privilege IAM; S3 is never used as a database.

**Consequences:** One relational source of truth; files isolated from business data. Backup strategy covers PostgreSQL plus S3 versioning/lifecycle. No Vercel Blob dependency.

---

## ADR-003 — Transactional logic in AWS Lambda (API Gateway); CRUD via supabase-js + RLS

**Context:** Sale posting, receiving, and cash closing must be atomic and server-controlled. Simple CRUD does not need a custom API layer. The deployment target is AWS.

**Decision:**
- Multi-step/transactional operations run in **AWS Lambda** behind an **API Gateway HTTP API**, deployed as infrastructure as code with **AWS SAM** (server-side role checks, idempotency, atomic writes).
- Amplify Hosting rewrites `/api/*` to the API Gateway stage so the SPA uses same-origin requests.
- Simple CRUD (products, categories, suppliers, customers, reads) uses **supabase-js directly** with RLS and validation.

**Consequences:** Less boilerplate and latency for CRUD; a single, reviewable place for critical transactions. Lambda must never expose the service-role key to the browser and must re-check permissions. The current Vercel-style handler in `api/` is adapted to the Lambda event/response contract. Cold starts and CloudWatch observability become part of operations.

---

## ADR-004 — Weighted average costing

**Context:** Inventory valuation and margin reports need a documented costing method.

**Decision:** Use **weighted average cost**, maintained on `inventory_balances.average_cost` and snapshotted into `sale_items.cost_snapshot`.

**Consequences:** More accurate valuation when purchase costs fluctuate; receiving must recompute average cost inside the stock transaction. Latest-cost and FIFO are out of scope.

---

## ADR-005 — Split payments in MVP

**Context:** The SRS marked multiple payment records as "if approved"; the test plan already assumed split payments.

**Decision:** Support multiple payment records per sale (e.g., part cash, part card/QR).

**Consequences:** POS payment dialog and sale transaction must validate that payments sum to the total; cash-drawer math only counts cash.

---

## ADR-006 — npm-workspace monorepo; rebuild the scaffold

**Context:** The repository is a bare Vite React-JS template without TypeScript, Tailwind, Supabase, or workspace structure.

**Decision:** Rebuild as an **npm-workspace monorepo** matching the documented layout (`apps/web`, `packages/shared`, `packages/validation`, `supabase/`, `docs/`, `.github/workflows/`). Replace the template.

**Consequences:** A one-time restructure in Phase 1. The existing template files are not retained except repository-level ignores.

---

## ADR-007 — Local Supabase validation before any remote environment

**Context:** Schema, RLS, and transactional SQL are high-risk and easy to get wrong.

**Decision:** All migrations, RLS policies, seeds, and transactional workflows are applied and tested on a **local Supabase instance (Supabase CLI + Docker)** before being pushed to preview or production.

**Consequences:** Slower local setup (Docker required) but safer releases; integration/RLS tests target the local instance in CI where possible.

---

## ADR-008 — Spanish-only UI for MVP

**Context:** Staff are Spanish-speaking; English is not a launch requirement.

**Decision:** All user-facing UI text, messages, validation, and receipts are in **Spanish**. Code identifiers and documentation may remain English. i18n scaffolding is optional and must not delay shipping.

**Consequences:** No English translation work in MVP; string keys should still be centralized to allow future i18n.

---

## ADR-009 — Immutable posted transactions; corrections via reversal

**Context:** Financial and stock records must be trustworthy and auditable.

**Decision:** Posted sales, receipts, and movements are never hard-deleted or edited. Corrections are voids/refunds/reversals that create new records and stock movements.

**Consequences:** Every correction is traceable; reports must exclude cancelled/voided records while keeping them visible by status.

---

## ADR-010 — Cloud-first; offline POS deferred

**Context:** The counter has internet; offline sync adds substantial complexity.

**Decision:** The MVP is cloud-first with no offline POS. A paper fallback procedure covers outages.

**Consequences:** Counter operations depend on connectivity; offline queue/PWA is a later phase.

---

## ADR-011 — SIAT billing built once and activated by configuration

**Context:** The client does not issue invoices today but must be able to start billing under SIAT rules later without re-architecting sales, inventory, or reports. The business needs the freedom to decide when (or whether) to bill.

**Decision:**
- Ship the SIAT billing functionality as a first-class module from the start, behind a `BillingProvider` interface.
- `billing_mode` in `store_settings` controls activation: `INTERNAL_ONLY` (default) or `SIAT`. Only an ADMIN can switch it; every change is audited.
- `InternalReceiptProvider` handles note-of-sale receipts; `SiatAdapter` handles CUFD/CUF lifecycle, invoice emission, contingency, catalogs, daily reports, and annulment.
- Historical documents store their own `tipo_comprobante` and fiscal amounts, so switching modes never rewrites history.

**Consequences:** The MVP is slightly larger, but the client gets an operational choice with no future migration. SIAT credentials/certificates stay server-side and are only required when `SIAT` mode is activated. Fiscal validity must be confirmed with an accounting advisor before `PRODUCTION`.

---

## ADR-012 — AWS Amplify Hosting for the SPA; API Gateway + Lambda for the API

**Context:** The deployment platform is AWS. The application is a static React/Vite SPA with a small number of transactional endpoints. The team wants GitHub-connected builds, per-branch previews, managed HTTPS/CloudFront delivery, and a rollback path without operating servers.

**Decision:**
- Host the SPA on **AWS Amplify Hosting**, connected to the GitHub repository. `main` is production; feature branches get preview deployments.
- Build with a repository-root `amplify.yml`; publish `apps/web/dist`.
- Store frontend configuration in Amplify environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). Only public build-time values belong there.
- Configure Amplify rewrites: `/api/*` proxies to the API Gateway stage; all other unknown paths fall back to `/index.html` for client-side routing.
- Deploy the transactional API separately as **AWS Lambda + API Gateway (HTTP API)** using AWS SAM from GitHub Actions with an OIDC-assumed role (no long-lived AWS keys).
- Use **Amazon S3** for files when image upload is implemented.
- Prefer the AWS region closest to Bolivia (`sa-east-1` São Paulo) unless latency or service availability dictates otherwise.
- **Zero-cost constraint:** run entirely inside AWS Free Tier. Use the default `*.amplifyapp.com` domain (no Route 53), no NAT Gateway/provisioned concurrency/WAF/paid monitoring, ~10 CloudWatch alarms maximum, 7-day log retention, and AWS Budgets alerts at $0.01. Previews are created on demand so Amplify build minutes are not exhausted.

**Consequences:**
- `vercel.json` and the Vercel deployment model are removed; `api/` handlers must be adapted to the Lambda contract (or wrapped with a serverless adapter).
- Frontend and API have separate release steps; a release is only complete when both the Amplify build and the API stage are on the intended version.
- Rollback: Amplify can redeploy a previous successful build; API Gateway can shift the stage to a previous Lambda version/alias; database changes still use forward-fix/expand-contract.
- Costs/limits shift to Amplify build minutes and serving, API Gateway/Lambda requests, CloudWatch logs, and S3 storage — track them and set budget alarms.
- Amplify Hosting, API Gateway free requests, and S3 free storage are **12-month** allowances (Lambda requests/compute are always free). Before month 12 the owner must accept a small pay-as-you-go bill, reduce usage, or migrate; record the free-tier start date and set a month-10 reminder.
