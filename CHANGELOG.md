# Changelog

## Phase 0 — Design system

- Added shared Ferro Norte design tokens and reusable UI controls in `packages/ui`.
- Added the development-only `/design-system` style guide for visual review.

## Phase 1 — Storefront presentation

- Added the Ferro Norte responsive storefront header, catalog hero, search suggestions, and cart drawer.
- Reworked catalog filtering, sorting, pagination, loading/error/empty states, and responsive product cards with image fallbacks and add-to-cart controls.
- Updated product detail, cart, and checkout actions to use the shared brand system; added related products, mobile add-to-cart, route metadata, and a configurable contact footer.
- Extended the shared dialog with a bottom-sheet drawer variant for mobile filters.
- Captured after-state storefront screenshots in `docs/design/phase1-screenshots/` for catalog, product detail, cart, and checkout at desktop/mobile widths.

## Phase 2 — POS dashboard polish

- Added a prominent no-open-cash warning and disabled point-of-sale action until a cash session is open.
- Replaced the sales bars with a responsive line chart and a one-day summary; payment methods now use a donut chart that omits zero-value methods.
- Made the low-stock KPI actionable with a three-product preview and replenishment link; made recent sale rows navigable and standardized dashboard date formatting.
- Removed the timezone and billing-mode header chips, improved KPI status colors and table density, and added sticky table headers.
- The POS shell already supported a collapsible desktop sidebar and mobile navigation; existing theme tokens already support dark-friendly surfaces.
- Added cash, QR, and card tender selection when staff marks an online order as paid at the store; only cash collection moves the drawer, and the legacy RPC call still defaults to cash.
- Made the low-stock and out-of-stock dashboard cards link to a new purchase order for roles with purchase-write access; other roles go to a permitted purchases or inventory page.

### Follow-ups

- Configure `VITE_STORE_WHATSAPP`, `VITE_STORE_ADDRESS`, and `VITE_STORE_HOURS` with approved store details.
- Capture before-state comparison screenshots and an authenticated POS dashboard desktop/mobile pair; the local POS session was on its login screen during this work.
- Complete Lighthouse accessibility measurement against the configured storefront data; the target remains 95+.
