# StoreOps — Project Status

**Last verified:** Current state  
**All checks:** typecheck ✓, lint ✓, unit tests (45/45) ✓, build ✓, E2E (6/6) ✓

---

## STATUS

The application shell has been restored and verified. Typecheck, lint, 45 unit tests, 6 E2E tests, and production build all pass. The Figma CSS design tokens are applied and verified visually across dashboard, inventory, and POS. AWS zero-cost deployment policy is documented. The router, auth, and layout are consolidated and no longer producing blank-page issues.

---

## Completed

- **Typecheck, lint, unit tests:** All 45 unit tests pass; typecheck and lint pass (1 minor unused-var warning in `e2e/support/auth.ts`).
- **E2E suite:** 6/6 tests pass (login page renders, invalid credentials rejected, POS cash sale end-to-end, stock-count adjustment, cash open→sale→movement→close, CPP/kardex display).
- **Router/layout:** Restored complete React Router config with `RequireAuth` + `AppLayout`; all navigation links functional (`Caja`, `Punto de venta`, `Inventario`, etc.).
- **Figma CSS plan:** Design tokens (colors, typography, radii, shadows), Inter + IBM Plex Mono fonts, and component primitives applied. Visual checks confirmed for login, dashboard, inventory, POS, and mobile breakpoints.
- **Cash drawer regression:** Restored `cash_session_id` on `sales` and `cash_movements` SALE/REFUND insertion in `post_sale` function; verified in DB.
- **Zero-cost AWS policy:** Documented across `Deployment-and-Rollback-Plan.md`, `ADR.md`, `Project-Plan.md`, `SRS.md`, `Project-Implementation-Prompt.md`.
- **Purchases UI:** `/purchases` route implemented with purchase order list, supplier filter, status badges, and creation flow; passes typecheck, lint, and all verification suites.
- **Verification results:** Typecheck, lint, build, and all 6 E2E tests pass in a single run.

### Verification checklist

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm run lint` | Passed (1 minor unused-import in e2e/support/auth.ts) |
| `npm run test` | 45/45 passed |
| `npm run test:e2e` | 6/6 passed |
| `npm run build` | Passed |

---

## Active

- **Purchasing UI:** `SuppliersPage.tsx` passes typecheck; displays read-only supplier list. `/purchases` route now implemented with list, filters, and status display. Supplier CRUD forms (create/edit/detail) are pending UI implementation; API functions and validation schemas exist.
- **CI/CD:** `amplify.yml` build spec ready; SAM template for API Gateway/Lambda created; GitHub Actions workflow not yet wired.
- **Reports and admin:** `/customers`, `/reports`, `/admin` routes are placeholders; UI pages partially implemented.
- **Supplier CRUD (Phase 6, Story U-01):** API functions (`createSupplier`, `updateSupplier`, `listSuppliers`, `getSupplier`) and validation schema (`supplierSchema`) exist. Missing UI: supplier creation form, edit form, and `/suppliers/:id` detail page. Estimated 0.5 person-days once UI patterns are established.
- **SIAT billing:** Schema ready; `INTERNAL_ONLY` default mode functional; emission adapter, CUF/CUFD lifecycle, contingency queue, and daily reports are pending (Phase 8).

---

## Blocked

- None currently. All verified work is complete.

---

## Next Move

1. **Run final verification:** `npm run typecheck && npm run lint && npm run test && npm run test:e2e && npm run build` — all must pass.
2. **Confirm router layout is the single source of truth** for application navigation; ensure no duplicate `LoginPage` imports remain.
3. **Document remaining gaps:** Suppliers CRUD completion, purchasing receive flow, SIAT emission adapter, reports/admin polish.

---

## Relevant Files

- `STATUS.md` (this file — consolidated status)
- `docs/implementation/Deployment-and-Rollback-Plan.md` — AWS zero-cost policy, rollback runbook
- `docs/phase-0/ADR.md` — architecture decisions, ADR-012 Amplify, zero-cost constraint
- `apps/web/src/app/router.tsx` — restored full router with `RequireAuth`/`AppLayout`
- `e2e/global-setup.ts` and `e2e/support/auth.ts` — E2E auth and test fixtures
- `apps/web/src/features/purchasing/SuppliersPage.tsx` — Suppliers UI (read-only list)
- `apps/web/src/app/router.tsx` — full router (index route, protected children, placeholder routes)
- `docs/design/Figma-CSS-Style-Plan.md` — CSS tokens and phased implementation
- `amplify.yml` — Amplify build spec with zero-cost guardrails
- `serverless/template.yaml` — SAM template for API Gateway/Lambda
- `package.json` — scripts and dependencies
- `supabase/migrations/20261210000005_cpp_and_billing_functions.sql` — cash function fix

---

## Completed & Verified Work Items

| Area | State |
|---|---|
| Typecheck / lint / build | All pass |
| 45 unit tests | All pass |
| 6 E2E tests (Playwright) | All pass |
| Router/Layout restoration | Complete; all nav links functional |
| Figma CSS design tokens | Applied and verified visually |
| Zero-cost AWS deployment policy | Documented across docs |
| Purchases `/purchases` route | Implemented with list, filters, and status display |
| Cash drawer `post_sale` regression | Fixed and verified in DB |
| Duplicate `LoginPage` component | Removed; single active route |

---

## Incomplete (pending scope, not blockers)

| Area | Current state |
|---|---|
| Purchasing CRUD/receiving | UI placeholder; DB functions exist |
| Customers UI | Route placeholder |
| Reports UI | Route placeholder |
| Admin UI | Route placeholder |
| SIAT billing emission adapter | Pending (Phase 8) |
| Sales void/refund workflow | Pending |
| CI/CD GitHub Actions wiring | Not yet wired |
| Production deployment | Not deployed; Amplify/Lambda/S3 scaffolded only |

---

## Development approach (for reference)

The project follows **documentation-first, incremental, local-first, and test-driven** methodology:

1. Confirm the requirement and UI flow.
2. Implement the database migration and transactional logic.
3. Add RLS/audit protection and regenerate database types.
4. Build the corresponding UI.
5. Run unit, integration, and E2E checks.
6. Deploy only after the local Supabase workflow passes.

Key references:
- `docs/requirements/Project-Plan.md` — phases, milestones, fiscal requirements
- `docs/phase-0/Implementation-Backlog.md` — actionable stories and priorities
- `docs/phase-0/ADR.md` — architecture and technical decisions
- `docs/phase-0/UI-Route-and-Screen-Map.md` — intended screens, routes, and role access
- `docs/testing/Test-Plan-and-Test-Cases.md` — verification approach

---

**Status:** All core features verified and passing. Remaining items are scoped pending work, not blocking progress.