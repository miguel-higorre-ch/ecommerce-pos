# Deployment & Rollback Plan

**Platform:** AWS Amplify Hosting (SPA) + API Gateway/Lambda (transactions) + Amazon S3 (files, deferred) + Supabase (PostgreSQL/Auth). Recommended AWS region: `sa-east-1` (São Paulo), subject to latency validation.

## 1. Environments
- Local: developer workstation; local Supabase instance (Supabase CLI + Docker); synthetic data; `npm run dev`.
- Preview: feature branch/PR; Amplify branch deployment plus an isolated Supabase project and API Gateway stage.
- Production: `main`; approved release; real business data; production Supabase project and API stage.

Migrations, RLS policies, and transactional workflows must be applied and tested on the local Supabase instance before being applied to a remote (preview or production) project.

## 2. AWS Amplify Hosting configuration
- Connect the GitHub repository to an Amplify app. `main` maps to production; other branches map to preview environments.
- Build with the repository-root `amplify.yml`; publish `apps/web/dist`.
- Set environment variables per branch in the Amplify console:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `VITE_CAPTCHA_PROVIDER` (`turnstile` or `hcaptcha`)
  - `VITE_CAPTCHA_SITE_KEY` (public site key; the secret stays in Lambda)
  - Optional `VITE_API_BASE_URL` only if the API is not same-origin.
- Never place the Supabase service-role key, captcha secret, AWS credentials, or SIAT certificates in Amplify variables; those are server-only.
- Configure Amplify rewrites (app-level settings):

| Source | Target | Purpose |
|---|---|---|
| `</api/(.*)>` | `https://<api-id>.execute-api.<region>.amazonaws.com/<stage>/$1` | Proxy transactional API to API Gateway |
| `</^[^.]+$\|\.(?!(css\|gif\|ico\|jpg\|js\|png\|txt\|svg\|woff\|woff2\|ttf\|map\|json\|webp)$)([^.]+$)/>` | `/index.html` | SPA fallback for React Router deep links |

- Keep `/api/*` out of the SPA fallback; verify a real POST and a deep link after each rewrite change.
- Keep the default `*.amplifyapp.com` domain with managed HTTPS to stay at $0. A custom domain is optional and only if its DNS cost is accepted separately (no Route 53 hosted zone in the zero-cost setup).
- Hashed assets can be cached long-term; `index.html` must not be cached aggressively.
- Amplify deployments are immutable: retain previous successful builds for rollback.

## 3. Transactional API deployment (AWS SAM)
- Source lives in `api/`; `serverless/template.yaml` (AWS SAM) defines the HTTP API, Lambda functions, routes, IAM role, log groups, and alarms.
- Lambda runtime: Node.js 20 or 22.
  - `SalesFunction`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
  - `OrdersFunction`: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CAPTCHA_PROVIDER`, `CAPTCHA_SECRET`, `ORDER_RATE_LIMIT_IP`, `ORDER_RATE_LIMIT_PHONE`, `ORDER_RATE_LIMIT_WINDOW_SECONDS`.
  - The service-role key is approved only for the orders handler (F1-23); it is never placed in the browser bundle. `anon`/`authenticated` no longer have `EXECUTE` on `create_order` (see `docs/implementation/F1-23-orders-endpoint.md`).
- API Gateway routes mirror the SDD (`POST /sales`, `POST /orders`, later receiving/cash/returns).
- The Vercel-style handler is adapted to the API Gateway v2 event/response contract (or wrapped with a serverless adapter). Response shape and status codes stay identical to the current API.
- Deploy from GitHub Actions using an OIDC-assumed AWS role — no long-lived access keys:
  - `sam build`
  - `sam deploy --stack-name storeops-api-<env> --parameter-overrides ...`
- Keep a `preview` and a `prod` stage/stack; Amplify branch rewrites target the matching stage.
- CloudWatch: 7-day log retention (zero-cost policy), at most ~10 alarms for Lambda errors/throttles and API 5xx rate.

## 4. Release workflow
1. Developer creates feature branch.
2. Run migrations and integration/RLS tests against a local Supabase instance.
3. Run lint, typecheck, unit, integration, and relevant E2E tests.
4. Open PR; review code and migration; Amplify preview + API preview stage deploy.
5. Stakeholder smoke test on the preview URL.
6. Merge approved PR.
7. Apply backward-compatible database migration using the approved process.
8. Deploy the API stack (`sam deploy`) and verify the stage.
9. Confirm the Amplify production build for `main` (automatic on merge) and the `/api/*` rewrite target.
10. Smoke test login, product search, POS test workflow if safe, reports, and permissions.
11. Monitor CloudWatch, Amplify deploy logs, and Supabase logs/usage.
12. Announce release and document the deployed versions (frontend commit, API stack, migration id).

## 5. Pre-deployment checklist
- [ ] PR reviewed
- [ ] CI green
- [ ] P0 tests green
- [ ] Migration reviewed
- [ ] Migration and RLS tests passed on local Supabase
- [ ] Backup/export verified
- [ ] Amplify environment variables confirmed per branch (Supabase, captcha site key)
- [ ] Amplify rewrite rules verified (`/api/*` proxy + SPA fallback)
- [ ] API Gateway stage and Lambda environment confirmed (including captcha secret and rate-limit values)
- [ ] `create_order` is executable only by `service_role`; the orders endpoint returns 201/400/403/429 in smoke tests
- [ ] CloudWatch alarms and log retention configured
- [ ] AWS Budgets alarm configured ($0.01 actual-cost alert) and free-tier usage alerts enabled
- [ ] Secrets not in client bundle or repository
- [ ] RLS and role tests pass
- [ ] UAT approved
- [ ] Release notes prepared
- [ ] Rollback owner identified
- [ ] Billing mode confirmed (`INTERNAL_ONLY` by default; `SIAT` only with owner/accounting approval)
- [ ] SIAT environment verified (`TEST` before `PRODUCTION`)
- [ ] SIAT credentials/certificates configured server-side and absent from client bundle
- [ ] CUFD availability and daily report checked when billing is active

## 6. Rollback
### Frontend (Amplify)
Use Amplify Hosting to redeploy the last known good build (or revert the offending commit and let Amplify rebuild). Confirm the rewrite target still points to a compatible API stage.

### API (API Gateway/Lambda)
- Redeploy the previous SAM stack or shift the API Gateway stage/alias back to the previous Lambda version.
- Keep the previous Lambda version and API stage available until the release is accepted.
- A failed `sam deploy` rolls back the CloudFormation stack automatically; verify the stage after rollback.

### Database
Prefer forward-fix migrations. Destructive migrations require backup and an explicit rollback strategy. Application rollback may not be safe if a migration is incompatible; use expand/contract:
1. Add new schema compatible with old and new code.
2. Deploy code using new schema.
3. Migrate data.
4. Remove old schema in a later release.

Frontend, API, and database versions must be checked together: roll back the API before the frontend if the new frontend depends on a new API contract.

## 7. Post-deployment smoke test
- Production/preview URL loads over HTTPS with a valid certificate
- Authentication and role routing
- Deep link reload (SPA fallback)
- `/api/*` request reaches API Gateway (401 without a token, expected response with one)
- Product search
- Dashboard
- Inventory page
- Receipt rendering
- Reports
- Cash session status
- CloudWatch and Amplify deploy logs free of errors
- Transaction integrity
- Billing mode flag and, when `SIAT` is active, invoice emission in `TEST` (or controlled verification without posting real fiscal documents)

Do not create unapproved real transactions as smoke tests. Use a designated test process or verify with non-posting checks.

## 8. Zero-cost policy (AWS Free Tier)

**Target: $0/month.** The deployment is sized to fit inside AWS Free Tier allowances. Exceeding them is a release blocker, not an accepted expense. Numbers below must be re-verified against current AWS terms before go-live.

### Free-tier budget
| Service | Allowance we rely on | Guardrail |
|---|---|---|
| Amplify Hosting | ~1,000 build minutes/month, 5 GB stored, 15 GB data served/month (12-month free tier) | Build on merge to `main`; previews on demand, not on every commit; keep bundle and assets small |
| Lambda | 1M requests + 400,000 GB-seconds/month (always free) | Node.js 20/22, 128–256 MB, short handlers, no provisioned concurrency |
| API Gateway (HTTP API) | 1M requests/month for the first 12 months | Only transactional endpoints use the API; CRUD stays on supabase-js + RLS |
| CloudWatch | Limited free metrics, alarms, and log ingestion | At most ~10 alarms, 7-day log retention, no per-request debug logging, no tokens/personal data |
| S3 (when enabled) | 5 GB storage, ~20k GET / ~2k PUT per month (12-month free tier) | Private bucket, lifecycle expiry for temporary uploads, compressed images |
| Supabase | Free plan | Verify database size, egress, backup, and inactivity-pausing limits |

### Services explicitly excluded because they would break $0
NAT Gateway, provisioned concurrency, RDS/ElastiCache, AWS WAF, Route 53 hosted zone or domain registration, CloudFront distributions outside Amplify, CloudTrail data events, GuardDuty/Security Hub paid features, VPC endpoints, and cross-region replication. Use the default `*.amplifyapp.com` domain; a custom domain is optional only if its DNS cost is accepted separately.

### Alarms and enforcement
- AWS Budgets: actual-cost alert at **$0.01** plus a forecast alert, emailed to the owner.
- Enable billing alerts and free-tier usage alerts in the AWS account.
- Monthly review of the Billing & Cost Management free-tier page (Amplify build minutes, Lambda/API requests, data transfer).
- When usage approaches a limit, first reduce build frequency/previews, shorten log retention, compress assets, and reduce API calls. Any paid upgrade requires explicit owner approval.

### The 12-month cliff
Amplify Hosting allowances, API Gateway HTTP API free requests, and S3 free storage are **12-month offers**; Lambda's request/compute allowance is **always free**. Before month 12 the owner must decide to accept a small pay-as-you-go bill, reduce usage further, or migrate hosting. Record the free-tier start date, set a month-10 reminder, and document the decision. Supabase free-tier limits apply independently.

## 9. Go-live
Start with a controlled pilot. Confirm product data and opening stock, train staff, run parallel reconciliation for an agreed period, and only then retire the previous process.
