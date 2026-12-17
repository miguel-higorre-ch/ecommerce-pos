# StoreOps

Internal management application for a small hardware store: POS, inventory, purchasing, customers, cash sessions, and reports.

## Stack

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS, React Router, TanStack Query, React Hook Form + Zod
- **Backend:** Supabase (PostgreSQL, Auth, RLS)
- **Hosting:** AWS Amplify Hosting (SPA, branch previews)
- **Transactions:** AWS Lambda behind API Gateway (source under `api/`)
- **Files:** Amazon S3 (private bucket, deferred until image upload)
- **UI language:** Spanish (MVP)
- **CI:** GitHub Actions

## Repository layout

```
store-ops/
  apps/pos/           POS React application
  packages/shared/    shared types, roles, permissions, money helpers
  packages/validation/ Zod schemas
  supabase/           config, migrations, seed
  e2e/                Playwright tests
  docs/               requirements, design, phase-0, manuals
  amplify.yml         AWS Amplify Hosting build specification
```

## Prerequisites

- Node.js LTS (>= 20) and npm
- Docker (for the local Supabase stack)
- Supabase CLI

## Setup

```bash
npm install
npm run supabase:start       # starts local Supabase (Docker) and resets the database
npm run db:reset             # applies migrations + seed without starting Supabase
npm run types:gen            # generates TypeScript types from the DB
cp apps/pos/.env.example apps/pos/.env.local
npm run dev
```

Local services (default ports): API `http://127.0.0.1:54321`, Studio `http://127.0.0.1:54323`, DB `54322`.

## Environment variables

Each app has its own `.env.example`; copy it to `.env.local` for local development. Production values are configured per Amplify app and branch (see `docs/implementation/Deployment-and-Rollback-Plan.md`).

**POS (`apps/pos/.env.example`)**

| Variable                  | Description                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| `VITE_SUPABASE_URL`       | Supabase API URL (local or remote)                                                         |
| `VITE_SUPABASE_ANON_KEY`  | Supabase anon key (safe in browser only with RLS)                                          |
| `VITE_STOREFRONT_URL`     | Optional public storefront URL fallback                                                    |
| `VITE_SHOW_DEMO_ACCOUNTS` | `true` shows the demo owner/cashier login panel (local/preview only; hidden unless `true`) |

**Storefront (`apps/storefront/.env.example`)**

| Variable                 | Description                                                                |
| ------------------------ | -------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`      | Supabase API URL (local or remote)                                         |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key (safe in browser only with RLS)                          |
| `VITE_CAPTCHA_PROVIDER`  | `turnstile` (default) or `hcaptcha`                                        |
| `VITE_CAPTCHA_SITE_KEY`  | Public captcha site key (secret stays in the Lambda)                       |
| `VITE_API_BASE_URL`      | Optional API base URL; leave empty in production to use same-origin `/api` |
| `VITE_STORE_WHATSAPP`    | Optional public WhatsApp number                                            |
| `VITE_STORE_ADDRESS`     | Optional public store address                                              |
| `VITE_STORE_HOURS`       | Optional public business hours                                             |

Never put the service-role key or any server secret in frontend environment variables. It belongs only in server-side environments (Lambda).

## Scripts

| Script                                     | Description                              |
| ------------------------------------------ | ---------------------------------------- |
| `npm run dev`                              | Start the web app                        |
| `npm run build`                            | Build all workspaces                     |
| `npm run lint`                             | Lint workspaces with oxlint              |
| `npm run typecheck`                        | Type-check all workspaces                |
| `npm run test`                             | Run unit tests (Vitest)                  |
| `npm run test:e2e`                         | Run Playwright tests                     |
| `npm run supabase:start` / `supabase:stop` | Start/reset or stop local Supabase       |
| `npm run db:reset`                         | Apply migrations + seed locally          |
| `npm run types:gen`                        | Generate DB types into `packages/shared` |

## Local demo accounts

After `supabase db reset`, the local seed creates these accounts for manual testing (password `password123`):

| Email                 | Role      |
| --------------------- | --------- |
| `owner@example.com`   | `ADMIN`   |
| `cashier@example.com` | `CASHIER` |

They are the same defaults used by the Playwright setup in `e2e/support/accounts.ts`. These credentials are **local development only**; never reuse them in a deployed environment.

## First administrator

New users get the `CASHIER` role by default (via the `auth.users` trigger). Promote the first administrator locally:

```sql
update public.profiles set role = 'ADMIN' where email = 'you@example.com';
```

Role changes are enforced by RLS; only an `ADMIN` can update profiles from the app once that screen ships.

## Implementation status

Implemented locally and covered by unit checks, database smoke tests, and browser flows:

- Phase 1 — foundation, auth, roles, protected routes, CI
- Phase 2 — catalog, reference data, product CRUD
- Phase 3 — inventory ledger, adjustments, opening stock, stock counts
- Phase 4 — POS cart/search, role-based discounts, split payments, idempotent posting, receipts, sales history
- Phase 5 — cash sessions, cash in/out, expected cash, close and variance review

Known limitations:

- Product image upload (Amazon S3) and CSV import/export are deferred.
- Void/refund (P-07), purchasing (Phase 6), and reports/administration (Phase 7) are not implemented yet.
- Per OQ-11, a sale may post without an open cash session; when a session is open, cash movements are recorded automatically.
- The app bundle is not code-split yet.

## Local-first rule

Migrations, RLS policies, and transactional workflows must be applied and tested on the local Supabase instance (`supabase start` + `db:reset`) before being pushed to any remote project.

## Deployment

Both SPAs (POS and storefront) deploy independently on **AWS Amplify Hosting** using the repository-root `amplify.yml` with separate app roots (`apps/pos` and `apps/storefront`), separate domains, branch previews, and SPA fallback plus `/api/*` rewrites. Transactional endpoints run on **AWS Lambda behind API Gateway**, reached through each app's Amplify `/api/*` rewrite. Files use **Amazon S3** when image upload is implemented. The target running cost is **$0/month inside AWS Free Tier**, with $0.01 billing alerts and no paid services (default `*.amplifyapp.com` domains, no NAT Gateway/Route 53/WAF/provisioned concurrency). Environment variables per app/branch and full configuration, rollback, and the free-tier budget are in `docs/implementation/Deployment-and-Rollback-Plan.md`.

## Documentation

See `docs/` — start with `docs/README.md` and `docs/phase-0/`.
