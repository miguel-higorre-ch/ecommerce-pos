Act as a senior front-end engineer and UI/UX designer. Redesign the UI of an existing Bolivian hardware store (ferretería) system: an internal POS + inventory admin ("Ferro Norte") and a public e-commerce storefront. Make both look professional, consistent and production-ready.

STACK (do not change): npm workspaces monorepo, React 19 + TypeScript 5.9, Vite 8, React Router 7, TanStack React Query 5, Supabase (Postgres, Auth, RPC, Realtime). Keep all existing data fetching, routes, RPCs and business logic working. Only change presentation and UX unless stated. Work in small, reviewable commits and run typecheck/build after each phase.

LANGUAGE/LOCALE: UI in Spanish (Bolivia). Currency "Bs 1.234,50". Dates dd/MM/yyyy and 24h or "1:17 p. m." consistently via ONE shared formatter util. Timezone America/La_Paz.

PHASE 0 – Design system (shared package)
- Create design tokens (CSS variables / Tailwind theme if present): one brand primary (Ferro Norte orange, ensure AA contrast for text; use darker orange for text/links), neutral gray scale, semantic success/warning/danger/info, radius (8/12/16), spacing scale, shadows (sm/md/lg), type scale (Inter, 12–36px).
- Build reusable components: Button (primary/secondary/ghost/danger, loading, disabled), Badge, Card, Input, Select, Skeleton, EmptyState, Toast, Drawer/Sheet, Modal, QuantityStepper, PriceTag, StockBadge, Pagination.
- Visible focus rings, AA contrast, 44px minimum touch targets, keyboard navigation, aria labels.

PHASE 1 – E-commerce storefront (priority)
Current problems: broken product images show alt text, plain text-only header, no add-to-cart on cards, no sort/filters/pagination, oversized cards, blue primary doesn't match the brand, no loading/empty/error states, no footer.
Implement:
1. Sticky header: logo, centered search with autocomplete, cart icon with item-count badge, links (Inicio, Catálogo, Contacto), WhatsApp button. Mobile: hamburger + search row.
2. Hero/value strip under header: "Retiro en tienda", "Envíos", "Pago con QR / Transferencia", store hours. Keep compact.
3. Catalog page: desktop left sidebar (categories, price range, "solo con stock", sort: relevancia/precio↑/precio↓/nombre); mobile = filter bottom sheet. Show result count and active filter chips with clear-all. Pagination or "Cargar más".
4. ProductCard: square image (aspect-ratio 1/1, object-fit cover, lazy loading, onError fallback to category-icon placeholder), category label, name clamped to 2 lines, price (large) + unit, StockBadge (Disponible / Pocas unidades / Agotado), "Agregar" button with quantity stepper after first add. Out of stock = disabled with "Avisarme" or muted state. Hover elevation. Grid: 2 cols mobile, 3 tablet, 4 desktop.
5. Product detail page: image gallery, price, stock, description/specs, quantity + "Agregar al carrito", related products, sticky add-to-cart bar on mobile, breadcrumbs.
6. Cart drawer (mini-cart) + cart page: line items, stepper, remove, subtotal, free-text note, CTA "Finalizar pedido".
7. Checkout (single page): contact data, pickup vs delivery, payment method (QR / transferencia / pago en tienda), order summary, confirmation page with order number. Do not integrate a payment gateway; leave a clean PaymentMethod abstraction.
8. Skeleton loaders, empty states, error states with retry, toasts on add to cart.
9. Footer: address, hours, map link, contact, payment methods.
10. SEO basics: titles, meta descriptions, semantic HTML, Open Graph.

PHASE 2 – POS/Admin dashboard polish
- If no cash register is open: show a prominent warning banner at top with "Abrir caja" button; disable/tooltip the "Punto de venta" button.
- Replace the single-bar "Tendencia de ventas" with a proper line/column chart (fallback to a compact stat when only one day of data).
- Payment methods: hide or de-emphasize zero values; use a donut or stacked bar.
- Low-stock KPI card: clickable, shows top 3–5 product names and a "Reponer" link to purchases.
- Remove the timezone and "Solo notas internas" chips from the header (move to settings/user menu).
- Use the single date formatter everywhere (no "12-15" vs "2026-12-15" mix).
- Fill empty space in "Ventas recientes" (min-height or show last 5 + link); make rows clickable.
- Limit orange to primary actions and active nav state; use semantic colors for status. Improve table density, sticky headers, hover rows.
- Responsive sidebar (collapsible) and basic dark-friendly tokens.

DELIVERABLES
- Updated code, plus a short CHANGELOG.md listing what changed per phase and any follow-ups.
- Before/after screenshots (desktop 1440px and mobile 390px) for catalog, product detail, cart, checkout and POS dashboard.
- Lighthouse accessibility ≥ 95 on storefront pages.
- Do not introduce new heavy dependencies without justification (prefer existing stack; a lightweight chart lib like Recharts is acceptable).
- Ask before making any breaking change to routes, DB schema or RPCs.