# Open Questions

**Status:** Phase 0 deliverable — items that still need owner/stakeholder input.
Decisions already closed (do not reopen unless requirements change): transaction host, CRUD path, costing method, split payments, monorepo rebuild, local Supabase validation, Spanish-only UI.

## 1. Business discovery (blocks data model assumptions or go-live, not Phase 1 scaffold)

| ID | Question | Why it matters | Owner |
|---|---|---|---|
| OQ-01 | How many products, and do they already have barcodes? | Search/indexing, import effort, scanner value | Store owner |
| OQ-02 | What hardware is at the counter (PC/tablet, receipt printer, scanner, cash drawer)? | Receipt format (80 mm vs A4), scanner input, cash session | Store owner |
| OQ-03 | Which payment methods are actually used (cash, card, transfer, QR)? | Payment-method config, cash-drawer math | Store owner |
| OQ-04 | Are tax/electronic-invoice documents legally required? | Possible certified-software integration; receipt content | Owner + accountant |
| OQ-05 | Is more than one register/cashier active at the same time? | Cash session model (`register` vs `cashier`) | Store owner |
| OQ-06 | Is more than one location or >5 staff expected within a year? | Multi-branch readiness (kept out of MVP) | Store owner |
| OQ-07 | Who maintains the system after go-live? | Handover, runbook, support model | Store owner |

## 2. Policy defaults to set in `store_settings` before Phase 5

| ID | Question | Default proposed |
|---|---|---|
| OQ-08 | Discount ceiling per role (Manager, Cashier) | Cashier 0%, Manager configurable, Admin unlimited |
| OQ-09 | Can Inventory Clerk edit product data? If so, which fields (never cost/price)? | Clerk may edit description/unit; never cost/price |
| OQ-10 | Negative stock policy | Blocked by default; owner can enable |
| OQ-11 | Cash-session requirement for sales | Required for cash sales; non-cash may post without session (confirm) |
| OQ-12 | Rounding rule for money and fractional quantities | Half-up to 2 decimals for Bs; confirm |
| OQ-13 | Receipt header/footer text and store legal data | Provided by owner |

## 3. Operations and compliance

| ID | Question | Default proposed |
|---|---|---|
| OQ-14 | RPO / RTO for backups | RPO 24 h, RTO 4 h (confirm budget for Supabase Pro) |
| OQ-15 | Backup retention period | 30 days (confirm) |
| OQ-16 | Customer data retention and deletion policy | Minimal data; export/delete on request |
| OQ-17 | Public catalog (Phase 2) timing and which products publish | Deferred; owner sets `published` flag later |
| OQ-18 | Offline/paper fallback procedure | Printed paper sheet during outages (confirm steps) |

## 4. Phase 1 prerequisites (technical, can proceed with defaults)

- Confirm Supabase free vs Pro plan for production (free tier pausing/backup limits).
- Confirm the **zero-cost AWS Free Tier** approach: Amplify build minutes/serving, Lambda, API Gateway, CloudWatch, and S3 allowances (most expire after 12 months).
- Confirm AWS region (default `sa-east-1`). Default `*.amplifyapp.com` domain keeps cost at $0; a custom domain/Route 53 zone would be a paid exception.
- Confirm AWS Budgets alert at **$0.01** and who receives it.
- Record the AWS free-tier start date and set a month-10 reminder to decide what happens when 12-month allowances expire.
- Confirm target Supabase region close to the store.

Until OQ-01..OQ-07 are answered, Phase 1 (foundation) and Phase 2 (catalog) can proceed with synthetic data; they do **not** block the scaffold, auth, or product schema. OQ-04 (tax/invoice) must be resolved before go-live and may affect receipt layout.
