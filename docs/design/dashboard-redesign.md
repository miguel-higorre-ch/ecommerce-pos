# Dashboard UI/UX Modernization — FERRO NORTE
## Senior Product Designer & Frontend Architect Implementation Brief

### Role

Act as a Senior Product Designer, Senior UI/UX Engineer, and Frontend Architect specializing in modern SaaS applications, ERP platforms, Point of Sale (POS) systems, and Inventory Management Systems for retail businesses.

Your task is to redesign and improve the existing **FERRO NORTE — Ferretería / Bolivia** dashboard.

The objective is to transform the current dashboard into a professional, modern, intuitive, and operationally useful business dashboard.

This is an existing application. You must inspect the current implementation before making changes.

---

### 1. Project Context

FERRO NORTE is a hardware store management application that includes:

- Point of Sale (POS).
- Sales management.
- Product catalog.
- Inventory management.
- Purchase management.
- Supplier management.
- Customer management.
- Cash register management.
- Reports and analytics.
- Administration and system configuration.

The application is designed for a Bolivian hardware store.

Business-specific considerations:

- Currency: Bolivian Bolivianos (Bs).
- Locale: Spanish (es-BO).
- Business timezone: America/La_Paz.
- Product quantities must support appropriate units such as PZA, KG, M, LT, and other configured units.
- Inventory valuation uses CPP (Costo Promedio Ponderado), where applicable.
- The dashboard is primarily intended for store administrators and business operators.

### 2. Initial Technical Assessment

Before implementing anything:

1. Inspect the existing repository and project structure.
2. Identify the frontend framework, styling system, component library, and icon library.
3. Inspect the existing dashboard components and their dependencies.
4. Identify existing API endpoints, data models, hooks, and services.
5. Understand how sales, inventory, purchase orders, and cash registers are calculated.
6. Identify reusable components and existing design tokens.
7. Inspect responsive behavior.
8. Identify existing functionality that must be preserved.

Do not replace the existing architecture or introduce unnecessary dependencies.

If the application already uses React, TypeScript, Tailwind CSS, or an existing component library, maintain the established conventions.

Do not introduce a new backend, database, or external service just to improve the dashboard UI.

### 3. Visual Design Direction

Create a modern enterprise SaaS dashboard with a clean retail ERP aesthetic.

Design characteristics:

- Professional and minimalist.
- Clean visual hierarchy.
- Consistent spacing and alignment.
- Subtle shadows and borders.
- Refined card layouts.
- Excellent readability.
- Carefully selected accent colors.
- Consistent iconography.
- Responsive layout.
- Minimal unnecessary decoration.

#### Color palette

Use the existing FERRO NORTE orange identity as the primary accent.

Suggested design tokens:

- Primary: #F56B24
- Primary hover: #E85B18
- Sidebar background: #171D21
- Main background: #F7F8FA
- Card background: #FFFFFF
- Primary text: #20252B
- Secondary text: #64748B
- Border: #E5E7EB
- Success: #15803D
- Warning: #D97706
- Danger: #DC2626
- Information: #2563EB

Use semantic colors consistently.

Do not use orange for every element. Reserve it for primary actions, selected states, and important brand indicators.

#### Typography

Use Inter or the application's existing typography system.

Suggested hierarchy:

- Page title: 28–32px.
- Section titles: 17–19px.
- KPI values: 26–30px.
- Body text: 14px.
- Secondary information: 12–13px.

Ensure appropriate contrast and readability.

### 4. Dashboard Layout

Redesign the dashboard using the following information architecture.

#### A. Main Header

Include:

- Page title: Panel.
- Welcome message.
- Current user and role.
- Current business date.
- Business timezone.
- Date-range selector.
- Primary action: Punto de venta.
- Secondary action: Reportes.

Improve alignment and eliminate unnecessary visual clutter.

The header should be compact and consistent.

#### B. Business Performance KPIs

Create four primary KPI cards:

1. Ventas de hoy.
   - Total sales.
   - Number of completed transactions.
   - Comparison with the previous equivalent period, if available.

2. Transacciones.
   - Number of completed transactions.
   - Optional comparison with the previous period.

3. Ticket promedio.
   - Average transaction value.
   - Supporting information.

4. Estado de caja.
   - Current cash register status.
   - Open/closed state.
   - Opening balance and current expected balance when available.
   - Direct action to open or access the cash register.

KPI requirements:

- Consistent card dimensions.
- Clear typography hierarchy.
- Subtle semantic indicators.
- Optional icons.
- Small trend indicators where historical data supports them.
- Loading, empty, and error states.

Avoid showing fabricated percentage changes or historical comparisons.

#### C. Sales Analytics

Create a dedicated commercial performance section.

Include:

1. Sales trend chart.
   - Daily sales for the selected period.
   - Date-range filters.
   - Clear currency formatting.
   - Responsive visualization.

2. Best-selling products.
   - Top five products.
   - Product name.
   - SKU.
   - Units sold.
   - Revenue generated.
   - Visual comparison using progress bars.

3. Recent sales.
   - Receipt number.
   - Date and time.
   - Payment method.
   - Transaction status.
   - Total amount.
   - Link to transaction details.
   - Link to full sales history.

4. Payment methods distribution, if supported by the existing data.

Charts must use real application data.

If insufficient data exists, display an appropriate empty state instead of invented charts.

#### D. Inventory Health

Create a separate inventory overview section.

Include the following KPIs:

1. Active products.
2. Total available stock units.
3. Inventory valuation (CPP).
4. Low-stock products.
5. Out-of-stock products, when useful.

Clearly distinguish inventory quantity from inventory financial valuation.

Create an inventory alerts table with:

- Product name.
- SKU.
- Category.
- Available quantity.
- Minimum stock.
- Suggested replenishment quantity.
- Stock status.
- Action.

Prioritize alerts using the following severity:

- Critical: Out of stock.
- Warning: Below minimum stock.
- Normal: Healthy inventory.

Use consistent semantic badges.

Provide actions such as:

- Ver producto.
- Ver inventario.
- Reponer.
- Ver todas las alertas.

Only implement actions supported by the existing application.

#### E. Purchasing and Replenishment

Create a purchase orders overview.

Display:

- Pending purchase orders.
- Orders awaiting reception.
- Supplier.
- Order number.
- Creation date.
- Expected reception date, if available.
- Order status.
- Total amount.

Provide direct navigation to purchase order details.

When no pending orders exist, show a professional empty state with a concise explanation and relevant navigation action.

### 5. Sidebar Improvements

Refine the existing dark sidebar.

Maintain the FERRO NORTE logo and orange brand identity.

Organize navigation into the following groups:

GENERAL
- Panel

VENTAS
- Punto de venta
- Ventas
- Caja

INVENTARIO
- Productos
- Inventario
- Compras
- Proveedores

CLIENTES
- Clientes

ANÁLISIS
- Reportes

SISTEMA
- Administración

Requirements:

- Consistent Lucide icons.
- Improved active navigation state.
- Subtle hover transitions.
- Consistent icon alignment.
- Improved spacing.
- Collapsible sidebar on desktop if appropriate.
- Mobile navigation drawer.
- User profile and system status at the bottom.

Do not remove existing navigation destinations or permissions.

### 6. Interaction and UX Requirements

Make the dashboard operational, not merely informational.

Every interactive element must have a meaningful action.

Examples:

- Clicking Ventas de hoy navigates to filtered sales.
- Clicking Productos bajo stock navigates to inventory alerts.
- Clicking Estado de caja opens the cash register workflow.
- Clicking a recent receipt opens transaction details.
- Clicking a purchase order opens its details.
- Clicking Ver historial navigates to sales history.

Implement:

- Consistent button states.
- Hover and focus states.
- Loading skeletons.
- Empty states.
- Error states.
- Tooltips for ambiguous indicators.
- Confirmation dialogs where necessary.
- Clear feedback for completed actions.

Do not create decorative buttons that do nothing.

### 7. Responsive Design

Ensure the dashboard works correctly on:

**Desktop**
- Four KPI cards per row.
- Two-column analytics sections where appropriate.
- Full sidebar navigation.

**Tablet**
- Two KPI cards per row.
- Adapted two-column sections.
- Collapsible navigation.

**Mobile**
- One or two KPI cards per row depending on available width.
- Stacked dashboard sections.
- Mobile navigation drawer.
- Readable tables with responsive layouts or horizontal scrolling.
- Touch-friendly controls.

Avoid horizontal page overflow.

### 8. Data Integrity and Business Rules

This is a critical requirement.

Do not modify existing business logic simply to accommodate the new design.

Preserve existing calculations and validate the following distinctions:

- Gross sales vs. net sales.
- Discounts vs. refunds.
- Completed vs. cancelled transactions.
- Cash received vs. expected cash balance.
- Available stock vs. total stock.
- Low stock vs. out of stock.
- Pending purchase orders vs. received purchase orders.
- Inventory valuation using CPP.

Use existing backend services, hooks, and APIs.

Never hardcode dashboard metrics in production components.

Use realistic mock data only for isolated design previews or tests, and clearly separate it from production data.

Ensure correct Bolivian currency formatting and timezone handling.

### 9. Component Architecture

Refactor the dashboard into reusable components where appropriate.

Suggested structure:

- DashboardPage
- DashboardHeader
- DateRangeSelector
- KPIGrid
- KPICard
- CashRegisterStatusCard
- SalesAnalyticsSection
- SalesTrendChart
- BestSellingProducts
- RecentSalesTable
- InventoryOverview
- InventoryAlertsTable
- PurchaseOrdersOverview
- EmptyState
- LoadingState

Follow existing project conventions rather than forcing this exact structure.

Avoid unnecessarily large components and duplicated UI logic.

### 10. Accessibility

Follow practical WCAG 2.2 AA principles where applicable.

Requirements:

- Sufficient color contrast.
- Keyboard navigation.
- Visible focus indicators.
- Semantic HTML.
- Accessible button labels.
- Proper table headers.
- Do not communicate status through color alone.
- Accessible chart descriptions or summaries.

### 11. Performance

Keep the dashboard lightweight.

- Avoid unnecessary dependencies.
- Avoid unnecessary re-renders.
- Reuse existing components.
- Avoid fetching the same data multiple times.
- Use appropriate loading states.
- Optimize chart rendering.
- Keep responsive layouts performant.

Do not introduce complex state management if the current architecture does not require it.

### 12. Implementation Strategy

Implement the work in the following phases.

**Phase 1 — Assessment**
- Inspect existing implementation.
- Identify data sources.
- Identify reusable components.
- Document existing functionality and constraints.

**Phase 2 — Design System**
- Refine colors, typography, spacing, borders and shadows.
- Improve sidebar.
- Standardize cards, buttons, badges and tables.

**Phase 3 — Dashboard Redesign**
- Implement the new header.
- Implement KPI cards.
- Implement sales analytics.
- Implement inventory overview.
- Implement purchasing overview.

**Phase 4 — Interactions**
- Connect all components to real data.
- Implement navigation and actions.
- Add loading, empty and error states.

**Phase 5 — Responsive and Accessibility**
- Test desktop, tablet and mobile.
- Validate keyboard accessibility.
- Validate color contrast and overflow.

**Phase 6 — QA and Regression**
- Verify existing POS functionality.
- Verify sales and transaction navigation.
- Verify inventory calculations.
- Verify cash register status.
- Verify purchase order information.
- Verify role-based access.
- Check browser console errors.
- Run existing automated tests.
- Fix regressions introduced by the redesign.

### 13. Definition of Done

The implementation is complete when:

- The dashboard has a consistent, professional visual design.
- The FERRO NORTE identity is preserved.
- All KPI values come from existing data sources.
- Sales and inventory information is clearly separated.
- Critical stock alerts are easy to identify.
- Cash register status is immediately understandable.
- All interactive elements work.
- Empty, loading and error states are implemented.
- Desktop, tablet and mobile layouts work correctly.
- Existing application functionality remains intact.
- No unnecessary architectural changes have been introduced.
- Existing automated tests pass, or any pre-existing failures are documented.

### 14. Final Deliverables

At the end of implementation, provide:

1. Summary of the dashboard redesign.
2. Description of the main UX improvements.
3. List of modified and created components.
4. Explanation of data sources used.
5. List of new interactions and navigation actions.
6. Responsive design validation results.
7. Accessibility considerations.
8. Tests executed and their results.
9. Known limitations or remaining improvements.

### Final Instruction

Prioritize usability, information hierarchy, visual consistency, and business value.

Do not simply change colors or add decorative elements.

Think like a Senior Product Designer building a production-ready ERP dashboard for a real hardware store.

The final result should feel like a polished commercial SaaS product: professional, intuitive, reliable, and easy to operate during daily store activities.

**First inspect the existing application, then propose the implementation approach, and finally implement the redesign without breaking existing functionality.**