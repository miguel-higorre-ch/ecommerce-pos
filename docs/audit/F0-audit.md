# F0 — Auditoría del sistema existente

> **Fecha:** 2026-12-11
> **Alcance:** F0-01 (esquema real), F0-02 (checkout del POS), F0-03 (roles/RLS) y mapeo del borrador de la sección 5 del plan.
> **Modo:** auditoría de solo lectura. No se modificaron migraciones, código de aplicación ni datos. No se ejecutaron `supabase db reset`, pruebas contra una base local ni comandos contra producción.
> **Fuentes primarias:** `supabase/migrations/*.sql`, `packages/shared/src/database.types.ts`, `apps/web/src/features/sales/*`, `api/sales.ts`, `serverless/template.yaml`, `package.json`, `.github/workflows/ci.yml`.
> **Nota posterior de rutas:** la auditoría se realizó cuando el POS estaba en `apps/web`. F0-04 lo movió después a `apps/pos`; las referencias a `apps/web` citadas abajo describen el estado auditado, no la ruta actual.
> **Estados usados:** **Verificado** (la realidad coincide con el supuesto), **Diferente** (la realidad difiere y el plan debe adaptarse) y **No verificado** (no hay evidencia suficiente en el repo).

---

## 0. Resumen ejecutivo

1. **El POS sí es un monorepo con workspaces, pero la app actual vive en `apps/web`, no en la raíz ni en `apps/pos`.** `packages/shared` y `packages/validation` ya existen desde antes de este plan.
2. **El esquema real tiene 30 tablas en `public`** (catálogo, inventario, ventas, caja, compras, fiscal/SIAT, perfiles). No existen `orders`, `order_items`, `stock_reservations`, `payments` ni `storefront_products`.
3. **El stock no es una columna de `products`.** Hay un libro mayor (`inventory_movements`) y un saldo cacheado por producto (`inventory_balances`). No hay sucursales ni almacenes: una sola ubicación lógica.
4. **El checkout del POS es base-de-datos-céntrico:** la Lambda (`api/sales.ts`) valida forma y sesión, pero toda la transacción real ocurre en la RPC `post_sale`. La Lambda no descuenta stock ni calcula precios.
5. **`post_sale` es reutilizable solo parcialmente** para convertir un pedido en venta: exige un usuario staff autenticado, usa el enum de pagos del POS, busca una sesión de caja abierta y recalcula precios con el precio *actual* del producto.
6. **Los roles no están en claims del JWT.** Viven en `public.profiles.role` (enum `app_role`) y se resuelven con la función `current_user_role()`, que devuelve `NULL` para usuarios inactivos. Todas las políticas RLS dependen de esa función.
7. **Hay una colisión directa de nombres en la sección 5:** el borrador propone `store_settings` como tabla clave/valor, pero el esquema real ya tiene `public.store_settings` como fila singleton con columnas fijas.
8. **Faltan piezas que el plan asume:** flag de publicación de productos, bucket de Storage para comprobantes, tablas/RPCs de pedidos, pruebas automatizadas de DB/RLS y despliegue automatizado de la Lambda.
9. **Decisiones del plan que necesitan aclaración o extracción:** D-09 (reutilizar el checkout) y D-11 (precisión monetaria real, que no es uniforme). D-12 (Storage de comprobantes) quedó decidido el 2026-12-11: Supabase Storage. El modelo de precios también quedó definido: `sale_price` es neto y es el precio final en Fase 1; el pedido congela los precios al crearse; MANAGER aprueba descuentos hasta 10 % y ADMIN hasta un tope configurable en `storefront_settings.admin_discount_limit`.
10. **Riesgo de seguridad detectado:** los comentarios de RLS dicen que los costos no son visibles para roles no financieros, pero los grants actuales permiten a cualquier usuario autenticado activo leer `products.cost_price` e `inventory_balances.average_cost`.

---

## 1. Supuestos de la sección 3

### 1.1 Matriz de estado

| # | Supuesto de la sección 3 | Estado | Hallazgo real | Evidencia |
|---|---|---|---|---|
| 1 | Nombre real de las tablas: productos, ventas, detalle, stock, clientes, caja, perfiles | **Verificado** | `products`, `sales`, `sale_items`, `inventory_balances`/`inventory_movements`, `customers`, `cash_registers`/`cash_sessions`/`cash_movements`, `profiles`. No existen tablas de pedidos online. | `supabase/migrations/20261201000006_products.sql`; `20261201000016_sales.sql`; `20261201000009_inventory.sql`; `20261210000001_fiscal_foundation.sql`; `20261201000019_cash.sql`; `20261201000003_profiles.sql`; `packages/shared/src/database.types.ts` |
| 2 | Dónde se guarda el stock y si maneja sucursales/almacenes | **Verificado** | Saldo cacheado en `inventory_balances` (`product_id` es PK) y libro mayor en `inventory_movements`. No hay `branch_id`, `warehouse_id`, `location_id` ni tabla de sucursales. | `20261201000009_inventory.sql:12-33`; `20261210000005_cpp_and_billing_functions.sql:12-80`; búsqueda sin resultados de `branch|warehouse|sucursal` en migraciones; `docs/README.md:36`; `docs/requirements/SRS.md:258` |
| 3 | Tipos de datos de los IDs | **Verificado** | Todos los IDs de dominio son `uuid` con `gen_random_uuid()`. Excepciones: `audit_logs.id` es `bigint generated always as identity`; `sales.receipt_number` es `text`; secuencias para recibos/facturas. | `20261201000006_products.sql:3`; `20261201000016_sales.sql:8,31,47`; `20261210000001_fiscal_foundation.sql:110`; `20261210000003_siat.sql:91` |
| 4 | Cantidades fraccionarias y unidades de medida | **Verificado (con brecha de enforcement)** | `units_of_measure.allows_fraction` existe y el seed marca `Metro`, `Kilogramo`, `Litro`, `Galón` como fraccionarios. Las cantidades son `numeric(12,3)` en productos, inventario, ventas y compras. **No hay validación** de `allows_fraction` en `post_sale` ni en el esquema Zod; la UI usa `step="0.001"` para todos los productos. | `20261201000005_reference_data.sql:19-28`; `supabase/seed.sql:37-47`; `20261201000016_sales.sql:37`; `apps/web/src/features/sales/PosPage.tsx:462-473`; `packages/validation/src/pos.ts:7-10` |
| 5 | Modelo de precios | **Diferente** | Un solo precio de venta por producto (`products.sale_price`, `numeric(12,2)`) y un costo (`cost_price`, `numeric(18,6)`). No hay listas de precios, precios por cliente ni tabla de descuentos. El descuento es manual por venta; `post_sale` limita a ADMIN sin tope, MANAGER al 10 % y CASHIER a 0. `store_settings.manager_discount_limit` existe pero **no se usa**. **Cliente 2026-12-11:** el precio final queda abierto a descuentos/promociones. El pedido congela los precios al crearse; MANAGER aprueba hasta 10 % y ADMIN hasta un tope configurable en `storefront_settings.admin_discount_limit`. | `20261201000006_products.sql:11-21`; `20261201000006_products.sql:35-44`; `20261210000005_cpp_and_billing_functions.sql:265-286`; `20261210000001_fiscal_foundation.sql:42-43` |
| 6 | Modelo de impuestos | **Diferente** | Existe `iva_rate` global (`store_settings`) y por producto (`products`), y snapshots fiscales en `sales`/`sale_items`. Pero con `billing_mode = INTERNAL_ONLY` (default) los montos fiscales se guardan en 0; `post_sale` **rechaza** operar en modo SIAT hasta que exista el emisor. **Cliente 2026-12-11:** `sale_price` es **neto** y se mantiene como **precio final hasta activar facturación**; en Fase 1 no se suma IVA. | `20261210000001_fiscal_foundation.sql:42-61,130-133`; `20261210000002_sales_purchases_fiscal.sql:10-52`; `20261210000005_cpp_and_billing_functions.sql:194-203,312-355,372-399` |
| 7 | Cómo está implementada la lógica de checkout (Lambda vs RPC) | **Diferente** | La lógica no está en la Lambda. `api/sales.ts` solo valida método, bearer, JSON y forma; luego llama a `post_sale`. Toda la transacción (precios, stock, recibos, pagos, caja) está en la RPC. | `api/sales.ts:25-91`; `supabase/migrations/20261210000005_cpp_and_billing_functions.sql:153-476` |
| 8 | Si el checkout es reutilizable para convertir pedidos en ventas | **Diferente** | Parcialmente. Reutiliza snapshots, stock, pagos, idempotencia y recibo; pero exige `auth.uid()` staff, rol ADMIN/MANAGER/CASHIER, métodos de pago del POS, busca una sesión de caja abierta y recalcula con el precio actual. Debe adaptarse para honrar los precios congelados del pedido; no acepta un actor explícito ni un canal. | `20261210000005_cpp_and_billing_functions.sql:186-192,305-308`; `20261201000016_sales.sql:2`; análisis §2.7 |
| 9 | Sistema de roles/permisos actual | **Verificado** | `public.profiles.role` es un enum `app_role` (`ADMIN`, `MANAGER`, `CASHIER`, `INVENTORY_CLERK`). `current_user_role()` es `security definer`, `stable`, y devuelve `NULL` si el perfil no existe o está inactivo. No hay custom claims ni `app_metadata`; el hook `custom_access_token` está comentado. | `20261201000003_profiles.sql:2-11`; `20261201000004_profiles_rls.sql:7-24`; `supabase/config.toml:291-294` |
| 10 | Ubicación actual del handler Lambda | **Verificado** | `api/sales.ts`, handler `api/sales.handler`, ruta `POST /sales`, runtime Node.js 22, empaquetado esbuild. La plantilla SAM está en `serverless/template.yaml`. | `api/sales.ts`; `serverless/template.yaml:41-63` |
| 11 | Cómo se despliega la Lambda | **No verificado** | Hay plantilla SAM y documentación de `sam build`/`sam deploy`, pero el CI solo ejecuta lint/typecheck/test/build; no hay job de despliegue ni evidencia de un stack desplegado. `STATUS.md` confirma que el despliegue no está conectado. | `serverless/template.yaml`; `docs/implementation/Deployment-and-Rollback-Plan.md:32-40`; `.github/workflows/ci.yml:8-22`; `STATUS.md:40,104-105` |
| 12 | Si el POS está en la raíz o en `apps/*` | **Diferente** | El POS está en `apps/web`. La raíz es el monorepo npm workspaces. No existe `apps/pos`. | `package.json:6-9`; `README.md:17-26`; `apps/web/package.json` |
| 13 | Existencia de pruebas, CI y linter | **Verificado** | CI en GitHub Actions (lint, format, typecheck, tests, build). Linter `oxlint`; formateador Prettier; unitarias con Vitest; E2E con Playwright (`pos`, `cash`, `stock-count`, `smoke`). | `.github/workflows/ci.yml:1-22`; `package.json` scripts; `apps/web/package.json`; `e2e/*.spec.ts` |
| 14 | Pruebas de base de datos / RLS | **No verificado** | No hay archivos de pruebas SQL/pgTAP en el repo. Las pruebas de RLS/DB se describen en documentación, pero no están automatizadas en CI. `REVIEW.md` reconoce “broader integration/RLS test automation” pendiente. | `REVIEW.md:17`; `docs/testing/Test-Plan-and-Test-Cases.md`; ausencia de `*.sql` de test fuera de migraciones |
| 15 | Convenciones de commits | **No verificado** | Solo hay un commit (`b08cebb Initial commit...`), que no sigue Conventional Commits. No se puede inferir una convención aplicada. | `git log --oneline` (1 commit); `AGENTS.md:8` exige Conventional Commits |
| 16 | D-11: montos en `numeric(12,2)`, nunca `float` | **Diferente** | La base usa `numeric`, pero la precisión no es uniforme: ventas y precios en `numeric(12,2)`, costos en `numeric(18,6)`, montos fiscales en `numeric(18,2)`. Los tipos generados de Supabase mapean `numeric` a `number` de TypeScript, y la UI opera con `number` para mostrar/calcular; el servidor recalcula. | `20261201000016_sales.sql:11-15,36-39`; `20261210000001_fiscal_foundation.sql:3-4,136-142`; `20261210000002_sales_purchases_fiscal.sql:15-17,50-51`; `packages/shared/src/database.types.ts:466`; `packages/shared/src/money.ts:4-7` |

**Cobertura de la lista original:** los 10 bullets de la sección 3 quedan cubiertos por las filas 1–15. Las filas 11, 14 y 15 separan “ubicación” de “despliegue”, “existencia de pruebas” de “pruebas de DB/RLS” y “CI/linter” de “commits”, para no dar por verificado lo que no lo está. La fila 16 documenta una decisión del plan afectada por la realidad.

### 1.2 Inventario de tablas reales (30 en `public`)

| Tabla | Propósito | PK | FKs principales / notas |
|---|---|---|---|
| `profiles` | Perfil de usuario y rol | `id uuid` → `auth.users(id)` | `role app_role`; `is_active`; trigger `on_auth_user_created` crea CASHIER |
| `categories` | Categorías | `id uuid` | `parent_id` → `categories(id)` |
| `brands` | Marcas | `id uuid` | — |
| `units_of_measure` | Unidades | `id uuid` | `allows_fraction boolean` |
| `products` | Catálogo | `id uuid` | `category_id` → `categories`; `brand_id` → `brands`; `unit_id` → `units_of_measure`; `created_by` → `profiles` |
| `product_price_history` | Historial de precios | `id uuid` | `product_id` → `products`; `changed_by` → `profiles` |
| `inventory_balances` | Saldo cacheado | `product_id uuid` | `product_id` → `products`; `quantity_on_hand numeric(12,3)`; `average_cost numeric(18,6)` |
| `inventory_movements` | Libro mayor de inventario | `id uuid` | `product_id` → `products`; `created_by` → `profiles`; `reference_id uuid` sin FK polimórfica |
| `stock_counts` | Cabecera de conteo físico | `id uuid` | `created_by`, `confirmed_by` → `profiles` |
| `stock_count_items` | Detalle de conteo | `id uuid` | `count_id` → `stock_counts`; `product_id` → `products` |
| `sales` | Venta / recibo | `id uuid` | `cashier_id` → `profiles`; `cash_session_id` → `cash_sessions`; `customer_id` → `customers`; `voided_by` → `profiles` |
| `sale_items` | Detalle de venta | `id uuid` | `sale_id` → `sales`; `product_id` → `products` |
| `sale_payments` | Pagos de la venta | `id uuid` | `sale_id` → `sales`; `method payment_method` |
| `cash_registers` | Cajas físicas | `id uuid` | — |
| `cash_sessions` | Turnos de caja | `id uuid` | `register_id` → `cash_registers`; `opened_by`/`closed_by` → `profiles` |
| `cash_movements` | Movimientos de caja | `id uuid` | `session_id` → `cash_sessions`; `created_by` → `profiles` |
| `suppliers` | Proveedores | `id uuid` | — |
| `purchase_orders` | Órdenes de compra | `id uuid` | `supplier_id` → `suppliers`; `created_by`/`cancelled_by` → `profiles` |
| `purchase_order_items` | Detalle de compra | `id uuid` | `purchase_order_id` → `purchase_orders`; `product_id` → `products` |
| `goods_receipts` | Recepciones | `id uuid` | `purchase_order_id` → `purchase_orders`; `supplier_id` → `suppliers`; `received_by` → `profiles` |
| `goods_receipt_items` | Detalle de recepción | `id uuid` | `receipt_id` → `goods_receipts`; `purchase_order_item_id` → `purchase_order_items`; `product_id` → `products` |
| `customers` | Clientes | `id uuid` | `created_by` → `profiles`; `doc_type` check incluye `CI`, `NIT`, `PASSPORT`, `FOREIGN_ID`, `OTHER` |
| `store_settings` | Configuración singleton | `id boolean` (`true`) | `updated_by` → `profiles`; columnas fijas, **no** clave/valor |
| `audit_logs` | Auditoría append-only | `id bigint identity` | `actor_id` → `profiles` |
| `siat_settings` | Configuración SIAT singleton | `id boolean` (`true`) | `updated_by` → `profiles`; `branch_code`/`pos_code` son datos fiscales, no sucursales |
| `siat_cufd` | Códigos CUFD | `id uuid` | — |
| `siat_catalog_mappings` | Mapeos al catálogo SIN | `id uuid` | `entity_id` genérico, sin FK |
| `siat_invoices` | Facturas SIAT | `id uuid` | `sale_id` → `sales` (unique); `cufd_id` → `siat_cufd`; `voided_by` → `profiles` |
| `siat_contingency_events` | Eventos de contingencia | `id uuid` | `created_by` → `profiles` |
| `siat_daily_reports` | Reportes diarios | `id uuid` | `cufd_id` → `siat_cufd` |

**Evidencia:** las definiciones están en `supabase/migrations/20261201000003_profiles.sql`, `20261201000005_reference_data.sql`, `20261201000006_products.sql`, `20261201000009_inventory.sql`, `20261201000012_stock_counts.sql`, `20261201000016_sales.sql`, `20261201000019_cash.sql`, `20261201000022_purchasing.sql`, `20261210000001_fiscal_foundation.sql` y `20261210000003_siat.sql`. La lista coincide con las claves de `Database['public']['Tables']` en `packages/shared/src/database.types.ts:25-723`.

### 1.3 Stock: saldo cacheado + libro mayor, sin sucursales

- `inventory_balances` tiene una fila por producto (`product_id` es PK): `quantity_on_hand numeric(12,3)`, `average_cost numeric(18,6)` y `updated_at`.
- `inventory_movements` es el libro mayor: `movement_type` (`OPENING`, `PURCHASE`, `SALE`, `RETURN`, `ADJUSTMENT`, `DAMAGE`, `REVERSAL`), `quantity_delta`, `balance_before`, `balance_after`, costos (`unit_cost`, `total_cost`, `balance_cost`), `reference_type`/`reference_id` y `idempotency_key`.
- El trigger `apply_inventory_movement()` se ejecuta `before insert` en `inventory_movements`: crea el saldo si falta, bloquea la fila con `FOR UPDATE`, calcula `new_qty`, **rechaza negativos** con SQLSTATE `23514` y actualiza `inventory_balances`.
- No hay lotes, vencimientos ni ubicaciones. La única dimensión es `product_id`.
- `store_settings.allow_negative_stock` existe (default `false`) pero **no se consulta** en el trigger; el stock negativo siempre se rechaza.
- No existe todavía ninguna tabla de reservas. Para el e-commerce habrá que crear `stock_reservations` y calcular `disponible = quantity_on_hand − reservas activas`.

**Archivos:** `supabase/migrations/20261201000009_inventory.sql:12-63`; `20261210000005_cpp_and_billing_functions.sql:12-80`; `20261210000001_fiscal_foundation.sql:44,152-158`.

### 1.4 IDs, precisión y cantidades

- IDs: `uuid` en todo el dominio. `audit_logs` usa `bigint identity`. `sales.receipt_number` y `purchase_orders.order_number` son `text` con formato (`REC-000001`, `PO-000001`), no IDs.
- Cantidades: `numeric(12,3)` en `inventory_balances`, `inventory_movements`, `sale_items`, `purchase_order_items`, `goods_receipt_items`, `stock_count_items` y `products.minimum_stock`.
- Precios de venta: `numeric(12,2)`. Costos: `numeric(18,6)`. Montos fiscales (`monto_neto`, `monto_iva`, `monto_total`): `numeric(18,2)`. `sales.total` y `sale_payments.amount` siguen en `numeric(12,2)`.
- Los tipos generados de Supabase representan todos esos `numeric` como `number` de TypeScript. La convención del proyecto (`packages/shared/src/money.ts:4-7`) es que el servidor calcula y el cliente solo formatea; aun así, cualquier cálculo de carrito en el navegador es aritmética de punto flotante y no debe considerarse autoritativo.
- Unidades: `units_of_measure.allows_fraction`; el seed marca `PZA`, `CJA`, `ROLLO`, `BOLSA` como no fraccionarias y `M`, `KG`, `L`, `GAL` como fraccionarias. No hay una validación que impida vender 1,5 PZA.

### 1.5 Precios, descuentos e impuestos

- **Un solo precio de venta** (`products.sale_price`) y **un solo costo** (`products.cost_price`). No hay listas de precios, precios por volumen, cupones ni tabla de descuentos.
- `product_price_history` guarda `old_sale_price`, `new_sale_price`, `old_cost_price`, `new_cost_price`, `changed_by` y `changed_at`. El trigger de historial está en `20261201000008_catalog_triggers.sql` (no se detalla aquí).
- El descuento se aplica por venta en `post_sale`:
  - `CASHIER`: no puede aplicar descuento (`42501`).
  - `MANAGER`: tope 10 % del subtotal (hardcodeado).
  - `ADMIN`: sin tope explícito, solo `discount <= subtotal`.
  - `store_settings.manager_discount_limit` existe pero no se usa; el valor real es `0.10` fijo en la función.
- Impuestos:
  - `store_settings.iva_rate` default `0.13`; `products.iva_rate` default `0.13`.
  - `sales` guarda `billing_mode`, `tipo_comprobante`, `con_factura`, `monto_neto`, `monto_iva`, `monto_total` y snapshots de documento/cliente.
  - Con `INTERNAL_ONLY` (default), `post_sale` inserta `con_factura = false`, `tipo_comprobante = NOTA_VENTA_INTERNA` y los tres montos fiscales en `0`. La restricción `sales_fiscal_amounts` exige que, si no hay factura, los tres sean cero; si hay factura, `monto_total = monto_neto + monto_iva = total`.
  - `post_sale` **lanza excepción** si `billing_mode = SIAT`, porque el emisor aún no está implementado.
  - No hay cálculo de neto/IVA a partir de `sale_price`. **Decisión 2026-12-11:** `sale_price` es **neto** y se mantiene como **precio final hasta activar facturación**. En Fase 1 el POS/storefront cobra ese neto, `tax_total = 0` y no se suma IVA. Al activar SIAT se calcularán `monto_neto`/`monto_iva` y se definirá el redondeo.

**Archivos:** `supabase/migrations/20261201000006_products.sql:11-21,35-44`; `20261210000001_fiscal_foundation.sql:42-61,130-133`; `20261210000002_sales_purchases_fiscal.sql:10-52`; `20261210000005_cpp_and_billing_functions.sql:194-203,265-286,312-355,372-399`.

### 1.6 Clientes y caja

- `customers` es la tabla real de clientes: `doc_type` (`CI`, `NIT`, `PASSPORT`, `FOREIGN_ID`, `OTHER`), `doc_number` nullable, `name` obligatorio, `email`, `phone`, `address`, `notes`, `is_active`. Índice único `(doc_type, doc_number)` cuando `doc_number` no es null.
- `sales.customer_id` es nullable (venta de mostrador sin cliente). `post_sale` acepta `p_customer_id` opcional y copia `doc_type`, `doc_number` y `name` a la venta. **El POS actual no envía cliente**: `PosPage`/`PaymentDialog` no tienen selector y `postSale` no manda `p_customer_id`; por eso las ventas del POS quedan sin cliente.
- Caja: `cash_registers` (cajas), `cash_sessions` (turnos; índice único de una sesión `OPEN` por cajero) y `cash_movements` (`IN`, `OUT`, `SALE`, `REFUND`). `sales.cash_session_id` enlaza la venta con el turno.
- `post_sale` busca la sesión abierta de `auth.uid()`; si existe, registra un único movimiento de caja por el neto en efectivo (`pagos CASH − vuelto`). Si no hay sesión, la venta se registra igual (decisión OQ-11 del proyecto) y no hay movimiento de caja.

**Archivos:** `supabase/migrations/20261210000001_fiscal_foundation.sql:77-104`; `20261210000005_cpp_and_billing_functions.sql:233-242,305-355,421-462`; `20261201000019_cash.sql:5-50`; `apps/web/src/features/sales/PosPage.tsx`; `apps/web/src/features/sales/PaymentDialog.tsx`; `apps/web/src/features/sales/api.ts:58-91`.

### 1.7 Multi-sucursal

No hay soporte multi-sucursal ni multi-almacén en el esquema:

- No existe `branches`, `warehouses`, `locations` ni columnas `branch_id`/`warehouse_id` en `inventory_balances`, `inventory_movements`, `sales`, `products` ni `cash_*`.
- `siat_settings.branch_code` y `siat_settings.pos_code` son códigos fiscales para la numeración SIAT, no dimensiones de inventario.
- La documentación del proyecto lo confirma: “One store location initially; multi-branch support is future scope” (`docs/README.md:36`) y “support initially one store” (`docs/requirements/SRS.md:258`).

**Consecuencia:** el e-commerce Fase 1 no necesita `branch_id`. Si se agrega multi-sucursal, habría que rediseñar `inventory_balances` (PK compuesta `product_id, branch_id`), `inventory_movements` y reservas.

---

## 2. Checkout del POS: qué hace hoy, paso a paso

### 2.1 Flujo completo

```
POS (React)
  ├─ arma carrito con product_id + quantity
  ├─ calcula subtotal/total solo para mostrar
  ├─ abre PaymentDialog y valida con Zod
  └─ postSale(input)
       ├─ DEV:  supabase.rpc('post_sale', ...)
       └─ PROD: POST /api/sales  (Authorization: Bearer <access_token>)
                    └─ Lambda api/sales.ts
                         ├─ valida método, bearer, JSON y forma
                         ├─ supabase.auth.getUser()
                         └─ supabase.rpc('post_sale', ...)
                              └─ PostgreSQL: post_sale + trigger de inventario
```

**Evidencia:** `apps/web/src/features/sales/PosPage.tsx:158-161,576-590`; `apps/web/src/features/sales/PaymentDialog.tsx:70-95`; `apps/web/src/features/sales/api.ts:58-91`; `api/sales.ts:25-91`; `supabase/migrations/20261210000005_cpp_and_billing_functions.sql:153-476`.

### 2.2 Entrada del POS y validación en el cliente

- `PosPage` mantiene el carrito en estado local. Cada línea tiene `productId`, `sku`, `name`, `unitPrice`, `quantity`, `unitAbbreviation`, `stock`.
- El stock mostrado viene de `inventory_balances` (`useInventoryBalances`); el botón de agregar se deshabilita si `stock <= 0` y la cantidad se recorta a `[0, stock]`. Esto es solo UX: el servidor no confía en ese límite.
- `step="0.001"` en el input de cantidad, `min="0"` y `max={line.stock}` (`PosPage.tsx:462-473`).
- El subtotal/total se calculan con `lineTotal`, `cartSubtotal`, `cartTotal` (`apps/web/src/features/sales/utils.ts:3-21`), redondeando a centavos. Son valores de presentación.
- El descuento máximo del cliente replica el servidor: ADMIN = subtotal, MANAGER = 10 %, CASHIER = 0 (`utils.ts:23-28`).
- `PaymentDialog` valida con `checkoutSchema`:
  - `idempotencyKey`: string no vacío.
  - `items`: al menos 1; cada uno `product_id` UUID y `quantity > 0`.
  - `payments`: al menos 1; `method` en `CASH|CARD|QR|TRANSFER`; `amount > 0`; `reference` opcional máx. 120.
  - `discountTotal >= 0`; `notes` opcional máx. 500.
- El total se muestra con `formatCurrency` (BOB, es-BO) y se envía `discountTotal` junto con los ítems.

**Brechas del cliente:** no valida `allows_fraction`, no limita número de ítems ni cantidad máxima, no valida que el producto siga activo/publicado, no captura cliente y no incluye un captcha/rate limit.

**Archivos:** `apps/web/src/features/sales/PosPage.tsx:92-95,113-161,462-473,576-590`; `apps/web/src/features/sales/PaymentDialog.tsx:70-95`; `packages/validation/src/pos.ts:1-28`; `apps/web/src/features/sales/utils.ts`.

### 2.3 Validación y comportamiento de la Lambda

`api/sales.ts` (`handler`) hace, en orden:

1. Rechaza todo método distinto de `POST` con `405`.
2. Exige `Authorization: Bearer ...`; si no, `401`.
3. Lee `SUPABASE_URL`/`SUPABASE_ANON_KEY` (o `VITE_*`); si faltan, `500`.
4. Decodifica body base64 si aplica y parsea JSON; si falla, `400`.
5. Exige `idempotencyKey` string no vacío, `items` array no vacío y `payments` array no vacío; si no, `400`.
6. Crea un cliente Supabase con la **anon key** y el header del usuario; llama `auth.getUser()`; si no hay usuario, `401`.
7. Llama `supabase.rpc('post_sale', { p_idempotency_key, p_items, p_payments, p_discount_total, p_notes })`.
   - No envía `p_customer_id`.
   - No envía `p_notes` si no es string.
8. Si la RPC devuelve error: `42501` → HTTP 403; cualquier otro → HTTP 400, con `error.message`.
9. Si todo bien: `200 { saleId }`.

**La Lambda no hace:** cálculo de precios, verificación de stock, descuento de inventario, creación de recibos, pagos, caja, idempotencia real, captcha ni rate limiting. Todo eso está en la RPC o no existe.

**Archivos:** `api/sales.ts:25-91`; `serverless/template.yaml:41-63`.

### 2.4 `post_sale`: validaciones y transacción

`public.post_sale(p_idempotency_key text, p_items jsonb, p_payments jsonb, p_discount_total numeric default 0, p_notes text default null, p_customer_id uuid default null)` es `security definer`, `set search_path = public`, y devuelve `uuid` (el `sales.id`). Pasos:

1. **Sesión y rol:** exige `auth.uid()` no nulo y `current_user_role()` no nulo; solo `ADMIN`, `MANAGER` o `CASHIER`. Si no, `42501`.
2. **Modo de facturación:** lee `store_settings.billing_mode`; si es `SIAT`, lanza `22023` (“el emisor aún no está instalado”) y no vende. Default `INTERNAL_ONLY`.
3. **Idempotencia:** si ya existe una venta con `idempotency_key`, devuelve ese `id` sin crear nada. La tabla tiene unique en `idempotency_key`; el bloque `exception when unique_violation` vuelve a buscar y devuelve la existente.
4. **Forma de ítems/pagos:** ambos deben ser arrays no vacíos. Rechaza el mismo `product_id` repetido.
5. **Cliente opcional:** si `p_customer_id` no es null, debe existir y estar activo en `customers`; guarda la fila para snapshots.
6. **Descuento:** redondea a 2 decimales, rechaza negativo y mayor al subtotal; aplica límites por rol (CASHIER 0, MANAGER 10 %, ADMIN sin tope).
7. **Ítems:** para cada uno valida `product_id` no nulo, `quantity` no nulo y `> 0`; busca el producto y exige `is_active`; acumula `subtotal += round(product.sale_price * quantity, 2)`. **No bloquea la fila del producto** ni verifica stock en este punto.
8. **Total:** `total = subtotal − discount`.
9. **Pagos:** cada pago debe tener `amount > 0` y `method` en `CASH`, `CARD`, `QR`, `TRANSFER`; suma `paid`. Exige `paid >= total` (permite sobrepago y calcula vuelto).
10. **Caja:** busca una `cash_sessions` con `opened_by = auth.uid()` y `status = 'OPEN'`; puede ser null.
11. **Recibo:** `REC-` + `nextval('sale_receipt_seq')` con 6 dígitos.
12. **Cabecera:** inserta en `sales` con subtotal, descuento, total, pagado, vuelto, `cashier_id = auth.uid()`, `cash_session_id`, `idempotency_key`, notas, cliente y campos fiscales fijos de `INTERNAL_ONLY` (montos 0).
13. **Detalle + stock:** vuelve a leer cada producto (segunda lectura), calcula `line_total`, lee `average_cost` del saldo, inserta `sale_items` con snapshots (`sku`, `name`, `unit_price`, `quantity`, `line_total`, `cost_snapshot`, `iva_rate`, `sin_product_code`) e inserta un `inventory_movements` tipo `SALE` con `quantity_delta = -quantity`.
14. **Inventario:** el trigger `apply_inventory_movement` bloquea el saldo, valida que no quede negativo, actualiza `inventory_balances` y completa `balance_before`, `balance_after`, costos.
15. **Pagos:** inserta `sale_payments`; suma solo los `CASH` para el neto de caja.
16. **Caja:** si hay sesión abierta y `cash_net <> 0`, inserta un `cash_movements` `SALE` o `REFUND` por `pagos CASH − vuelto`.
17. **Retorno:** devuelve `sale_id`.

**Atomicidad:** todo ocurre dentro de una sola invocación de función; PostgreSQL ejecuta la función y sus triggers en una transacción. Si cualquier validación o el trigger de stock lanza excepción, se revierte la venta completa (cabecera, ítems, movimientos y pagos). No hay `BEGIN`/`COMMIT` explícitos en el código, y no deben agregarse dentro de la función.

**Concurrencia de stock:** dos ventas simultáneas del último ítem se serializan en la fila de `inventory_balances` por el `FOR UPDATE` del trigger. La segunda ve el saldo actualizado, calcula negativo y falla con `23514`; toda su venta se revierte. Esto es correcto para no vender stock inexistente.

**Riesgo de precios:** `post_sale` lee `products.sale_price` dos veces (para el subtotal y para el `line_total`), sin `FOR UPDATE` ni una sola lectura. Bajo `READ COMMITTED`, una actualización concurrente de precio entre ambas lecturas podría dejar `subtotal`/`total` distintos de la suma de `sale_items.line_total`. No se observó una prueba que cubra este caso. Para el e-commerce, el `create_order`/`convert_order_to_sale` debería leer precios una vez y/o bloquear las filas.

**Archivos:** `supabase/migrations/20261210000005_cpp_and_billing_functions.sql:153-476`; trigger `12-80`; `20261201000009_inventory.sql:19-33`; `20261201000016_sales.sql:7-53`; `20261210000002_sales_purchases_fiscal.sql:25-43`.

### 2.5 Registros que crea una venta

| Tabla | Cantidad | Condición |
|---|---:|---|
| `sales` | 1 | Siempre |
| `sale_items` | N (una por producto) | Siempre |
| `sale_payments` | M (una por pago) | Siempre |
| `inventory_movements` (`SALE`) | N (una por producto) | Siempre; el trigger actualiza `inventory_balances` |
| `cash_movements` (`SALE`/`REFUND`) | 0 o 1 | Solo si el cajero tiene una sesión de caja abierta y el neto en efectivo no es 0 |
| `customers` | 0 | No se crea cliente; solo se enlaza uno existente si se pasa `p_customer_id` |
| `orders` / `stock_reservations` | 0 | No existen todavía |

No se crea ningún registro de “orden” ni de “reserva”. Tampoco se escribe `audit_logs` por la venta (solo hay auditoría de `store_settings` y `siat_settings` en las migraciones revisadas).

### 2.6 Manejo de errores

- **Base de datos:** usa SQLSTATE:
  - `42501` para permisos/sesión.
  - `22023` para datos inválidos (producto inactivo, descuento, pagos, etc.).
  - `23514` para stock insuficiente (trigger).
- **Lambda:** solo distingue `42501` → 403; todo lo demás → 400. Por tanto, “stock insuficiente” (`23514`) sale como 400, no como 409; y un `unique_violation` no controlado saldría como 400.
- **Cliente:** `postSale` lee `payload.error` y lanza `Error`; `PaymentDialog` muestra el mensaje en un bloque rojo. No hay códigos de error estructurados ni reintentos automáticos.
- **Idempotencia:** si el cliente reintenta con la misma clave, la RPC devuelve la venta existente; el cliente navega al recibo existente.
- **Sesión inválida:** Lambda responde 401 si `getUser()` falla; el cliente muestra “Sesión requerida” (si no hay token, ni siquiera llama).
- **Errores no controlados:** si `fetch` falla o la respuesta no es JSON, el cliente lanza “No se pudo registrar la venta”. No hay logging estructurado en la Lambda más allá de CloudWatch.

### 2.7 ¿Es reutilizable para convertir un pedido en venta?

**Veredicto: reutilizable parcialmente, no de forma directa.** La lógica transaccional es valiosa, pero `post_sale` está acoplada al POS en cinco puntos: autenticación staff, enum de pagos, sesión de caja, política de descuentos y precio actual del producto.

| Aspecto | Hoy en `post_sale` | Para pedido → venta | Acción propuesta |
|---|---|---|---|
| Autenticación | Exige `auth.uid()` y rol `ADMIN/MANAGER/CASHIER` | La conversión la dispara staff; un cron/anon no puede llamarla | Mantener staff o extraer un núcleo con actor explícito; **no** invocar desde `pg_cron` sin refactor |
| Precio | Recalcula con `products.sale_price` actual | El pedido tiene `order_items.unit_price` neto congelado | **Decisión 2026-12-11:** honrar siempre el precio congelado en `create_order`; el núcleo debe aceptar esos precios leídos en servidor y no volver a calcular con el catálogo |
| Pagos | Enum `CASH/CARD/QR/TRANSFER` | Proveedores `manual_qr`, `manual_transfer`, `pay_at_store`, futuro gateway | Mapear a `sale_payments.method`; para gateway, agregar `provider` o un valor de enum |
| Caja | Busca sesión abierta y mueve efectivo | Un pago online por QR/transferencia no debe afectar el cajón | Mantener el movimiento solo para `pay_at_store`/`CASH`; verificar que QR/TRANSFER no generen `cash_net` |
| Descuento | Aplica topes por rol | El pedido puede tener total promocional distinto | Pasar el descuento ya validado; no confiar en el cliente. **Decisión 2026-12-11:** MANAGER hasta 10 %, ADMIN hasta `storefront_settings.admin_discount_limit`; CASHIER no aprueba promociones del storefront. La conversión debe validar estos límites porque hoy `post_sale` deja ADMIN sin tope |
| Cliente | Solo `p_customer_id`; snapshots desde `customers` | El checkout invitado tiene nombre/teléfono/email, sin `customers.id` | Crear/reutilizar `customers` o guardar snapshots directos; decidir regla de duplicados |
| Canal | No hay columna de canal | Se necesita distinguir venta online vs POS | Agregar `sales.channel` o usar `orders.sale_id` para reportes; decidir |
| Stock | Trigger descuenta stock real | La reserva no descuenta stock; puede haber venta en mostrador entretanto | Consumir/validar reservas y definir qué pasa si el stock ya no alcanza |
| Idempotencia | Clave única en `sales` | La conversión debe ser idempotente por pedido | Usar clave `order:<uuid>` o un `unique` en `orders.sale_id` |
| Recibo | Genera `REC-` secuencial | Correcto para una venta real | Mantener |
| Unidades | No valida `allows_fraction` | El pedido puede traer fracciones inválidas | Validar en `create_order` y/o en el núcleo |

**Qué extraer (propuesta, no implementada):**

1. **Núcleo interno** `post_sale_core(...)` que reciba explícitamente:
   - actor (`p_cashier_id`/`p_actor_id`) y rol ya validado;
   - ítems con el precio neto congelado en `create_order`;
   - pagos ya mapeados;
   - cliente/snapshots;
   - canal (`pos`/`online`);
   - clave de idempotencia;
   - flag para mover caja.
   Tanto `post_sale` (POS) como `convert_order_to_sale` (pedido) llamarían a ese núcleo.
2. **Alternativa mínima para Fase 1:** mantener `post_sale` y escribir `convert_order_to_sale(order_id)` como RPC `security definer` que:
   - valide que el pedido esté pagado (o sea `pay_at_store`);
   - bloquee el pedido y las reservas;
   - construya `p_items`/`p_payments` desde `order_items`/`order_payments`;
   - llame a `post_sale` con `auth.uid()` del staff;
   - actualice `orders.sale_id` y libere reservas;
   - sea idempotente (`orders.sale_id` unique / clave `order:<uuid>`).
   Esta alternativa es más rápida, pero **no cumple la decisión de precio congelado** mientras `post_sale` siga recalculando con el catálogo; tampoco resuelve por sí sola el tope configurable de ADMIN ni la caja. Para Fase 1 se requiere adaptar/extraer el núcleo, no solo envolver la función actual.
3. **No reutilizar la Lambda** para la conversión: es un wrapper HTTP de `post_sale`; la conversión debe ser una RPC de base de datos. La Lambda solo serviría si el staff dispara la conversión desde el POS y se añade una ruta específica.

**Riesgo principal y decisión:** si el producto cambia de precio después de `create_order`, la conversión debe seguir cobrando el precio neto congelado que vio y pagó el cliente. **Decisión 2026-12-11:** se honra el precio del pedido; no se recalcula ni se cobran diferencias al convertir. Como `post_sale` hoy recalcula con el catálogo, reutilizarlo sin adaptar el núcleo produciría un cobro incorrecto.

---

## 3. Identificación de “staff” y políticas RLS

### 3.1 Modelo de identidad

1. Supabase Auth crea usuarios en `auth.users`.
2. El trigger `on_auth_user_created` ejecuta `handle_new_user()` y crea una fila en `public.profiles` con:
   - `id = auth.users.id`;
   - `email`;
   - `full_name` desde `raw_user_meta_data` o el email;
   - `role = 'CASHIER'` por defecto.
3. Un ADMIN promueve roles actualizando `profiles.role` (la política de update es solo ADMIN).
4. `profiles.is_active` permite desactivar usuarios; `current_user_role()` devuelve `NULL` si `is_active = false`.
5. No hay claims personalizados en el JWT: `supabase/config.toml` tiene comentado `[auth.hook.custom_access_token]`. El rol se consulta en la base cada vez que una política lo necesita; la app lo cachea en memoria hasta el próximo login/recarga.
6. La app usa `RequireAuth` (hay sesión) y `RequireCapability` (matriz de roles en `packages/shared/src/permissions.ts`), pero eso es **UX**: la autoridad real es RLS + los chequeos dentro de las funciones `security definer`.

**Definición operativa:**

- **Staff:** usuario con `auth.uid()` no nulo y `public.current_user_role()` no nulo (perfil existente y activo).
- **Vendedor/cajero:** `current_user_role() in ('ADMIN','MANAGER','CASHIER')`; es el conjunto que `post_sale` acepta.
- **Inventario:** `ADMIN`, `MANAGER`, `INVENTORY_CLERK` para ajustes, conteos y recepción de compras.
- **Administración:** `ADMIN` para usuarios, configuración y SIAT.
- **Anon:** no tiene `auth.uid()`; no debe tener grants directos a tablas.

**Archivos:** `supabase/migrations/20261201000003_profiles.sql:2-54`; `20261201000004_profiles_rls.sql:7-24`; `supabase/config.toml:157-187,291-294`; `apps/web/src/features/auth/AuthProvider.tsx:39-69`; `apps/web/src/features/auth/RequireAuth.tsx`; `apps/web/src/features/auth/RequireCapability.tsx`; `packages/shared/src/roles.ts`; `packages/shared/src/permissions.ts`.

### 3.2 Matriz RLS por tabla

> “Anon” = rol `anon` de Supabase. “Staff” = `authenticated` con `current_user_role() is not null`. Los grants y las políticas se aplican juntos: una política no sirve si falta el `GRANT`.

| Tabla | Anon | Lectura staff | Escritura | Notas de política |
|---|---|---|---|---|
| `profiles` | Sin grants | Propio perfil o ADMIN (todos) | Solo ADMIN (update) | `FORCE RLS`; sin insert/delete para clientes; trigger crea perfiles |
| `categories`, `brands`, `units_of_measure` | Sin grants | Cualquier staff activo | ADMIN/MANAGER | `for all` con `using`/`with check` |
| `products` | Sin grants | Cualquier staff activo | ADMIN/MANAGER/INVENTORY_CLERK (insert/update); sin delete | Borrado lógico con `is_active` |
| `product_price_history` | Sin grants | ADMIN/MANAGER | Sin grants de escritura; trigger `security definer` | Contiene costos |
| `inventory_balances` | Sin grants | Cualquier staff activo | Sin grants; escritura solo por trigger/funciones | Grants por columna: `product_id`, `quantity_on_hand`, `updated_at`; luego se agrega `average_cost` a `authenticated` |
| `inventory_movements` | Sin grants | Cualquier staff activo | Sin grants; escritura solo por trigger/funciones | Libro mayor auditable |
| `stock_counts`, `stock_count_items` | Sin grants | ADMIN/MANAGER/INVENTORY_CLERK | Sin grants; RPCs `create/save/confirm` | Conteos inmutables fuera de DRAFT |
| `sales` | Sin grants | ADMIN/MANAGER (todas); CASHIER solo `cashier_id = auth.uid()` | Sin grants; solo `post_sale` | Escritura vía RPC |
| `sale_items`, `sale_payments` | Sin grants | Si la venta padre es visible | Sin grants; solo `post_sale` | Subconsulta a `sales` |
| `cash_registers` | Sin grants | Cualquier staff activo | Sin grants; RPCs | — |
| `cash_sessions` | Sin grants | ADMIN/MANAGER (todas); CASHIER solo `opened_by = auth.uid()` | Sin grants; RPCs | Una sesión OPEN por cajero (índice único) |
| `cash_movements` | Sin grants | Si la sesión padre es visible | Sin grants; RPCs | — |
| `suppliers` | Sin grants | Cualquier staff activo | ADMIN/MANAGER (insert/update/delete) | Hay grants directos de escritura |
| `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items` | Sin grants | ADMIN/MANAGER/INVENTORY_CLERK | Sin grants de escritura; RPCs | Compras vía funciones |
| `store_settings` | Sin grants | Cualquier staff activo | ADMIN (update) | Singleton `id = true` |
| `customers` | Sin grants | ADMIN/MANAGER/CASHIER | Insert: ADMIN/MANAGER/CASHIER; update: ADMIN/MANAGER; delete: ADMIN | `doc_number` único por tipo cuando no es null |
| `audit_logs` | Sin grants | ADMIN/MANAGER | Sin grants; triggers/funciones | Append-only desde el cliente |
| `siat_settings` | Sin grants | ADMIN | ADMIN (update) | Singleton |
| `siat_cufd` | Sin grants | ADMIN/MANAGER | Sin grants; adapter | — |
| `siat_catalog_mappings` | Sin grants | Cualquier staff activo | ADMIN | — |
| `siat_invoices` | Sin grants | ADMIN/MANAGER; CASHIER solo si la venta es suya | Sin grants; adapter | Una factura por venta (`sale_id unique`) |
| `siat_contingency_events`, `siat_daily_reports` | Sin grants | ADMIN/MANAGER | Sin grants; adapter | — |

**Archivos:** `20261201000004_profiles_rls.sql`; `20261201000007_catalog_rls.sql`; `20261201000011_inventory_rls.sql`; `20261201000014_stock_count_rls.sql`; `20261201000018_sales_rls.sql`; `20261201000021_cash_rls.sql`; `20261201000024_purchasing_rls.sql`; `20261210000004_fiscal_rls.sql`.

### 3.3 Hallazgos y riesgos de RLS

1. **Costos visibles para todos los staff activos.** `20261201000011_inventory_rls.sql` comenta que “cost columns stay inaccessible to non-financial roles”, pero:
   - `20261201000007_catalog_rls.sql:17` otorga `select` sobre **toda** la tabla `products` a `authenticated`, incluida `cost_price`;
   - `20261210000004_fiscal_rls.sql:121` otorga `select (average_cost)` a `authenticated`;
   - las políticas solo verifican `current_user_role() is not null`.
   Por tanto, un CASHIER o INVENTORY_CLERK puede leer costos. `REVIEW.md:17` reconoce “cost-column visibility hardening for cashiers” como pendiente. **No es un fallo del e-commerce, pero afecta el diseño de la vista pública y la confianza en “solo staff financiero ve costos”.**
2. **No hay claims de rol en el JWT.** Cualquier RPC nueva que confíe en `auth.jwt()` para roles sería incorrecta; debe usar `current_user_role()` o una comprobación equivalente en base.
3. **`current_user_role()` solo está otorgada a `authenticated`.** `anon` no puede ejecutarla; una RPC pública no puede usarla para identificar staff.
4. **`auto_expose_new_tables` está sin definir en `supabase/config.toml`** (el comentario dice que el default de un proyecto nuevo es `true`). Las tablas nuevas del e-commerce deben crear `REVOKE`/`GRANT` explícitos; no confiar en el default.
5. **No hay bucket de Storage.** No hay migración de `storage.buckets` ni políticas de `storage.objects`. El plan D-12 asume un bucket privado para comprobantes; hoy no existe. **Decisión 2026-12-11:** los comprobantes irán a **Supabase Storage**; S3 se revisará más adelante. Las imágenes de producto siguen en S3 (`image_blob_url`) por ahora. Falta definir tamaño máximo, MIME y retención.
6. **No hay vista pública ni grants para `anon`.** Hoy `anon` no puede leer nada; es coherente con D-03, pero el e-commerce necesitará una vista y grants explícitos.
7. **Funciones `security definer`:** las existentes usan `set search_path = public` y revocan `public`, pero no todas usan `set search_path = ''`. El plan pide `set search_path = ''` para las nuevas RPC; conviene seguirlo y calificar todos los objetos.
8. **`sales` no tiene grant de insert/update/delete** para `authenticated`; la escritura ocurre porque `post_sale` es `security definer` propiedad del rol de migraciones. Correcto, pero significa que cualquier RPC nueva de conversión debe ser `security definer` y auditar sus propios permisos.

---

## 4. Mapeo del borrador de la sección 5 al esquema real

> **No implementado.** Esta sección solo propone nombres, FKs y adaptaciones para F1-01.

### 4.1 Tabla de mapeo

| Borrador (sección 5) | Nombre propuesto | ¿Cambia? | FK / destino | Motivo |
|---|---|---|---|---|
| `products` | `public.products` | No | `unit_id` → `units_of_measure`; `category_id` → `categories`; `brand_id` → `brands` | Ya existe. Agregar `is_published` (no existe) |
| `sales` | `public.sales` | No | `cashier_id` → `profiles`; `cash_session_id` → `cash_sessions`; `customer_id` → `customers` | Ya existe. `orders.sale_id` apunta aquí |
| `orders` | `public.orders` | No (alternativa: `storefront_orders`) | `sale_id` → `sales(id)`; `customer_id` → `customers(id)` | No hay colisión; el prefijo `storefront_` ayuda a distinguir de `purchase_orders` |
| — | `orders.discount_total`, `orders.tax_total` y `orders.promotion_code` | Nuevos | — | El cliente quiere el precio final abierto a descuentos/promociones aprobados por ADMIN y MANAGER con límites y confirmó que `sale_price` es neto (2026-12-11); `tax_total` queda en 0 hasta activar facturación. |
| `order_items` | `public.order_items` | Sí: `qty` → `quantity` | `order_id` → `orders(id)`; `product_id` → `products(id)` | Alinear con `sale_items.quantity`; `numeric(12,3)` |
| `stock_reservations` | `public.stock_reservations` | No | `order_id` → `orders(id)`; `product_id` → `products(id)` | No existe; `released_at IS NULL` = activa |
| `payments` | `public.order_payments` | Sí (renombrar) | `order_id` → `orders(id)`; `reviewed_by` → `profiles(id)` | Evita confundir con `sale_payments`; `reviewed_by` debe apuntar a `profiles`, no a `auth.users` |
| `store_settings` (clave/valor) | `public.storefront_settings` | **Sí, obligatorio** | — | `public.store_settings` ya existe como singleton con columnas; no se puede reutilizar como clave/valor |
| `invoice_id` | **Eliminado del modelo** | Sí (quitar) | Se llega por `orders.sale_id` → `siat_invoices.sale_id` (unique) | La factura ya está ligada a la venta; duplicar la FK crea dos fuentes de verdad |
| `customers` (implícito) | `public.customers` | No | `orders.customer_id` → `customers(id)` | Ya existe; `doc_type` real: `CI`, `NIT`, `PASSPORT`, `FOREIGN_ID`, `OTHER` |
| `profiles` (implícito) | `public.profiles` | No | `reviewed_by`, `created_by` → `profiles(id)` | Ya existe; el rol es `app_role` |
| `cash_*` (implícito) | `cash_registers`, `cash_sessions`, `cash_movements` | No | `sales.cash_session_id` | Ya existen; solo `pay_at_store` debe mover caja |
| `storefront_products` | `public.storefront_products` | Nueva vista | `products`, `inventory_balances`, `stock_reservations` | Vista pública de solo lectura; sin costos |
| `is_published` | Nueva columna en `products` | Nueva | — | No existe flag de publicación; `is_active` no es suficiente |
| `doc_type` del pedido | `text` con check alineado a `customers` | Sí: `PASAPORTE` → `PASSPORT` | — | Evitar dos vocabularios; o dejar sin check en `orders` y validar en la RPC |
| `order_number bigint identity` | Igual | No | — | No colisiona con `sales.receipt_number` (texto) |
| `public_token` | Igual + índice único | Sí (agregar unique) | — | El borrador no lo declara único; debe serlo para consultar el pedido |
| `payments.provider` / `status` | `text` + check | No | — | No hay enums reales para proveedores/estados de pago online |

### 4.2 DDL propuesto (borrador para F1-01, no ejecutar)

```sql
-- PROPUESTA DE F1-01. No es una migración aplicada.
-- Precisión: cantidades numeric(12,3); dinero numeric(12,2).

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  public_token uuid not null default gen_random_uuid() unique,
  idempotency_key text unique,

  customer_id uuid references public.customers (id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,

  -- Alineado con customers.doc_type; el borrador usaba 'PASAPORTE'.
  doc_type text check (doc_type in ('CI', 'NIT', 'PASSPORT', 'FOREIGN_ID', 'OTHER')),
  doc_number text,
  legal_name text,

  delivery_method text not null check (delivery_method in ('pickup', 'delivery')),
  delivery_address text,

  subtotal numeric(12, 2) not null check (subtotal >= 0),
  discount_total numeric(12, 2) not null default 0 check (discount_total >= 0),
  tax_total numeric(12, 2) not null default 0 check (tax_total >= 0),
  promotion_code text,
  total numeric(12, 2) not null check (total >= 0 and total = subtotal - discount_total + tax_total),

  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'proof_submitted', 'paid', 'rejected', 'expired', 'cancelled')),
  fulfillment_status text not null default 'new'
    check (fulfillment_status in ('new', 'preparing', 'ready_for_pickup', 'shipped', 'completed', 'cancelled')),

  expires_at timestamptz,
  sale_id uuid unique references public.sales (id) on delete restrict,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_payment_status_idx on public.orders (payment_status);
create index orders_fulfillment_status_idx on public.orders (fulfillment_status);
create index orders_created_idx on public.orders (created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  sku_snapshot text not null,
  name_snapshot text not null,
  quantity numeric(12, 3) not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0), -- neto
  line_total numeric(12, 2) not null check (line_total >= 0),
  constraint order_items_order_product_unique unique (order_id, product_id)
);

create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.stock_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  quantity numeric(12, 3) not null check (quantity > 0),
  released_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index stock_reservations_active_unique
  on public.stock_reservations (order_id, product_id)
  where released_at is null;
create index stock_reservations_active_product_idx
  on public.stock_reservations (product_id)
  where released_at is null;

create table public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  provider text not null,              -- manual_qr | manual_transfer | pay_at_store | libelula ...
  provider_ref text,
  amount numeric(12, 2) not null check (amount > 0),
  status text not null default 'pending'
    check (status in ('pending', 'proof_submitted', 'paid', 'rejected', 'expired', 'cancelled')),
  proof_path text, -- ruta en el bucket privado de Supabase Storage (F1-04; aún no existe)
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  reject_reason text,
  created_at timestamptz not null default now(),
  unique (provider, provider_ref)
);

create index order_payments_order_idx on public.order_payments (order_id);

-- El borrador llamaba a esta tabla store_settings; ese nombre ya está ocupado.
create table public.storefront_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
```

**Notas sobre el DDL:**

- `orders.sale_id` es `unique` para garantizar una venta por pedido; el borrador no lo exigía.
- `orders.public_token` es `unique`; el borrador no lo exigía.
- `orders.discount_total`, `orders.tax_total` y `orders.promotion_code` se agregan por la decisión del cliente (2026-12-11) de mantener el precio final abierto a descuentos/promociones y por el precio neto. `total` se valida como `subtotal − discount_total + tax_total`; `tax_total` queda en 0 hasta activar facturación.
- Los precios de `order_items` se recalculan en servidor al crear el pedido y quedan **congelados**; la conversión los honra aunque cambie `products.sale_price`.
- Los descuentos del storefront los aprueba MANAGER hasta 10 % o ADMIN hasta el tope fraccionario configurado en `storefront_settings.admin_discount_limit` (0–1; valor inicial definido en F1-05). CASHIER no los aprueba.
- `order_items` guarda snapshots de SKU/nombre y una unique `(order_id, product_id)` para alinearse con la regla de `post_sale` que prohíbe repetir producto.
- `order_payments.reviewed_by` apunta a `profiles`, no a `auth.users`, porque todas las FKs de auditoría del esquema usan `profiles`.
- `stock_reservations` no tiene `branch_id` porque el esquema no tiene sucursales.
- `storefront_settings` no reemplaza a `store_settings`; la configuración fiscal/global sigue en el singleton existente.
- Falta definir si `orders` tendrá `created_by`/`updated_by` y si `order_payments` tendrá `created_at`/`updated_at`; no estaban en el borrador.

### 4.3 Vista pública y disponibilidad

La vista `storefront_products` no existe. La propuesta:

```sql
-- Requiere agregar products.is_published en F1-02.
create view public.storefront_products as
select
  p.id,
  p.sku,
  p.name,
  p.description,
  p.sale_price,
  p.image_blob_url,
  c.name as category_name,
  b.name as brand_name,
  u.abbreviation as unit_abbreviation,
  u.allows_fraction,
  greatest(
    0,
    coalesce(ib.quantity_on_hand, 0)
      - coalesce(r.reserved_quantity, 0)
  ) as available_qty
from public.products p
left join public.categories c on c.id = p.category_id
left join public.brands b on b.id = p.brand_id
join public.units_of_measure u on u.id = p.unit_id
left join public.inventory_balances ib on ib.product_id = p.id
left join (
  select product_id, sum(quantity) as reserved_quantity
  from public.stock_reservations
  where released_at is null
  group by product_id
) r on r.product_id = p.id
where p.is_active
  and p.is_published;
```

**Consideraciones de seguridad:**

- La vista debe exponer solo columnas públicas: **nunca** `cost_price`, `average_cost`, `minimum_stock` ni `created_by`.
- Si se crea como vista con los privilegios del owner (default de PostgreSQL), `anon` puede leerla con `grant select` sin recibir grants sobre `products`/`inventory_balances`. Eso respeta D-03.
- Si se usa `security_invoker = true`, habría que dar grants a `anon` sobre las tablas base, lo que contradice D-03. **No hacerlo** salvo que se rediseñe el acceso.
- **Imágenes:** `image_blob_url` sigue apuntando a S3 por ahora. **Decisión 2026-12-11:** los comprobantes de pago van a Supabase Storage (bucket privado, F1-04); la migración de imágenes a Supabase se revisará más adelante.
- La vista no expone `iva_rate`. En Fase 1 no hace falta porque el precio neto es el precio final; al activar facturación habrá que agregar `iva_rate` o publicar el total calculado.
- La fórmula de disponibilidad ignora reservas vencidas si `expire_orders()` aún no las liberó; el job de expiración debe mantener `released_at` al día.
- `available_qty` en la vista es un dato eventualmente consistente: cambia con ventas y reservas; el checkout debe volver a validar dentro de la transacción, no confiar en la vista.

### 4.4 Conversión pedido → venta (mapeo operativo)

| Origen (pedido) | Destino (venta) | Regla propuesta |
|---|---|---|
| `orders.payment_status = 'paid'` | `sales` | Solo convertir si está pagado; excepción `pay_at_store` cuando el staff cobra en mostrador |
| `order_items.product_id` | `sale_items.product_id` | Misma FK a `products` |
| `order_items.quantity` | `sale_items.quantity` | `numeric(12,3)` |
| `order_items.unit_price` | `sale_items.unit_price` | Precio **neto congelado en `create_order`**; se honra aunque cambie el catálogo y no se cobran diferencias |
| `orders.discount_total` / `promotion_code` | `post_sale.p_discount_total` | Pasar el descuento ya validado del pedido. MANAGER hasta 10 %; ADMIN hasta `storefront_settings.admin_discount_limit`; CASHIER no aprueba promociones. La conversión debe validar el límite porque hoy `post_sale` deja ADMIN sin tope |
| `order_items.line_total` | `sale_items.line_total` | `numeric(12,2)`, neto |
| `orders.total` | `sales.total` | `total = subtotal − discount_total + tax_total`; `tax_total` queda en 0 hasta activar facturación |
| `order_payments.provider = manual_qr` | `sale_payments.method = 'QR'` | Mapeo directo |
| `order_payments.provider = manual_transfer` | `sale_payments.method = 'TRANSFER'` | Mapeo directo |
| `order_payments.provider = pay_at_store` | `sale_payments.method = 'CASH'` (o `CARD` si se cobra con tarjeta) | Solo este caso debe mover `cash_movements` |
| `order_payments.provider = libelula/otro` | `sale_payments.method = 'CARD'` o nuevo valor | Agregar `provider`/`reference` para conciliación; decisión abierta |
| `orders.customer_id` / snapshots | `sales.customer_id` / `customer_*` | `post_sale` solo acepta `p_customer_id`; si el pedido es invitado, crear/reutilizar `customers` o extender el núcleo |
| `orders.sale_id` | `sales.id` | Unique; idempotencia de la conversión |
| `stock_reservations` | `inventory_movements` (`SALE`) | Liberar reservas (`released_at`) y dejar que `post_sale` descuente stock real |
| `orders.sale_id` → `siat_invoices.sale_id` | `siat_invoices.id` | No se guarda en `orders`: la factura se consulta por la venta (`sale_id unique`). Solo cuando facturación esté activa; hoy `INTERNAL_ONLY` |

**Idempotencia de la conversión:** usar `orders.sale_id unique` y/o una clave `order:<order_id>` en `sales.idempotency_key`. Si el pedido ya tiene `sale_id`, `convert_order_to_sale` debe devolverlo sin volver a descontar stock.

---

## 5. Preguntas abiertas

> Estas preguntas no bloquean la auditoría, pero sí F1-01/F1-06/F1-08. Marcar la decisión en la Bitácora del plan.

### 5.1 Respuestas recibidas (2026-12-11)

| # | Tema | Respuesta del cliente | Pregunta de auditoría | Implicación |
|---|---|---|---|---|
| 1 | Precio del pedido | El precio final queda **abierto a descuentos o promociones**. El precio base se **congela al crear el pedido**; MANAGER aprueba hasta 10 % y ADMIN hasta un tope configurable. | #1 | `create_order` guarda los precios calculados en servidor y la conversión los honra. `storefront_settings.admin_discount_limit` define el tope de ADMIN; CASHIER no aprueba promociones. |
| 2 | IVA | `products.sale_price` es **neto** y se mantiene como **precio final hasta activar facturación**. | #2 | En Fase 1 `tax_total = 0` y el storefront no suma IVA. Al activar SIAT habrá que calcular neto/IVA/total y decidir si el precio neto se mantiene o se ajusta. |
| 3 | Métodos de pago online | **Aún no definidos.** | #3 | Se confirman en F0-08; `order_payments.provider` queda como `text` con check. |
| 4 | Cliente invitado | El cliente **no tiene contexto** sobre la pregunta. | #5 | Se explica abajo; propuesta por defecto: snapshots en `orders` + `customer_id` opcional, sin obligar a crear cuenta. |
| 5 | Caja | La confirmación del pago es **manual en caja/POS**; no hay automatización en esta fase. | #11 | El flujo queda `proof_submitted` → revisión manual del staff → `paid`. Falta definir si un prepago QR/transferencia mueve el cajón o solo `pay_at_store` en efectivo. |
| 6 | Storage de comprobantes | **Supabase Storage**; S3 se revisará más adelante. | #8 | Bucket privado en F1-04. Las imágenes de producto siguen en S3 (`products.image_blob_url`) por ahora. |

### 5.2 Preguntas y estado

1. **Precio del pedido vs precio actual (resuelta):** si `products.sale_price` cambia entre `create_order` y `convert_order_to_sale`, ¿se honra el precio congelado del pedido, se rechaza la conversión o se recalcula y se le pide al cliente pagar la diferencia? **Respuesta 2026-12-11:** se **honra el precio neto congelado al crear el pedido**; no se recalcula ni se cobran diferencias. Los descuentos/promociones los aprueba MANAGER hasta 10 % o ADMIN hasta `storefront_settings.admin_discount_limit`; CASHIER no los aprueba. El núcleo de venta debe adaptarse para no recalcular con el catálogo.
2. **IVA (resuelta para Fase 1):** ¿`products.sale_price` es bruto (IVA incluido) o neto? ¿Cómo se calcula `monto_neto`/`monto_iva` y con qué redondeo cuando se active SIAT? **Respuesta 2026-12-11:** es **neto** y se mantiene como **precio final hasta activar facturación**. En Fase 1 `tax_total = 0`; al activar SIAT se define el desglose y el redondeo.
3. **Métodos de pago online:** ¿qué valores exactos tendrá `order_payments.provider` y cómo se mapean a `sale_payments.method`? ¿Se agrega un valor al enum `payment_method` o una columna `provider` a `sale_payments` para conciliación? **Respuesta 2026-12-11:** aún no definidos; se cierran en F0-08.
4. **Roles que revisan pagos/convierten:** ¿solo ADMIN/MANAGER pueden aprobar comprobantes y convertir pedidos, o también CASHIER? ¿INVENTORY_CLERK puede preparar/entregar? **Sin respuesta todavía.** La decisión ADMIN/MANAGER con límites corresponde a descuentos/promociones, no resuelve la revisión de pagos ni la entrega.
5. **Cliente invitado:** ¿el checkout crea un `customers` (y con qué regla de duplicados por `doc_type`/`doc_number`) o la venta queda sin `customer_id` y solo con snapshots? Hoy `post_sale` solo acepta un `p_customer_id` existente. **Respuesta 2026-12-11:** el cliente no tiene contexto. Propuesta: el pedido invitado guarda snapshots (`customer_name`, `customer_phone`, `customer_email`) y `customer_id` queda nullable; solo se crea/reutiliza un `customers` si el cliente da documento o pide historial. Confirmar en F1-01.
6. **Nombres definitivos:** ¿`orders` o `storefront_orders`? ¿`payments` o `order_payments`? ¿`storefront_settings` o extender el singleton `store_settings`? La recomendación de esta auditoría es `orders`, `order_payments` y `storefront_settings`.
7. **Publicación e imágenes:** ¿`is_published` en `products` o tabla de publicación separada? ¿Las imágenes de producto siguen en S3 (`image_blob_url`) y los comprobantes van a Supabase Storage (D-12), o se unifica todo en un proveedor?
8. **Storage de comprobantes:** no existe bucket ni políticas. ¿Se crea en Supabase Storage (D-12) o se usa S3? ¿Tamaño máximo, MIME permitidos y URL firmada? **Respuesta 2026-12-11:** Supabase Storage. Faltan tamaño máximo, MIME y política de retención.
9. **Reservas y stock:** ¿qué pasa si el stock ya no alcanza al convertir (venta en mostrador entretanto)? ¿Se cancela el pedido, se permite backorder o se reserva stock real con descuento inmediato? ¿El cliente puede editar cantidades después de reservar?
10. **Expiración:** ¿`expire_orders()` corre con `pg_cron`? ¿Cada cuánto? ¿Qué pasa con un comprobante subido después de `expires_at`?
11. **Caja:** ¿la venta online prepagada debe afectar `cash_sessions`? La recomendación es que solo `pay_at_store`/`CASH` genere `cash_movements`; confirmar con el cliente. **Respuesta 2026-12-11:** la confirmación es manual en caja/POS; falta definir el tratamiento de prepagos QR/transferencia.
12. **Canal de venta:** ¿se agrega `sales.channel` (`pos`/`online`) para reportes, o basta con unir `orders.sale_id`? Si se agrega, es una migración nueva.
13. **Multi-sucursal:** confirmar que Fase 1 es una sola ubicación. Si hay más de una, `inventory_balances` y reservas necesitan `branch_id` desde el inicio.
14. **Unidades fraccionarias:** ¿se debe rechazar una cantidad fraccionaria para unidades con `allows_fraction = false`? Si sí, ¿en `create_order`, en `post_sale` o en ambos? Hoy no se valida.
15. **Configuración existente:** para el storefront ya se decidió MANAGER 10 % y ADMIN con `storefront_settings.admin_discount_limit`. Queda abierto si el POS debe empezar a usar `store_settings.manager_discount_limit` en lugar del 10 % hardcodeado; no se cambia como parte de esta decisión. ¿`allow_negative_stock` debe permitir stock negativo o se elimina/ignora?
16. **Pruebas de DB/RLS:** no hay pruebas SQL/pgTAP en el repo. ¿Se agregan en F1-11 con `supabase db reset` + scripts, o se adopta pgTAP? ¿CI las ejecutará?
17. **Despliegue:** el workflow de CI no despliega la Lambda. ¿Se agrega `sam deploy` con OIDC, o el despliegue sigue manual? ¿Hay stages `preview`/`prod` reales?
18. **Auditoría:** ¿la conversión y la revisión de pagos deben escribir en `audit_logs`? Hoy solo `store_settings`/`siat_settings` tienen triggers de auditoría.
19. **Realtime:** el panel de pedidos del POS necesitará Realtime. No hay publicación `supabase_realtime` configurada en migraciones. ¿Se agrega en F1-18?
20. **D-14:** el plan dice que la `service_role` vive solo en la Lambda, pero la Lambda actual usa `anon key` + JWT del usuario y no usa `service_role`. ¿Se mantiene ese diseño (recomendado) o se necesita `service_role` para la conversión/cron? Si se usa, debe ser solo server-side y con auditoría.

---

## 6. Índice de archivos citados

### Migraciones
- `supabase/migrations/20261201000002_enums.sql` — `app_role`.
- `supabase/migrations/20261201000003_profiles.sql` — `profiles`, trigger de auth.
- `supabase/migrations/20261201000004_profiles_rls.sql` — RLS de perfiles, `current_user_role()`.
- `supabase/migrations/20261201000005_reference_data.sql` — categorías, marcas, unidades.
- `supabase/migrations/20261201000006_products.sql` — productos y precios.
- `supabase/migrations/20261201000007_catalog_rls.sql` — RLS de catálogo.
- `supabase/migrations/20261201000008_catalog_triggers.sql` — triggers de catálogo (historial de precios).
- `supabase/migrations/20261201000009_inventory.sql` — saldos y movimientos.
- `supabase/migrations/20261201000010_inventory_functions.sql` — ajustes/stock inicial.
- `supabase/migrations/20261201000011_inventory_rls.sql` — RLS de inventario.
- `supabase/migrations/20261201000012_stock_counts.sql` — conteos.
- `supabase/migrations/20261201000013_stock_count_functions.sql` — RPCs de conteos.
- `supabase/migrations/20261201000014_stock_count_rls.sql` — RLS de conteos.
- `supabase/migrations/20261201000015_sale_movement_permission.sql` — permiso de movimientos `SALE`.
- `supabase/migrations/20261201000016_sales.sql` — ventas, detalle, pagos.
- `supabase/migrations/20261201000017_sales_functions.sql` — primera versión de `post_sale`.
- `supabase/migrations/20261201000018_sales_rls.sql` — RLS de ventas.
- `supabase/migrations/20261201000019_cash.sql` — cajas, sesiones, movimientos.
- `supabase/migrations/20261201000020_cash_functions.sql` — RPCs de caja y `post_sale` con caja.
- `supabase/migrations/20261201000021_cash_rls.sql` — RLS de caja.
- `supabase/migrations/20261201000022_purchasing.sql` — compras.
- `supabase/migrations/20261201000023_purchasing_functions.sql` — RPCs de compras.
- `supabase/migrations/20261201000024_purchasing_rls.sql` — RLS de compras.
- `supabase/migrations/20261210000001_fiscal_foundation.sql` — `store_settings`, `customers`, `audit_logs`, IVA/costos.
- `supabase/migrations/20261210000002_sales_purchases_fiscal.sql` — campos fiscales de ventas/compras.
- `supabase/migrations/20261210000003_siat.sql` — tablas SIAT.
- `supabase/migrations/20261210000004_fiscal_rls.sql` — RLS fiscal/SIAT.
- `supabase/migrations/20261210000005_cpp_and_billing_functions.sql` — `post_sale` final, CPP y guard SIAT.

### Código y configuración
- `packages/shared/src/database.types.ts` — tipos generados (30 tablas, enums, RPCs).
- `packages/shared/src/roles.ts` — roles.
- `packages/shared/src/permissions.ts` — matriz rol/capacidad.
- `packages/shared/src/money.ts` — formato; cálculo autoritativo en servidor.
- `packages/validation/src/pos.ts` — esquema Zod del checkout.
- `apps/web/src/features/sales/PosPage.tsx` — carrito y POS.
- `apps/web/src/features/sales/PaymentDialog.tsx` — cobro y validación.
- `apps/web/src/features/sales/api.ts` — llamada a `post_sale` / `/api/sales`.
- `apps/web/src/features/sales/queries.ts` — mutación `usePostSale`.
- `apps/web/src/features/sales/utils.ts` — cálculos de presentación.
- `apps/web/src/features/auth/AuthProvider.tsx` — perfil/rol en el cliente.
- `apps/web/src/features/auth/RequireAuth.tsx` — sesión.
- `apps/web/src/features/auth/RequireCapability.tsx` — capacidades.
- `api/sales.ts` — handler Lambda.
- `serverless/template.yaml` — SAM/API Gateway.
- `amplify.yml` — build de Amplify (solo `apps/web`).
- `.github/workflows/ci.yml` — CI.
- `package.json` — scripts/workspaces.
- `supabase/config.toml` — auth, realtime, storage.
- `supabase/seed.sql` — unidades y productos de ejemplo.
- `docs/README.md`, `docs/requirements/SRS.md`, `docs/design/SDD-TDD.md`, `docs/implementation/Deployment-and-Rollback-Plan.md` — arquitectura y supuestos.
- `STATUS.md`, `REVIEW.md` — estado declarado y deuda pendiente.

---

## 7. Límites de esta auditoría

- **No se ejecutó** `supabase db reset`, ni pruebas SQL/pgTAP, ni la suite Vitest/Playwright. Los resultados de pruebas de `STATUS.md` son declaraciones del proyecto, no verificaciones de esta auditoría.
- **No se consultó** el proyecto Supabase desplegado. El análisis se basa en migraciones y tipos generados; puede haber *schema drift* en producción.
- **No se verificaron** los secretos, variables de entorno reales, políticas de Storage, configuración de Amplify ni el stack SAM desplegado.
- **No se verificó** el comportamiento exacto de PostgREST para todas las firmas sobrecargadas de `post_sale`; se asume que la versión vigente es la de 6 argumentos de `20261210000005`, que es la que reflejan los tipos generados (`packages/shared/src/database.types.ts:843-845`).
- **No se verificó** el cálculo exacto de neto/IVA ni el redondeo: el cliente confirmó el 2026-12-11 que `sale_price` es **neto** y que se mantiene como **precio final hasta activar facturación**; en Fase 1 no se suma IVA. El desglose se definirá al activar SIAT.
- **No se verificó** la convención de commits: el repo solo tiene un commit inicial.
- **No se implementó** ninguna tabla, RPC, política, vista ni migración. La sección 4 es una propuesta para F1-01.
