# Figma CSS Style Implementation Plan

**Branch:** `feat/figma-css-plan`  
**Figma Source:** `W6ONtNhvZldfpZSr2oJzr6` (`Page 1`, frames `01`–`07`)  
**Target Workspace:** `apps/web` (React 19 + TypeScript + Vite + Tailwind CSS v4)  
**Status:** Implemented — Phases 1–6 verified

---

## 1. Executive Summary

The Figma design defines an **industrial hardware-store counter ("Ferro Norte")** aesthetic built around:
- A **dark charcoal navigation rail** (`#181b20`) with warm umber/orange active states (`#38261f` / `#ff6720` / `#ff8953`).
- A **crisp cool off-white canvas** (`#f8f9fa`) with pure white bordered surfaces (`#ffffff`, `1px solid #e4e8eb`) instead of heavy drop shadows.
- **High-contrast safety orange primary actions** (`#ff6720` with `#181b20` bold text) and muted rust-orange accents (`#a33a0a`) for eyebrow kickers, unit conversions, and active chips.
- **Inter** for UI typography and **IBM Plex Mono** (`tabular-nums`) for prices (`Bs`), stock quantities, margins, conversions, and keyboard shortcuts.

Currently, `apps/web` uses default Tailwind CSS v4 (`@import 'tailwindcss';` in `apps/web/src/index.css`) with generic `slate-*` utilities across 23 TSX files, a light sidebar (`bg-white`), and no custom theme tokens, fonts, or icon set.

This plan outlines how to introduce the Figma design tokens and CSS system cleanly into `apps/web` in phased, reviewable steps.

---

## 2. Current Codebase vs. Figma Gap Analysis

| Layer | Current State (`apps/web`) | Figma Target (`W6ONtNhvZldfpZSr2oJzr6`) |
|---|---|---|
| **Theme & Tokens** | `apps/web/src/index.css` only sets `body` `#f1f5f9` / `#0f172a` and `@media print` for `#receipt`. No `@theme` or CSS custom properties. | Unified token palette: `#f8f9fa` canvas, `#181b20` rail/ink, `#e4e8eb` borders, `#ff6720` brand CTA, `#a33a0a` accent text, `#176549`/`#e9f6ef` success, `#9f332d`/`#fcebe8` low stock. |
| **Typography** | System UI sans stack (`ui-sans-serif, system-ui, ...`); no monospace font for numbers. | `Inter` (400, 500, 600, 700) for UI + `IBM Plex Mono` (500) for currency, quantities, margins, and codes. |
| **App Shell (`AppLayout.tsx`)** | `w-60` (`240px`) white sidebar, `slate-900` active pills, plain topbar with name + sign out. | `216px` dark sidebar (`#181b20`) with `FN` orange monogram, `OPERACIÓN` section label, `#38261f` active pill + `#ff6720` dot, bottom support/online indicator (`#53d4a0`), `64px` topbar with breadcrumbs, branch, bell, and operator chip. |
| **UI Primitives (`components/ui/*`)** | `Button` (`slate-900`, `rounded-md`, `h-10`), `Card` (`rounded-xl`, `shadow-sm`), `Input`/`Select`/`Textarea` (`border-slate-300`, `rounded-md`). | Crisp `1px solid #e4e8eb` borders, `rounded-[7px]`–`rounded-[10px]`, `#ff6720` primary CTA with dark `#181b20` label, `#f8f9fa` / `#ffffff` inputs (`h-[40px]`–`h-[44px]`), `rounded-[14px]` elevated modals (`0 10px 30px rgba(18,20,23,.22)`). |
| **Pages & Features** | 23 files hardcode `slate-*` classes (`914` matches). Note: both `pages/LoginPage.tsx` and `features/auth/LoginPage.tsx` exist. | Token-driven surfaces, tables (`#f4f6f7` / `#f5f7f8` uppercase `10px` headers, `51px`–`55px` rows), KPI cards, status badges, and skeleton loaders (`07`). |
| **Icons** | No icon package installed. | Consistent `14px`–`21px` outline/duotone icons across nav, headers, search, POS rows, payment methods, and modals. |

---

## 3. Extracted Figma Design Tokens

### 3.1 Colors

```css
/* Surfaces & Canvas */
--color-canvas: #f8f9fa;
--color-surface: #ffffff;
--color-surface-subtle: #f4f6f7;
--color-surface-table-head: #f5f7f8;
--color-surface-muted: #edf0f2;
--color-surface-chip: #edf1f3;
--color-surface-hover: #fffaf7;
--color-surface-alert-row: #fffbf8;

/* Dark Sidebar Rail */
--color-rail: #181b20;
--color-rail-divider: #32363c;
--color-rail-active-bg: #38261f;
--color-rail-active-text: #ff8953;
--color-rail-text: #d3d8dd;
--color-rail-label: #98a3ad;
--color-rail-meta: #b9c1c8;
--color-rail-status: #bfc8cf;

/* Text Hierarchy */
--color-ink: #181b20;
--color-ink-secondary: #57656f;
--color-ink-tertiary: #3f515a;
--color-ink-subtle: #8f9aa3;

/* Borders */
--color-line: #e4e8eb;
--color-line-topbar: #e5e8ea;
--color-line-control: #b4bec5;

/* Brand & Accent (Safety Orange) */
--color-brand: #ff6720;
--color-brand-hover: #f44f0a;
--color-brand-ink: #181b20;
--color-accent-text: #a33a0a;
--color-accent-tint: #fff0e8;
--color-accent-border: #ffd1bc;
--color-accent-border-strong: #ff9a69;

/* Semantic Status */
--color-success-bg: #e9f6ef;
--color-success-text: #176549;
--color-success-dot: #2c996c;
--color-online-dot: #53d4a0;

--color-danger-bg: #fcebe8;
--color-danger-bg-alt: #fcebe4;
--color-danger-text: #9f332d;
```

### 3.2 Typography & Type Scale

- **UI Sans (`--font-sans`):** `'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif`
- **Numeric / Code Mono (`--font-mono`):** `'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace` (with `font-variant-numeric: tabular-nums`)

| Role | Size | Weight | Tracking / Color |
|---|---|---|---|
| Eyebrow / Kicker (`MOSTRADOR / CAJA 01`) | `10px` | `700` | `0.11em`–`0.13em`, uppercase, `#a33a0a` |
| Page Title (`h1`) | `34px` (`2.125rem`) | `700` | `-0.03em`, `#181b20` |
| Drawer / Modal Title (`h2`) | `26px` | `700` | `#181b20` |
| Section / Empty / Loading Title | `20px`–`22px` | `700` | `#181b20` |
| KPI Metric / Total | `24px`–`31px` | `500` (Mono) | `#181b20` (or `#a33a0a` for low-stock KPI) |
| Card / Table Title | `15px`–`16px` | `700` | `#181b20` |
| Body / Nav / Primary Row Title | `12px`–`13px` | `400`–`600` | `#181b20` / `#57656f` |
| Table Column Header | `10px` | `700` | uppercase, `#57656f` |
| SKU / Caption / Shortcut Hint | `10px`–`11px` | `400`–`600` | `#57656f` / `#3f515a` |

### 3.3 Radii, Spacing & Elevation

- **Radii:** `4px` (shortcut key inside CTA), `5px` (badges, kbd keys, sub-brand chips), `6px` (steppers, compact filters, inline notices), `7px` (buttons, nav links, modal option cards), `8px` (search bars, main POS CTA, empty states), `9px` (KPI cards, summary box, brand mark), `10px` (table/catalog containers), `14px` (modals).
- **Shadows (only for overlays):**
  - Side drawer (`03 · Cobro`): `-8px 0px 24px 0px rgba(18, 20, 23, 0.18)`
  - Modal (`04`, `05`): `0px 10px 30px 0px rgba(18, 20, 23, 0.22)`
- **Shell Dimensions:** Sidebar `216px` (`w-54`), Topbar `64px` (`h-16`), POS Right Cart Panel `406px` on `xl` screens.

---

## 4. Phased Implementation Plan

### Phase 1 — Design Tokens, Fonts & Base CSS (`apps/web`)
1. **Load fonts** (`Inter` 400/500/600/700 and `IBM Plex Mono` 500):
   - Option A (offline-resilient for POS): install `@fontsource/inter` and `@fontsource/ibm-plex-mono` and import in `apps/web/src/main.tsx`.
   - Option B (zero-dependency): add Google Fonts `<link>` in `apps/web/index.html` with system fallbacks.
2. **Define Tailwind v4 `@theme` and base utilities in `apps/web/src/index.css`**:
   - Add `@theme` tokens for all colors, fonts, radii, and shadows listed in Section 3.
   - Update `body` background to `var(--color-canvas)` (`#f8f9fa`) and text to `var(--color-ink)` (`#181b20`).
   - Add reusable utility classes / `@layer components` helpers only where repetitive patterns need consistency: `.font-numeric` (`font-mono tabular-nums`), `.eyebrow` (`10px` bold uppercase `#a33a0a`), `.kbd-chip`, and focus ring styling.
   - Preserve existing `@media print` `#receipt` rules.

### Phase 2 — Core UI Primitives (`apps/web/src/components/ui/`)
Update shared primitives so every existing page automatically inherits the visual language without breaking behavior or test selectors:
1. **`button.tsx`**:
   - `default` (primary CTA): `bg-brand text-brand-ink font-bold hover:bg-brand-hover` (`#ff6720` / `#181b20`)
   - `secondary` (dark chip/pill button): `bg-ink text-white hover:bg-ink/90`
   - `outline`: `border border-line bg-surface text-ink hover:bg-canvas`
   - `ghost`: `text-ink-tertiary hover:bg-surface-muted`
   - `danger`: `bg-danger-bg text-danger-text border border-danger-text/20 hover:bg-danger-bg-alt` (or solid danger variant for destructive confirmations)
   - Adjust radii (`rounded-[7px]`) and heights (`h-[38px]` default, `h-[34px]` sm, `h-[42px]` / `h-[46px]` lg).
2. **`card.tsx`**:
   - Remove default `shadow-sm` in favor of crisp `rounded-[10px] border border-line bg-surface`.
   - Align `CardHeader` (`border-b border-line px-4 py-3`), `CardTitle` (`text-[15px] font-bold text-ink`), `CardContent` (`p-4`).
3. **`input.tsx`, `select.tsx`, `textarea.tsx`, `label.tsx`**:
   - Borders `border-line` (`#e4e8eb`), focus ring `focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/20`, `rounded-[7px]`, placeholder `text-ink-secondary`.
4. **Add missing reusable primitives** (matching Figma patterns used across multiple modules):
   - `badge.tsx`: variants `neutral` (`#edf0f2`/`#3f515a`), `success` (`#e9f6ef`/`#176549`), `danger` (`#fcebe8`/`#9f332d`), `accent` (`#fff0e8`/`#a33a0a`).
   - `kpi-card.tsx`: metric card (`normal` white vs `alert` `#fffaf6`/`#ffd8c3`) with `IBM Plex Mono` value and icon tile.
   - `table.tsx` / `skeleton.tsx`: standardized `#f4f6f7` uppercase `10px` header, `1px solid #e4e8eb` row dividers, `51px` row height, and `07 · Carga del catálogo` height-preserving skeleton rows.
   - `page-header.tsx`: eyebrow kicker + `34px` (or responsive `28px`/`34px`) title + subtitle + right action slot.

### Phase 3 — Application Shell (`AppLayout.tsx` & Brand Identity)
1. **Sidebar (`w-[216px]` on `md+`)**:
   - Background `#181b20`, brand lockup with `#ff6720` `38×38` rounded-`[9px]` monogram + `FERRO NORTE` / `FERRETERÍA / BOLIVIA` (or dynamic store name from `i18n` / settings).
   - `OPERACIÓN` section label (`10px`, `#98a3ad`), active route pill (`bg-[#38261f] text-[#ff8953]` + `6px` `#ff6720` dot), inactive items (`text-[#d3d8dd]`).
   - Bottom support/status block with `#32363c` divider, user/role summary, and `#53d4a0` online status indicator.
   - Mobile navigation bar updated to match the dark rail / warm orange active pill on `<md` viewports.
2. **Topbar (`h-[64px]`)**:
   - White surface with `#e5e8ea` bottom border.
   - Left breadcrumb (`Operación / <Current Route>`), right operator pill, branch label, and sign-out action.
3. **Icons**:
   - Add `lucide-react` (or local SVGs stored in `apps/web/src/assets/icons/` — never temporary Figma MCP URLs) for sidebar, topbar, and action buttons.

### Phase 4 — Figma-Matched Priority Screens
Apply the design tokens and layout styles to the 7 screens directly represented in Figma:
1. **POS (`PosPage.tsx`, `PaymentDialog.tsx`, `ReceiptPage.tsx`)** — Frames `01`, `03`, `04`, `05`, `06`:
   - 2-column split on desktop (`flex-1` catalog + `406px` sticky white order panel with `border-l border-line`).
   - Search input with `F2` kbd chip, category/brand filter pills, product rows (`#fffaf7` highlight when in cart, unit conversion callout in `#a33a0a`, mono stock/price, `+` icon button).
   - Keyboard shortcut legend bar (`F2`, `F4`, `F9`).
   - Order panel: `#V-xxxx` header, `En curso` status pill, line items with `-`/`qty`/`+` stepper, unit badge, conversion banner, fiscal summary card, `#ff6720` `Cobrar` CTA, and empty-cart card (`06`).
   - `PaymentDialog.tsx`: option to style as slide-over drawer (`03 · Cobro`) or modal, with `#fff0e8` total callout, 3 payment method tiles (`Efectivo`, `QR`, `Tarjeta`), `Bs` input, change box, and completion receipt summary (`05`).
   - Unit conversion selector modal (`04`) styled to match when fractional/pack conversion is shown.
2. **Inventory (`InventoryPage.tsx`, `InventoryMovementsPage.tsx`, `StockCountsPage.tsx`, `StockCountSheetPage.tsx`)** — Frame `02` & `07`:
   - `ALMACÉN` eyebrow + `Inventario` header + `Exportar` / `Registrar entrada` actions.
   - 4 KPI summary cards (active products, inventory value in `Bs`, low-stock alert card `#fffaf6`/`#ffd8c3`, products with conversion).
   - Table styling with `#f4f6f7` header, mono numeric columns, `#fffbf8` highlight on low-stock rows, `Disponible` / `Stock bajo` badges, and `07` skeleton loading state.

### Phase 5 — Rollout Across Remaining Routes & Cleanup
1. **Remaining feature pages**:
   - `DashboardPage.tsx`, `ProductsPage.tsx`, `ProductDetailPage.tsx`, `ProductFormPage.tsx`, `ReferenceDataPage.tsx`, `SalesPage.tsx`, `CashPage.tsx`, `CashSessionDetailPage.tsx`, `SuppliersPage.tsx`, `ForbiddenPage.tsx`, `NotFoundPage.tsx`.
   - Replace remaining `slate-*` classes with semantic theme tokens and shared `PageHeader`, `Badge`, `Table`, and `Card` primitives.
2. **Login screen alignment**:
   - Reconcile `apps/web/src/pages/LoginPage.tsx` (used by `router.tsx`) and `apps/web/src/features/auth/LoginPage.tsx` (unused/duplicate) and style the active login page with the `#f8f9fa` canvas, `FN` orange monogram, `#e4e8eb` bordered card, and `#ff6720` submit CTA.

### Phase 6 — Verification
- Run `npm run typecheck` and `npm run build` in `apps/web`.
- Run unit tests (`npm test`) and Playwright E2E suite (`e2e/pos.spec.ts`, `e2e/cash.spec.ts`, `e2e/stock-count.spec.ts`, `e2e/smoke.spec.ts`) to ensure zero regressions in accessible roles, labels, and layout interactions.
- Manually verify print styles (`@media print` on `#receipt`), keyboard shortcuts (`F2`, `F4`, `F9`), and responsive `<md` breakpoints.

---

## 5. Resolved Decisions

1. **Scope of changes:** Full layout alignment applied (`216px` dark rail, `64px` breadcrumb topbar, `406px` POS cart panel, Inventory KPI cards, slide-over payment drawer, and token-driven styling across all routes).
2. **Font strategy:** Installed `@fontsource/inter` and `@fontsource/ibm-plex-mono` and imported them in `apps/web/src/main.tsx` for offline-resilient POS operation.
3. **Icons:** Vendored static SVGs in `apps/web/src/assets/icons/` (no temporary external URLs or runtime icon dependencies).
4. **Brand naming:** Updated `apps/web/index.html` and `apps/web/src/lib/i18n.ts` to `FERRO NORTE` / `FERRETERÍA / BOLIVIA`.
5. **Login & fallback pages:** Consolidated on `apps/web/src/pages/LoginPage.tsx`, styled `apps/web/src/pages/NotFoundPage.tsx` and `apps/web/src/pages/PlaceholderPage.tsx` with theme tokens, and aligned `apps/web/src/app/router.tsx` routes and capability guards.
