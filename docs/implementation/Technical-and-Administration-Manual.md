# Technical & Administration Manual

## 1. Prerequisites
- Node.js LTS compatible with project toolchain
- npm
- Git
- Docker (required by the local Supabase stack)
- Supabase CLI
- Supabase project
- AWS account with Amplify Hosting app connected to the repository
- API Gateway/Lambda stack for the transactional API (AWS SAM)
- S3 private bucket configured if product images are used
- GitHub repository

## 2. Local setup
1. Clone repository.
2. Install dependencies using the lockfile.
3. Copy `.env.example` to local environment file.
4. Populate development-only credentials.
5. Start the local Supabase stack (`supabase start`).
6. Apply migrations and seed synthetic data against the local instance (`supabase db reset`).
7. Start frontend and API development server.
8. Run lint, typecheck, and tests (integration/RLS tests target the local Supabase instance).

Validate schema, RLS policies, and transactional workflows on the local Supabase instance first. Only deploy migrations to a remote Supabase project (preview or production) after they pass locally.

Never copy production secrets into local files committed to Git.

## 3. Environment variables
Use names documented in `.env.example`. Typical configuration may include:
- Public Supabase URL (`VITE_SUPABASE_URL`)
- Public anon key (`VITE_SUPABASE_ANON_KEY`, safe only with correctly configured RLS)
- Server-only Supabase service key (never exposed to browser or Amplify build variables)
- API base configuration for Lambda/API Gateway (`SUPABASE_URL`, `SUPABASE_ANON_KEY`)
- Optional `VITE_API_BASE_URL` when the API is not same-origin through Amplify
- S3 bucket name and signing configuration (server-side only, when images are enabled)
- Environment identifier
- Optional monitoring configuration (CloudWatch log group/alarms)
- **SIAT (only when billing is activated):** SIAT environment (`TEST`/`PRODUCTION`), API base URL, API key/token, certificate reference and passphrase — all server-side only, never exposed to the browser

## 4. Database administration
- All schema changes must be migration files.
- Do not edit production schema manually without a documented emergency procedure.
- Review migrations before applying.
- Seed only synthetic data outside production.
- Restrict production database credentials.
- Periodically reconcile inventory balance with ledger.

## 5. User administration
- Create users through approved authentication workflow.
- Assign least-privilege role.
- Disable access immediately when staff leave.
- Never share accounts.
- Review administrator accounts periodically.

## 6. Data import
- Prepare CSV template.
- Validate SKU uniqueness, barcode uniqueness, unit, price, cost, and category.
- Import to staging first.
- Review rejected rows.
- Verify product count and totals.
- Record opening inventory through an approved opening-stock process.
- Obtain owner sign-off.

## 7. Maintenance
- Review AWS Amplify, API Gateway/Lambda, CloudWatch, and Supabase quota and usage.
- Review CloudWatch error logs and alarms (Lambda errors, API 5xx, throttling).
- Update dependencies on a controlled schedule.
- Test backup restore periodically.
- Review access and security configuration (Supabase RLS, AWS IAM, S3 bucket policy).
- Monitor failed Amplify deployments, SAM stack failures, and database errors.
- Keep the Amplify `/api/*` rewrite pointed at the correct API Gateway stage after each release.
- Zero-cost operation: review the AWS free-tier usage page monthly, keep the $0.01 Budgets alert active, keep CloudWatch log retention at 7 days, and create Amplify previews on demand rather than on every commit.
- Record the AWS free-tier start date and review the 12-month expiry decision before month 10.

## 7b. Billing / SIAT administration (optional)
The billing module is always installed but disabled by default (`billing_mode = INTERNAL_ONLY`). Activate it only with owner approval and accounting validation.

**Activation procedure:**
1. Confirm the store's tax registration data (NIT, razón social, actividad económica, sucursal, punto de venta, modalidad).
2. Configure SIAT settings in `TEST` environment first.
3. Map SIN catalog codes for products, units, payment methods, and ID document types.
4. Run the issued-invoice smoke test in `TEST` and verify CUF, CUFD, QR, and totals.
5. Obtain accounting advisor sign-off.
6. Switch the environment to `PRODUCTION`, request a production CUFD, and audit the change.
7. Train cashiers on invoice vs. internal note and contingency procedure.

**Operational controls:**
- Only ADMIN can switch `billing_mode` or edit SIAT configuration.
- Monitor CUFD validity and exhaustion daily.
- Review the daily report before closing the day.
- Never edit invoice rows or certificates manually; use controlled RPCs.
- Keep contingency paper procedure available and reconcile queued invoices the next business day.

## 8. Incident handling
For suspected incorrect sale/stock data:
1. Stop repeated transaction attempts.
2. Identify transaction by receipt/request reference.
3. Check database records and audit logs.
4. Do not manually delete rows.
5. Use approved reversal/adjustment.
6. Document incident and corrective action.

For SIAT incidents (rejected invoices, CUFD issues, contingency):
1. Do not retry blindly or alter invoice numbering.
2. Check the SIAT response payload and audit log.
3. If CUFD is exhausted/expired, request a new one before issuing more invoices.
4. If the service is unavailable, use contingency mode and reconcile the queue later.
5. Escalate fiscal anomalies to the accounting advisor.

## 9. Backup and restore
Define and verify:
- Backup frequency and retention.
- Who can access backups.
- Recovery Point Objective (RPO).
- Recovery Time Objective (RTO).
- Restore procedure and test evidence.

Do not assume a free-tier service provides backups adequate for business-critical data. Confirm provider plan and capabilities and maintain an independent export strategy.

## 10. Support
Maintain a support log with date, issue, severity, user impact, steps to reproduce, resolution, and follow-up.
