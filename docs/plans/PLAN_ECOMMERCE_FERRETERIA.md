# PLAN MAESTRO: E-commerce para Ferretería integrado a POS + Inventario

> **Documento vivo para agentes de IA y desarrolladores.**
> Última actualización: 2026-12-12 · Versión del plan: 1.0
> Idioma de trabajo: español (código, identificadores y commits en inglés).

---

## 0. CÓMO USAR ESTE DOCUMENTO (LEER PRIMERO)

Si eres un agente de IA que retoma el trabajo:

1. Lee las secciones **1 (Contexto)**, **2 (Decisiones)** y **13 (Tablero de estado)**.
2. Ubica la **primera tarea con estado `[ ]` o `[~]`** en el tablero. Ahí continúas.
3. Antes de escribir código, verifica en el repo real lo que el plan **supone** (ver sección 3, "Supuestos a verificar"). Si la realidad difiere, **actualiza este documento** y registra el cambio en la sección 14.
4. Trabaja **una tarea a la vez**, respetando sus criterios de aceptación.
5. Al terminar cada tarea: marca su estado, anota fecha y agente en la sección 14 (Bitácora) y deja el repo compilando y con pruebas en verde.
6. **Nunca saltes de fase.** Cada fase tiene una "Puerta de salida" (gate). No inicies la siguiente sin cumplirla.
7. **No inventes** nombres de tablas, columnas ni endpoints: léelos del repo (`supabase/migrations`, tipos generados).

**Leyenda de estados:** `[ ]` pendiente · `[~]` en progreso · `[x]` hecha · `[!]` bloqueada (explicar en Bitácora) · `[-]` descartada (explicar).

---

## 1. CONTEXTO DEL PROYECTO

### 1.1 Qué se construye
Un **e-commerce (tienda en línea)** para una **ferretería**, integrado con el sistema existente **POS + System Inventory Management (SIM)**. El inventario, precios y ventas deben ser **una sola fuente de verdad**: la tienda en línea y el POS comparten base de datos.

### 1.2 Restricciones del negocio
- El cliente **aún no factura** y puede seguir operando sin facturar por ahora, **pero quiere dejar listos los medios de facturación** para activarlos cuando los necesite.
- El cliente **no tiene NIT** hoy. Se entiende que **Libélula** (pasarela boliviana candidata) requiere NIT/identificación fiscal del comercio; **esto no está confirmado públicamente** y debe validarse con el proveedor (ver sección 12).
- Por eso, la **Fase 1 usa pagos manuales** (sin pasarela) y la **Fase 3** (pasarela + facturación) queda condicionada a obtener NIT.
- Moneda: **BOB (bolivianos)**. Idioma de la tienda: español.

### 1.3 Stack actual (POS) y stack nuevo
| Capa | Tecnología |
|---|---|
| Monorepo | npm workspaces |
| Frontend | React 19 + TypeScript 5.9 (SPA) |
| Build | Vite 8 |
| Routing | React Router 7 |
| Datos/estado | TanStack React Query 5 |
| Backend/BaaS | Supabase: PostgreSQL 17, Auth, Data API, funciones RPC, Realtime, Storage |
| Serverless | Handler TypeScript compatible con AWS Lambda/API Gateway (checkout de ventas) |
| Hosting | AWS Amplify Hosting con rewrite `/api/*` |

El e-commerce usa **el mismo stack** y **el mismo proyecto Supabase**.

### 1.4 Marco regulatorio y de pagos (resumen)
- El BCB regula las pasarelas de pago (Reglamento de Servicios de Pago, Resolución de Directorio N° 079/2022).
- El **QR Simple** es el medio de pago más usado en Bolivia.
- Pasarelas/agregadores identificados: Libélula (Todotix SRL), Livees, PagosNet / Pago Fácil, y agregadores internacionales con cobertura en Bolivia (EBANX para PagosNet; dLocal para QR, transferencias, Pago al Paso, Multipago).
- La **Pasarela de Pagos del Estado (AGETIC)** es solo para entidades públicas: **no aplica** a este proyecto.
- **Aviso:** las condiciones comerciales (comisiones, requisitos, plazos de liquidación) **no son públicas** y deben pedirse a cada proveedor. Los temas tributarios (cobrar sin facturar, régimen del cliente) **deben validarse con un contador**; este plan no es asesoría legal ni tributaria.

---

## 2. DECISIONES DE ARQUITECTURA (ADR)

Estas decisiones están **tomadas**. Para cambiarlas, registrar una nueva decisión en la sección 14 explicando por qué.

| ID | Decisión | Motivo |
|---|---|---|
| D-01 | La tienda vive en el **mismo monorepo** como workspace nuevo `apps/storefront`. | Esquema y tipos compartidos; cambios atómicos entre DB y apps. |
| D-02 | **Mismo proyecto Supabase** y **mismo inventario** que el POS. | Evita sobreventa por dos fuentes de stock. |
| D-03 | La tienda **no accede directo a tablas**; solo a **vistas públicas de lectura** y **RPCs `SECURITY DEFINER`**. | Seguridad: el rol `anon` no toca tablas sensibles. |
| D-04 | Checkout **invitado** (sin login) con `public_token` UUID para consultar el pedido. | Menor fricción; Auth de clientes puede agregarse luego. |
| D-05 | **Reserva de stock** con expiración (disponible = stock − reservas activas). | Evita sobreventa sin descontar stock real antes de cobrar. |
| D-06 | **Dos ejes de estado**: `payment_status` y `fulfillment_status`. | Evita explosión de estados combinados. |
| D-07 | Capa **`PaymentProvider`** intercambiable. Hoy: pagos manuales. Mañana: Libélula u otro. | Migrar a pasarela sin rehacer carrito ni pedidos. |
| D-08 | **Facturación desactivada** por feature flag, pero el modelo de datos ya guarda lo necesario. | El cliente no factura hoy, pero lo hará. |
| D-09 | El pedido pagado se **convierte en venta** reutilizando la lógica de checkout del POS. | No duplicar reglas de stock, precios ni caja. |
| D-10 | Precios **siempre se calculan en el servidor** al crear el pedido/venta (nunca se confía en el cliente). El pedido congela ese resultado y la conversión lo honra. | Integridad y precio pagado por el cliente. |
| D-11 | Montos en `numeric(12,2)`; nunca `float`. | Exactitud monetaria. |
| D-12 | Comprobantes de pago en **bucket privado de Supabase Storage** con URL firmadas. | Privacidad. |
| D-13 | Despliegues **independientes** por app en Amplify (app roots separados) y **dominios distintos**. | El POS no debe compartir origen público con la tienda. |
| D-14 | La tienda lleva **solo la `anon key`**; la `service_role` y secretos viven únicamente en la Lambda. | Seguridad. |

---

## 3. SUPUESTOS A VERIFICAR (ANTES DE CODIFICAR)

> **Estado:** auditado el 2026-12-11 (F0-01, F0-02, F0-03). Evidencia completa, consultas y límites en **`docs/audit/F0-audit.md`**. Leyenda: **Verificado** = la realidad coincide con el supuesto; **Diferente** = la realidad difiere y este plan se adapta; **No verificado** = no hay evidencia suficiente en el repo. Nada se dio por cierto sin archivo de respaldo.

| # | Supuesto | Estado | Realidad y evidencia |
|---|---|---|---|
| 1 | Nombres reales: productos, ventas, detalle, stock, clientes, caja, perfiles | **Verificado** | `products`, `sales`, `sale_items`, `sale_payments`, `inventory_balances`, `inventory_movements`, `customers`, `cash_registers`, `cash_sessions`, `cash_movements`, `profiles`. No existen `orders`, `order_items`, `stock_reservations` ni `payments`. 30 tablas en `public` (ver auditoría §1.2). |
| 2 | Dónde se guarda el stock y si hay sucursales/almacenes | **Verificado** | Saldo cacheado en `inventory_balances` (`product_id` es PK) y libro mayor en `inventory_movements`; el trigger `apply_inventory_movement` bloquea la fila y rechaza negativos (`23514`). No hay `branch_id`/`warehouse_id` ni tabla de sucursales: una sola ubicación lógica. `store_settings.allow_negative_stock` existe pero no se usa. |
| 3 | Tipos de IDs | **Verificado** | Todo el dominio usa `uuid default gen_random_uuid()`. Excepciones: `audit_logs.id` es `bigint identity`; `sales.receipt_number` (`REC-000001`) y `purchase_orders.order_number` (`PO-000001`) son `text` con secuencia. |
| 4 | Cantidades fraccionarias y unidades de medida | **Verificado, con brecha** | `units_of_measure.allows_fraction` existe y el seed distingue unidades fraccionarias (`M`, `KG`, `L`, `GAL`) de enteras (`PZA`, `CJA`, `ROLLO`, `BOLSA`). Todas las cantidades son `numeric(12,3)`. **No se valida `allows_fraction`** en `post_sale` ni en Zod; el POS usa `step="0.001"` para todo. |
| 5 | Modelo de precios | **Diferente** | Un solo `products.sale_price numeric(12,2)` y un `cost_price numeric(18,6)`; no hay listas de precios ni precios por cliente. El descuento es manual por venta: CASHIER 0 %, MANAGER 10 % fijo, ADMIN sin tope. `store_settings.manager_discount_limit` existe pero no se consulta. **Cliente 2026-12-11:** el precio final queda abierto a descuentos/promociones. El pedido congela los precios al crearse; MANAGER aprueba hasta 10 % y ADMIN hasta un tope configurable en `storefront_settings.admin_discount_limit`. |
| 6 | Modelo de impuestos (incluido o no en el precio) | **Diferente** | Hay `store_settings.iva_rate` (0.13) y `products.iva_rate`, con snapshots fiscales en `sales`/`sale_items`. Con `billing_mode = INTERNAL_ONLY` (default) los montos fiscales se guardan en 0 y `post_sale` **rechaza** operar en SIAT hasta que exista el emisor. **Cliente 2026-12-11:** `sale_price` es **neto** y se mantiene como **precio final hasta activar facturación**; en Fase 1 no se suma IVA. |
| 7 | Lógica del checkout: Lambda vs. RPC | **Diferente** | La Lambda `api/sales.ts` solo valida método, bearer, JSON y forma; toda la transacción (precios, stock, recibo, pagos, caja) vive en la RPC `post_sale` (6 argumentos, `security definer`). |
| 8 | Reutilización del checkout para pedido → venta | **Diferente** | Reutilizable solo parcialmente: `post_sale` exige `auth.uid()` con rol ADMIN/MANAGER/CASHIER, usa el enum `CASH/CARD/QR/TRANSFER`, busca la sesión de caja abierta del cajero y recalcula con el precio **actual** del producto. Requiere una RPC de conversión y adaptar precios, pagos, cliente y caja (auditoría §2.7). |
| 9 | Roles/permisos actuales | **Verificado** | `public.profiles.role` es el enum `app_role` (`ADMIN`, `MANAGER`, `CASHIER`, `INVENTORY_CLERK`); `is_active` desactiva. `current_user_role()` es `security definer` y devuelve `NULL` para inactivos. **No hay claims de rol en el JWT** ni `app_metadata`; el hook `custom_access_token` está comentado. Las políticas RLS dependen de `current_user_role()`. |
| 10 | Ubicación y despliegue del handler Lambda | **Verificado / No verificado** | Ubicación **verificada**: `api/sales.ts`, ruta `POST /sales`, runtime Node.js 22, plantilla SAM en `serverless/template.yaml`. Despliegue **No verificado**: CI no tiene job de despliegue y no hay evidencia de un stack SAM activo; `STATUS.md` reconoce que el workflow no está conectado. |
| 11 | POS en la raíz o en `apps/*` | **Diferente** | El POS está en **`apps/pos`**; la raíz es el monorepo npm workspaces. `packages/shared` y `packages/validation` ya existen; los tipos generados están en `packages/shared/src/database.types.ts`. |
| 12 | Pruebas, CI, linter y convención de commits | **Verificado / No verificado** | Pruebas y CI **verificados**: Vitest, Playwright (`e2e/*.spec.ts`), GitHub Actions con lint/format/typecheck/test/build, `oxlint` y Prettier. Pruebas de DB/RLS **No verificado**: no hay pgTAP/SQL tests en el repo. Convención de commits **No verificado**: solo existe el commit inicial `b08cebb`, que no sigue Conventional Commits. |
| 13 | D-11: montos en `numeric(12,2)`, nunca `float` | **Diferente** | Todo el dinero usa `numeric`, pero la precisión no es uniforme: ventas/precios `numeric(12,2)`, costos `numeric(18,6)`, montos fiscales `numeric(18,2)`. Los tipos generados exponen `numeric` como `number`; la UI calcula solo para mostrar y el servidor recalcula. |

**Consecuencias ya incorporadas a este plan:** el POS vive en `apps/pos` por decisión F0-04 (b); la tabla de configuración del borrador se renombra a `storefront_settings` para no chocar con el singleton `store_settings`; la tabla `payments` se llamará `order_payments`; los IDs nuevos serán `uuid`; las cantidades nuevas serán `numeric(12,3)` y el dinero `numeric(12,2)`; `sale_price` se trata como **neto** y es el precio final en Fase 1; `create_order` congela los precios calculados en servidor; el pedido admite descuentos/promociones (`discount_total`, `tax_total`, `promotion_code`) aprobados por MANAGER hasta 10 % o ADMIN hasta `storefront_settings.admin_discount_limit`. Las decisiones pendientes (cliente invitado, caja online, métodos de pago) están en la sección 16 y en la auditoría §5.

---

## 4. ARQUITECTURA OBJETIVO

### 4.1 Estructura del monorepo

```
repo/
├── apps/
│   ├── pos/              # app actual (POS + inventario)
│   └── storefront/       # NUEVO: e-commerce
├── packages/
│   ├── shared/           # YA EXISTE: tipos, roles, formato; se amplía
│   ├── validation/       # YA EXISTE: esquemas Zod
│   └── ui/               # OPCIONAL: componentes comunes
├── supabase/             # migraciones, funciones, seed (única fuente de verdad)
├── api/                  # handler Lambda (api/sales.ts)
├── docs/                 # este plan y documentación
└── package.json          # workspaces: ["apps/*", "packages/*"]
```

> **Decisión F0-04 (b):** el POS se mueve a `apps/pos`; `apps/storefront` se agrega después sin importar código de `apps/pos`.

### 4.2 Reglas de aislamiento
- `apps/storefront` **no importa código de `apps/pos`** (POS). Lo común va a `packages/*`.
- Dominios separados: p. ej. `tienda.<dominio>` y `pos.<dominio>`.
- Variables de entorno separadas por app. La tienda solo recibe `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

### 4.3 Flujo de alto nivel

```
Cliente (storefront) ──► vista pública productos (lectura)
        │
        ├──► POST /api/orders (Lambda: captcha + rate limit) ──► RPC create_order ──► orders + order_items + stock_reservations
        │
        ├──► RPC submit_payment_proof ──► order_payments (proof_submitted) + Storage
        │
Staff (POS) ──► panel de pedidos (Realtime) ──► RPC review_payment
        │                                         │
        │                                         └─► approve ─► convert_order_to_sale
        │                                                         (venta real + descuento de stock + libera reserva)
        └──► marca preparación / entrega (fulfillment_status)

pg_cron ──► expire_orders() libera reservas de pedidos vencidos
```

---

## 5. MODELO DE DATOS (ADAPTADO AL ESQUEMA REAL)

> **Estado:** adaptado el 2026-12-11 tras F0-01. Este bloque reemplaza el borrador original. La comparación completa, el DDL de referencia y las notas de seguridad están en **`docs/audit/F0-audit.md` §4**. **F1-02 está implementado** en `supabase/migrations/20261211000002_storefront_products.sql` (flag + vista + pruebas pgTAP); **F1-07 está implementado** en `supabase/migrations/20261211000005_order_lookup_proof_upload.sql` (consulta pública + comprobantes + pruebas pgTAP). Las tablas de pedidos de F1-01 existen en `20261211000001_storefront_orders.sql`. El resto de las tareas debe crear migraciones nuevas, reversibles y probadas en limpio con `supabase db reset`.

### 5.1 Mapeo del borrador al esquema real

| Borrador | Destino propuesto | ¿Cambia? | FK / destino | Motivo |
|---|---|---|---|---|
| `products` | `public.products` | No | `unit_id` → `units_of_measure`; `category_id` → `categories`; `brand_id` → `brands` | Ya existe. Falta un flag de publicación: `is_active` significa “vendible”, no “publicado”. |
| `sales` | `public.sales` | No | `cashier_id` → `profiles`; `cash_session_id` → `cash_sessions`; `customer_id` → `customers` | Ya existe. `orders.sale_id` apunta aquí. |
| `orders` | `public.orders` (alternativa: `storefront_orders`) | No | `sale_id` → `sales(id)`; `customer_id` → `customers(id)` | No hay colisión. El prefijo `storefront_` ayuda a distinguir de `purchase_orders`. |
| — | `orders.discount_total`, `orders.tax_total` y `orders.promotion_code` | Nuevos | — | El cliente quiere el precio final abierto a descuentos/promociones (2026-12-11): MANAGER hasta 10 % y ADMIN hasta `storefront_settings.admin_discount_limit`; `tax_total` queda en 0 hasta activar facturación. |
| `order_items` | `public.order_items` | Sí: `qty` → `quantity` | `order_id` → `orders(id)`; `product_id` → `products(id)` | Alinear con `sale_items.quantity`, `numeric(12,3)`. |
| `stock_reservations` | `public.stock_reservations` | Sí: `qty` → `quantity` | `order_id` → `orders(id)`; `product_id` → `products(id)` | No existe. `released_at IS NULL` = reserva activa. Sin `branch_id` en Fase 1. |
| `payments` | `public.order_payments` | **Sí: renombrar** | `order_id` → `orders(id)`; `reviewed_by` → `profiles(id)` | Evita confundir con `sale_payments`; las FKs de auditoría del esquema apuntan a `profiles`, no a `auth.users`. |
| `store_settings` (clave/valor) | `public.storefront_settings` | **Sí: renombrar** | — | `public.store_settings` ya existe como singleton con columnas fijas (fiscal/global). No se puede reutilizar como clave/valor. |
| `invoice_id` | **Eliminado del modelo** | **Sí: quitar** | `orders.sale_id` → `sales.id` → `siat_invoices.sale_id` (unique) | La factura ya está ligada a la venta; duplicar la FK en `orders` crea dos fuentes de verdad. |
| `customers` (implícito) | `public.customers` | No | `orders.customer_id` → `customers(id)` | Ya existe. `doc_type` real: `CI`, `NIT`, `PASSPORT`, `FOREIGN_ID`, `OTHER` (el borrador usaba `PASAPORTE`). |
| `profiles` (implícito) | `public.profiles` | No | `reviewed_by`, `created_by` → `profiles(id)` | Ya existe; el rol es el enum `app_role`. |
| `cash_*` (implícito) | `cash_registers`, `cash_sessions`, `cash_movements` | No | `sales.cash_session_id` | Ya existen. Solo `pay_at_store`/efectivo debe mover caja. |
| `storefront_products` | Nueva **vista** `public.storefront_products` | Nueva | `products`, `inventory_balances`, `stock_reservations` | Vista pública de solo lectura; nunca expone costos. |
| — | Nueva columna `products.is_published` | Nueva | — | No existe flag de publicación; nace en `false`. |
| `orders.public_token` | Igual, pero **unique** | Sí: agregar unique | — | Debe ser único para consultar `/pedido/:public_token`. |
| `order_number bigint identity` | Igual | No | — | No colisiona con `sales.receipt_number` (texto). |
| `doc_type` del pedido | `text` con check alineado a `customers` | Sí | — | Evitar dos vocabularios (`PASAPORTE` vs `PASSPORT`). |

### 5.2 Reglas de diseño obligatorias

1. **IDs:** todas las PK nuevas son `uuid default gen_random_uuid()`. `orders.order_number` es `bigint generated always as identity`; `orders.public_token` es `uuid unique`.
2. **Dinero y cantidades:** dinero `numeric(12,2)`; cantidades `numeric(12,3)`. Nunca `float`. Los costos (`cost_price`, `average_cost`) no salen de las tablas internas.
3. **Unicidad e idempotencia:** `orders.idempotency_key` unique; `orders.public_token` unique; `orders.sale_id` unique; `order_items (order_id, product_id)` unique; `stock_reservations (order_id, product_id) WHERE released_at IS NULL` unique. La conversión usa `orders.sale_id` y/o `order:<uuid>` como clave de idempotencia.
4. **Configuración:** `storefront_settings(key text primary key, value jsonb)` es nueva y convive con el singleton `store_settings`. No se mezclan.
5. **Facturación:** no se agrega `invoice_id` a `orders`; se consulta `siat_invoices` por `sale_id`. En Fase 1 `billing_mode = INTERNAL_ONLY`.
6. **Sucursales:** no hay `branch_id` en Fase 1 porque el esquema real no las soporta. Si el cliente confirma varias sucursales, el rediseño debe empezar por `inventory_balances` y reservas.
7. **Pagos:** `order_payments.provider` es `text` con check (`manual_qr`, `manual_transfer`, `pay_at_store`, futuro gateway). `reviewed_by` → `profiles(id)`. El mapeo a `sale_payments.method` se define en la conversión.
8. **Descuentos y promociones:** el pedido guarda `discount_total numeric(12,2)`, `tax_total numeric(12,2)` y `promotion_code text`; `total = subtotal − discount_total + tax_total`. MANAGER aprueba hasta 10 % del subtotal y ADMIN hasta el tope fraccionario (0–1) de `storefront_settings.admin_discount_limit`; CASHIER no aprueba promociones del storefront. La promoción, el aprobador y los límites se validan en servidor; nunca se acepta un `discount_total` como válido desde el navegador. La conversión debe completar la validación porque hoy `post_sale` deja ADMIN sin tope. El valor inicial del tope de ADMIN se define en el seed F1-05. El motor/UI de cupones sigue fuera de alcance en Fase 1.
9. **Precio neto y congelado:** `products.sale_price` es **neto** y se mantiene como **precio final hasta activar facturación** (decisión 2026-12-11). `create_order` calcula los precios en servidor y los congela en `order_items.unit_price`; la conversión los honra aunque cambie el catálogo, sin cobrar diferencias. En Fase 1 `orders.tax_total = 0` y el storefront no suma IVA. Al activar SIAT se calculará el desglose neto/IVA/total; hasta entonces no se muestra “IVA incluido”.

### 5.3 DDL propuesto (referencia para F1-01; no ejecutar)

```sql
-- Cantidades numeric(12,3); dinero numeric(12,2).
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  public_token uuid not null default gen_random_uuid() unique,
  idempotency_key text unique,

  customer_id uuid references public.customers (id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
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
  unique (order_id, product_id)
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
  on public.stock_reservations (order_id, product_id) where released_at is null;
create index stock_reservations_active_product_idx
  on public.stock_reservations (product_id) where released_at is null;

create table public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  provider text not null,
  provider_ref text,
  amount numeric(12, 2) not null check (amount > 0),
  status text not null default 'pending'
    check (status in ('pending', 'proof_submitted', 'paid', 'rejected', 'expired', 'cancelled')),
  proof_path text, -- ruta en el bucket privado de Supabase Storage (F1-04)
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  reject_reason text,
  created_at timestamptz not null default now(),
  unique (provider, provider_ref)
);

create index order_payments_order_idx on public.order_payments (order_id);

create table public.storefront_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
```

**Claves previstas de `storefront_settings`:** `invoicing_enabled` (`false`), `order_expiry_hours` (`24`), `admin_discount_limit` (fracción 0–1; valor inicial definido en F1-05), `payment_methods_enabled`, `bank_accounts`, `qr_image_path`, `pickup_address`, `whatsapp_number`.

### 5.4 Vista pública de productos

`storefront_products` se creó en F1-02 (`supabase/migrations/20261211000002_storefront_products.sql`) y expone solo productos `is_active` **y** `is_published`, sin costos ni márgenes:

```sql
create view public.storefront_products
with (security_invoker = false) as
select
  p.id, p.sku, p.name, p.description, p.sale_price, p.image_blob_url,
  c.name as category_name,
  b.name as brand_name,
  u.abbreviation as unit_abbreviation,
  u.allows_fraction,
  greatest(0, coalesce(ib.quantity_on_hand, 0) - coalesce(r.reserved_quantity, 0)) as available_qty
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
where p.is_active and p.is_published;
```

- **Seguridad (implementada):** la vista usa los privilegios del owner (`security_invoker = false`) y se otorga `select` solo a `anon`; `anon` no recibe grants sobre `products`, `inventory_balances` ni `stock_reservations` (D-03). Se eligió owner-privileged porque con `security_invoker` habría que otorgar acceso directo a las tablas base y escribir RLS específica para `anon`, ampliando la superficie pública sin beneficio. `supabase/tests/storefront_products.test.sql` verifica visibilidad, disponibilidad, columnas y grants (20 pruebas pgTAP).
- **Disponibilidad:** `available_qty = inventory_balances.quantity_on_hand − SUM(stock_reservations.quantity WHERE released_at IS NULL)`. Es eventualmente consistente; el checkout debe revalidar dentro de la transacción.
- **IVA:** como `sale_price` es neto y se mantiene como precio final hasta activar facturación, en Fase 1 la vista muestra `p.sale_price` como precio final y **no** suma IVA. Al activar SIAT habrá que exponer `p.iva_rate` (o el total calculado) y mostrar el desglose neto/IVA/total.
- **Imágenes y comprobantes:** las imágenes de producto siguen en S3 (`products.image_blob_url`) por ahora. **Decisión 2026-12-11:** los comprobantes de pago van a **Supabase Storage**, bucket privado (F1-04); S3 se revisará más adelante.

### 5.5 Conversión pedido → venta

`convert_order_to_sale(order_id)` debe ser una RPC `security definer` idempotente, no una llamada directa del cliente:

1. Bloquear el pedido y sus reservas (`FOR UPDATE`), validar que `payment_status = 'paid'` (o `pay_at_store` cobrado por staff) y que no exista `sale_id`.
2. Construir ítems desde `order_items` y pagos desde `order_payments`, mapeando `manual_qr → QR`, `manual_transfer → TRANSFER`, `pay_at_store → CASH/CARD`.
3. Usar los precios netos congelados en `order_items.unit_price`; no recalcular con `products.sale_price` ni cobrar diferencias aunque el catálogo haya cambiado. `orders.tax_total = 0` hasta activar facturación. El núcleo debe recibir estos precios leídos en servidor, nunca desde el navegador.
4. Pasar `orders.discount_total` como `p_discount_total` después de validar en servidor el límite del aprobador: MANAGER hasta 10 % del subtotal, ADMIN hasta `storefront_settings.admin_discount_limit`; CASHIER no aprueba promociones. Hoy `post_sale` limita MANAGER al 10 % pero deja ADMIN sin tope, así que la conversión o el núcleo extraído debe completar esa validación.
5. Invocar un núcleo de venta adaptado para precios congelados con el `auth.uid()` del staff que convierte. Llamar a `post_sale` sin extraer/adaptar esa lógica no es válido porque recalcula con el catálogo; no usar `service_role` salvo que se justifique y audite.
6. Actualizar `orders.sale_id`, liberar reservas (`released_at`) y no repetir el descuento si se reintenta.
7. La confirmación del pago es **manual en caja/POS**. Propuesta pendiente de confirmar: solo `pay_at_store`/efectivo mueve `cash_sessions`/`cash_movements`; un prepago por QR/transferencia se confirma pero no mueve el cajón.

**Implementación F1-08 (2026-12-12):**

- **Núcleo compartido:** la lógica de venta se extrajo a `private.post_sale_core(...)` (sin grants a `public`, `anon` ni `authenticated`). `public.post_sale(...)` conserva exactamente su contrato y ahora delega en el núcleo con precios de catálogo, canal `POS` y las reglas de la caja. `public.convert_order_to_sale(order_id)` llama al mismo núcleo con precios congelados, canal `ONLINE` y los límites del storefront. No se duplicaron reglas.
- **Por qué no una Lambda:** el pedido, la venta, los movimientos de stock y la liberación de reservas deben confirmarse o revertirse en **una sola transacción**. Una llamada HTTP desde la base no participa en esa transacción; la Lambda `api/sales.ts` sigue siendo un wrapper delgado de `post_sale` para el POS.
- **Canal:** se agregó el enum `sale_channel` (`POS`/`ONLINE`) y `sales.channel` (default `POS`). El historial y el recibo del POS muestran el origen (`Mostrador`/`Online`). Las ventas del POS existentes no cambian.
- **Idempotencia:** `orders.sale_id` (unique) y `sales.idempotency_key = 'order:<uuid>'`. Un reintento devuelve la venta existente; no inserta otra venta, otro detalle, otro movimiento de stock ni otro pago. El `unique_violation` concurrente también se resuelve devolviendo la venta ganadora.
- **Pagos:** solo participan `order_payments` con `status = 'paid'`; `manual_qr → QR`, `manual_transfer → TRANSFER`, `pay_at_store → CASH`. Solo `pay_at_store` mueve `cash_movements` (si el staff tiene una sesión de caja abierta); los prepagos QR/transferencia no mueven el cajón.
- **Descuentos:** CASHIER no aprueba descuentos; MANAGER hasta 10 % del subtotal; ADMIN hasta `storefront_settings.admin_discount_limit` (default 0.20 si falta la clave). El descuento se toma de `orders.discount_total` ya congelado, nunca del navegador.
- **Validaciones de conversión:** pedido pagado y no cancelado, sin `sale_id`, totales consistentes (`subtotal = suma de líneas = orders.subtotal`, `tax_total = 0`), una reserva activa por línea con la misma cantidad y pagos confirmados que cubran exactamente el total. Cualquier fallo revierte todo.
- **Permisos:** `convert_order_to_sale` es interna (sin `execute` para `anon`/`authenticated`). Las futuras RPC `review_payment`/`mark_paid_at_store` la invocarán como funciones `security definer`, manteniendo la revisión humana.

---

## 6. MÁQUINA DE ESTADOS

### 6.1 Eje de pago (`payment_status`)
```
pending ──► proof_submitted ──► paid
   │              │
   │              └──► rejected ──► pending (el cliente reintenta)
   ├──► expired     (pg_cron al vencer expires_at)
   └──► cancelled   (cancelación manual)
```

### 6.2 Eje de cumplimiento (`fulfillment_status`)
```
new ──► preparing ──► ready_for_pickup ──► completed
                 └──► shipped ──────────► completed
(cualquiera) ──► cancelled
```

### 6.3 Reglas
- `preparing` solo se permite si `payment_status = 'paid'`, **excepto** `pay_at_store`, donde se paga en mostrador (el staff marca `paid` en el POS al cobrar).
- Con la pasarela futura (Fase 3), el webhook lleva directo a `paid`; el paso `proof_submitted` deja de aplicar para ese proveedor.
- Toda transición debe validarse en la base de datos (RPC o trigger), no solo en el frontend.

---

## 7. FUNCIONES RPC (LÓGICA EN LA BASE DE DATOS)

Todas con `SECURITY DEFINER` y `set search_path = ''`; permisos explícitos (`revoke ... from public`; `grant execute` solo a los roles necesarios).

| RPC | Rol permitido | Función |
|---|---|---|
| `create_order(payload jsonb, idempotency_key text)` | `service_role` (solo Lambda, F1-23) | Transacción única: valida y **recalcula precios desde `products`**, bloquea filas de stock (`FOR UPDATE`), verifica disponibilidad, crea orden, ítems y reservas, fija `expires_at` (config `order_expiry_hours`). Si el `idempotency_key` ya existe, devuelve el pedido existente. Retorna `order_number`, `public_token`, `total`. |
| `consume_order_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer)` | `service_role` (solo Lambda, F1-23) | Consume un cupo de la ventana fija en `private.order_rate_limits` y devuelve `{allowed, retry_after_seconds}`. Buckets HMAC por IP y por teléfono. |
| `get_order(public_token uuid)` | anon | Devuelve `jsonb` con solo datos seguros: `order_number`, estados, entrega, snapshots del cliente, montos, fechas, `is_expired`, `can_submit_proof`, `items` (con `product_id` público del catálogo, SKU, nombre, cantidad, precio y total de línea), último resumen de pago y `payment_instructions` desde `storefront_settings`. No expone `id`, `customer_id`, `sale_id`, `idempotency_key`, `public_token` ni IDs de pago. Token desconocido → `NULL`. |
| `create_proof_upload(public_token uuid)` | anon | Solo pedidos pagables (`payment_status in ('pending','rejected')`, no vencidos, no cancelados, sin venta y sin pago en revisión): emite una ruta no adivinable `orders/<order_uuid>/<32 hex>` válida 30 min y devuelve `{bucket, path, upload_endpoint, expires_at}`. Una nueva llamada invalida la ruta anterior. Token desconocido o pedido no pagable → `NULL`. El navegador pide la URL firmada a Storage (`createSignedUploadUrl`); la política `anon_sign_payment_proofs` solo acepta rutas activas de `payment_proof_uploads`. |
| `submit_payment_proof(public_token uuid, path text)` | anon | Bloquea el pedido, valida que `path` sea la ruta activa de ese pedido, la consume y crea o actualiza `order_payments` (`provider = 'manual_transfer'`, `amount = orders.total`) con `status = 'proof_submitted'`; luego `orders.payment_status → proof_submitted`. Token desconocido o pedido no pagable → `order_not_payable` (`P0001`); ruta inválida, vencida, invalidada o consumida → `proof_path_invalido` (`22023`). |
| `review_payment(order_id uuid, approve boolean, reason text)` | staff | Aprueba (→ `paid` y llama a `convert_order_to_sale`) o rechaza (→ `rejected`/`pending`). |
| `mark_paid_at_store(order_id uuid)` | staff | Para `pay_at_store`: marca pagado y convierte a venta. |
| `convert_order_to_sale(order_id uuid)` | interna | Crea la venta con canal `ONLINE` llamando a `private.post_sale_core`, honra precios congelados, descuenta stock real, libera reservas y guarda `orders.sale_id`. **Idempotente** por `orders.sale_id` y `sales.idempotency_key = order:<id>`; sin `execute` para `anon` ni `authenticated`. |
| `update_fulfillment(order_id uuid, new_status text)` | staff | Valida transición permitida. |
| `cancel_order(order_id uuid, reason text)` | staff | Cancela y libera reservas. |
| `expire_orders()` | pg_cron | Expira pedidos vencidos (`payment_status in ('pending','rejected')` y `expires_at <= now()`), actualiza los pagos pendientes/rechazados y libera reservas. Usa `FOR UPDATE SKIP LOCKED`; el job `storefront-expire-orders` se ejecuta cada 5 minutos. |

**Verificar el job y su historial:**

```sql
select jobid, schedule, command, active
from cron.job
where jobname = 'storefront-expire-orders';

select status, start_time, end_time, return_message
from cron.job_run_details
where jobid = (select jobid from cron.job where jobname = 'storefront-expire-orders')
order by start_time desc
limit 10;
```

**Desactivarlo temporalmente:** `select cron.alter_job((select jobid from cron.job where jobname = 'storefront-expire-orders'), active := false);`. Para reactivarlo, usar `active := true`. Para quitarlo permanentemente: `select cron.unschedule('storefront-expire-orders');`. Se conserva la extensión `pg_cron` al revertir esta migración, porque otras tareas pueden usarla.

---

## 8. SEGURIDAD

- **RLS activado** en `orders`, `order_items`, `stock_reservations`, `order_payments` y `storefront_settings`. El singleton `store_settings` existente conserva su RLS. El rol `anon` **sin acceso directo** a estas tablas.
- `anon` solo: `select` sobre `storefront_products` y `execute` sobre `get_order`, `create_proof_upload`, `submit_payment_proof`. `create_order` y `consume_order_rate_limit` son exclusivos de `service_role` (Lambda, F1-23).
- `payment_proof_uploads` es interna (sin grants a `anon`/`authenticated`) y el helper que evalúa la política de Storage vive en el esquema `private`, no expuesto por PostgREST.
- Staff/admin: políticas según el esquema de roles existente del POS.
- Storage: bucket **privado** para comprobantes; límite de tamaño y tipos (jpg/png/webp/pdf); el staff los ve con URL firmada temporal.
- Anti-abuso en `create_order` (un invitado puede reservar stock): **captcha** (Turnstile/hCaptcha) y **límite de tasa** en el endpoint de la Lambda; tope de ítems y cantidades por pedido.
- Nunca exponer `service_role` al navegador.
- No guardar datos de tarjeta (no aplica en Fase 1; en Fase 3 delegar al proveedor).
- Validar entradas (zod u otra) en cliente **y** en RPC.
- Logs sin datos personales sensibles.

---

## 9. MÉTODOS DE PAGO POR FASE

| Método | Fase | Automatización | Notas |
|---|---|---|---|
| Pago en tienda / retiro (`pay_at_store`) | 1 | Total (sin pasarela) | Staff marca pagado en el POS. |
| QR Simple de cuenta bancaria (`manual_qr`) | 1 | Semi (confirmación manual) | Se muestra el QR; el cliente sube comprobante. |
| Transferencia bancaria (`manual_transfer`) | 1 | Semi | Datos de cuenta en el checkout. |
| Billetera móvil (p. ej. Tigo Money) | 1 (opcional) | Manual | Variante de transferencia manual. |
| Pasarela (Libélula u otra) (`libelula`...) | 3 | Total (webhook) | **Requiere NIT/validación del proveedor.** |

> **Pendiente 2026-12-11:** el cliente todavía no definió qué métodos manuales ofrecerá ni las cuentas/QR. Se cierra en F0-08; la tabla anterior es una propuesta, no una decisión.

> **Advertencia:** cobrar ventas del negocio en cuentas personales y sin facturar es un tema tributario/de cumplimiento. Debe revisarlo un contador. La etapa manual debe tener un límite de tiempo definido con el cliente.
> **No hacer:** cobrar a través del NIT o cuenta de un tercero a cambio de comisión.

---

## 10. FASES DE IMPLEMENTACIÓN

> **Regla:** cada fase tiene Objetivo, Prerrequisitos, Tareas, Entregables, Criterios de aceptación, Fuera de alcance y **Puerta de salida (gate)**. No avanzar sin cumplir el gate.

---

### FASE 0 — Descubrimiento y preparación

**Objetivo:** conocer el esquema real, confirmar supuestos y dejar el repo listo para trabajar.
**Prerrequisitos:** acceso al repo y al proyecto Supabase.
**Fuera de alcance:** cualquier código funcional de la tienda.

| ID | Tarea | Estado |
|---|---|---|
| F0-01 | Auditar el esquema real de Supabase (tablas de productos, stock, ventas, clientes, caja, roles) y completar la sección 3. | `[x]` |
| F0-02 | Documentar cómo funciona hoy el checkout del POS (Lambda/RPC), qué descuenta, qué registra, qué valida. | `[x]` |
| F0-03 | Identificar el sistema de roles/permisos existente y cómo reconocer "staff" en RLS. | `[x]` |
| F0-04 | Decidir estructura del monorepo: (a) mantener POS donde está y agregar `apps/storefront` + `packages/shared`, o (b) mover POS a `apps/pos`. Registrar decisión. | `[x]` (b) |
| F0-05 | Crear `packages/shared` (vacío con build funcionando) y configurar workspaces. | `[x]` |
| F0-06 | Configurar generación de tipos de Supabase (`supabase gen types`) y script npm para ejecutarla. | `[x]` |
| F0-07 | Definir ambientes (dev/staging/prod de Supabase) y estrategia de migraciones. | `[ ]` |
| F0-08 | Confirmar con el cliente: métodos de pago a ofrecer, datos de cuenta/QR, política de retiro/envío, tiempo de expiración del pedido, catálogo a publicar. | `[x]` (mock; reemplazar datos antes de cobrar a clientes reales) |
| F0-09 | Iniciar (en paralelo, fuera del código) la consulta a proveedores de pasarela (sección 12) y la recomendación al cliente de tramitar NIT con su contador. | `[ ]` |

**Entregables:** secciones 3 y 5 actualizadas con el esquema real; decisión de estructura; `packages/shared` compilando.
**Criterios de aceptación:** ningún supuesto de la sección 3 queda sin verificar; `npm install` y build de workspaces pasan.
**GATE F0:** esquema documentado + decisiones F0-04 y F0-08 registradas + repo compilando.

---

### FASE 1 — MVP del e-commerce con pagos manuales

**Objetivo:** que un cliente pueda armar un pedido en línea, pagar por un método manual y que el staff lo apruebe y lo convierta en venta real, sin sobreventa.
**Prerrequisitos:** GATE F0 cumplido.
**Fuera de alcance:** pasarela automática, facturación, cuentas de cliente, cupones, múltiples sucursales (salvo que el esquema ya las exija), cálculo de envío por distancia.

#### Subfase 1.1 — Base de datos
| ID | Tarea | Estado |
|---|---|---|
| F1-01 | Migración: tablas `orders`, `order_items`, `stock_reservations`, `order_payments`, `storefront_settings` (mapeo de la sección 5) con constraints e índices; incluye `orders.discount_total`, `orders.tax_total` y `orders.promotion_code`. | `[ ]` |
| F1-02 | Migración: columna `products.is_published` y vista `storefront_products` con `available_qty`. | `[x]` |
| F1-03 | Migración: RLS y grants (anon mínimo, staff según roles). | `[ ]` |
| F1-04 | Bucket privado en **Supabase Storage** para comprobantes + políticas (decisión 2026-12-11; S3 se revisa después). | `[ ]` |
| F1-05 | Seed de `storefront_settings` (expiración, métodos habilitados, datos de cobro de ejemplo y `admin_discount_limit` como fracción 0–1). | `[ ]` |

**Criterios:** migraciones aplican en limpio y son reversibles; `anon` no puede leer `orders` ni `order_payments` (probado).

#### Subfase 1.2 — Lógica de negocio (RPC)
| ID | Tarea | Estado |
|---|---|---|
| F1-06 | `create_order` con cálculo de precios en servidor, congelamiento en `order_items`, descuentos/promociones con límites por rol, bloqueo `FOR UPDATE`, reservas e idempotencia. | `[ ]` |
| F1-07 | `get_order`, `create_proof_upload`, `submit_payment_proof`. | `[x]` |
| F1-08 | `convert_order_to_sale` mediante un núcleo de venta adaptado: idempotente, honra los precios congelados y aplica el descuento del pedido con MANAGER ≤ 10 % y ADMIN ≤ `admin_discount_limit`. | `[x]` |
| F1-09 | `review_payment`, `mark_paid_at_store`, `update_fulfillment`, `cancel_order` con validación de transiciones. | `[x]` |
| F1-10 | `expire_orders` + programación con `pg_cron`. | `[x]` |
| F1-11 | Pruebas de base de datos: concurrencia (dos compras simultáneas del último ítem), idempotencia, expiración, transiciones inválidas, precio congelado tras cambiar el catálogo y topes de descuento por rol. | `[ ]` |

**Criterios:** con stock = 1, dos `create_order` simultáneos → exactamente uno tiene éxito; reintentar con la misma `idempotency_key` no duplica; convertir dos veces a venta no duplica la venta ni el descuento; cambiar `products.sale_price` después de `create_order` no altera el total de la venta convertida; MANAGER no supera 10 % y ADMIN no supera `admin_discount_limit`.

#### Subfase 1.3 — Storefront (cliente)
| ID | Tarea | Estado |
|---|---|---|
| F1-12 | Crear workspace `apps/storefront` (Vite + React 19 + TS + Router 7 + React Query 5) y config de entorno (solo anon key). | `[x]` |
| F1-13 | Catálogo: listado, búsqueda, filtro por categoría, página de producto, `available_qty`. | `[x]` |
| F1-14 | Carrito (estado local persistido) con validación de cantidades y unidades. | `[x]` |
| F1-15 | Checkout invitado: datos del cliente, método de entrega, datos fiscales **opcionales**, selección de método de pago, captcha. | `[x]` |
| F1-16 | Página de pedido (`/pedido/:public_token`): estado, instrucciones de pago (QR/cuenta), subida de comprobante, reintento si fue rechazado. | `[x]` |
| F1-17 | Manejo de errores (sin stock, precio cambiado, pedido expirado) y estados de carga. | `[ ]` |

**Criterios:** flujo completo invitado → pedido creado → comprobante subido, en móvil y escritorio; el total mostrado coincide con el calculado por el servidor.

#### Subfase 1.4 — Panel de pedidos (en el POS)
| ID | Tarea | Estado |
|---|---|---|
| F1-18 | Sección "Pedidos online" en `apps/pos` (POS actual) con lista, filtros por estado y actualización **Realtime**. | `[x]` |
| F1-19 | Detalle del pedido: ítems, datos del cliente, comprobante (URL firmada), monto esperado, botones Aprobar/Rechazar (con motivo). | `[x]` |
| F1-20 | Acciones de cumplimiento: preparando, listo para retiro, enviado, completado, cancelar. | `[x]` |
| F1-21 | Acción "Cobrado en tienda" para `pay_at_store`. | `[x]` |
| F1-22 | Enlace `wa.me` prellenado para avisar al cliente en cada cambio de estado. | `[x]` |

**Criterios:** al aprobar un pago aparece la venta en el POS y baja el stock real; el pedido rechazado permite reintento.

#### Subfase 1.5 — Backend serverless y despliegue
| ID | Tarea | Estado |
|---|---|---|
| F1-23 | Endpoint en la Lambda para: verificación de captcha y rate limiting de `create_order` (la tienda llama a `/api/*`). | `[x]` |
| F1-24 | Configurar Amplify con **dos app roots** (`apps/pos` y `apps/storefront`), dominios separados y variables de entorno por app. | `[~]` |
| F1-25 | Pipeline CI: build/test solo de lo que cambió; migraciones aplicadas en staging antes de prod. | `[ ]` |

#### Subfase 1.6 — Pruebas y salida a producción
| ID | Tarea | Estado |
|---|---|---|
| F1-26 | Pruebas E2E del flujo completo (crear pedido → comprobante → aprobar → venta → entrega). | `[ ]` |
| F1-27 | Pruebas de seguridad: `anon` no accede a tablas; un token no ve pedidos ajenos; límites de tasa; subida de archivos inválidos. | `[ ]` |
| F1-28 | Prueba piloto con el cliente (catálogo reducido) y corrección de hallazgos. | `[ ]` |
| F1-29 | Documentar runbook operativo para el dueño (aprobar pagos, qué hacer con pedidos expirados, cómo ajustar stock). | `[ ]` |

**GATE F1:** F1-01…F1-29 en `[x]`; E2E y pruebas de concurrencia en verde; cero accesos indebidos de `anon`; piloto aprobado por el cliente.

---

### FASE 2 — Operación y mejoras

**Objetivo:** hacer la operación diaria más cómoda y robusta sin cambiar el modelo de pagos.
**Prerrequisitos:** GATE F1 cumplido y tienda en uso.
**Fuera de alcance:** pasarela automática y facturación (Fase 3).

| ID | Tarea | Estado |
|---|---|---|
| F2-01 | Notificaciones automáticas por correo (y/o WhatsApp si el cliente lo habilita) en cambios de estado. | `[ ]` |
| F2-02 | Reportes de ventas online (por día, método de pago, producto) en el POS. | `[ ]` |
| F2-03 | Alertas internas: pedidos con comprobante sin revisar > N horas; stock bajo de productos publicados. | `[ ]` |
| F2-04 | Mejora de SEO del catálogo (metadatos, `sitemap`, prerender de páginas de producto si se justifica). | `[ ]` |
| F2-05 | Gestión de imágenes y contenido de productos (optimización, múltiples fotos). | `[ ]` |
| F2-06 | Cuentas de cliente opcionales con Supabase Auth (historial de pedidos). | `[ ]` |
| F2-07 | Costos de envío configurables (zonas/tarifas fijas) si el cliente ofrece delivery. | `[ ]` |
| F2-08 | Monitoreo y observabilidad (errores del frontend, fallos de RPC/Lambda, jobs de cron). | `[ ]` |
| F2-09 | Respaldo y plan de recuperación (backups de DB y Storage). | `[ ]` |

**GATE F2:** tareas priorizadas con el cliente completadas; monitoreo activo; sin incidentes críticos abiertos. *(Las tareas F2 se pueden priorizar y ejecutar de forma independiente.)*

---

### FASE 3 — Pasarela de pago automática y facturación

**Objetivo:** reemplazar la confirmación manual por una pasarela con webhooks y activar facturación cuando el cliente la requiera.
**Prerrequisitos (TODOS obligatorios):**
- [ ] El cliente obtuvo **NIT** (o el proveedor confirmó por escrito que puede operar sin él).
- [ ] Contrato firmado y credenciales de **sandbox** y **producción** del proveedor elegido.
- [ ] Documentación de la API y de webhooks recibida.
- [ ] Decisión del cliente sobre facturación (cuándo, qué régimen), validada con su contador.

**Fuera de alcance:** cambiar el modelo de pedidos o estados (se reutiliza tal cual).

#### Subfase 3A — Pasarela
| ID | Tarea | Estado |
|---|---|---|
| F3-01 | Seleccionar proveedor con la matriz de comparación (sección 12) y registrar la decisión. | `[ ]` |
| F3-02 | Definir interfaz `PaymentProvider` (`createPayment`, `getStatus`, `refund`, `verifyWebhook`) en `packages/shared` o en la Lambda. | `[ ]` |
| F3-03 | Implementar el adaptador del proveedor elegido (QR, tarjeta, billeteras según cobertura). | `[ ]` |
| F3-04 | Endpoint `/api/payments/webhook/:provider`: validar firma, **consultar el estado al proveedor** (no confiar solo en el payload), llamar a `review_payment` de forma idempotente. | `[ ]` |
| F3-05 | Checkout del storefront: nuevo método de pago con redirección o widget según el proveedor. | `[ ]` |
| F3-06 | Job de **conciliación diaria** contra el reporte del proveedor; alertas de diferencias. | `[ ]` |
| F3-07 | Pruebas en sandbox: pago exitoso, expirado, duplicado, webhook perdido, webhook repetido. | `[ ]` |
| F3-08 | Mantener los métodos manuales como respaldo (feature flag por método). | `[ ]` |

#### Subfase 3B — Facturación
| ID | Tarea | Estado |
|---|---|---|
| F3-09 | Definir con el cliente/contador el mecanismo de emisión (API del proveedor de pasarela, servicio de facturación SIAT, u otro) y registrar la decisión. | `[ ]` |
| F3-10 | Reutilizar `siat_invoices` (ya ligada a `sales.sale_id`, unique); no crear una tabla `invoices` paralela. | `[ ]` |
| F3-11 | Emisión automática al pasar a `paid`, controlada por `store_settings.billing_mode` (`INTERNAL_ONLY`/`SIAT`). | `[ ]` |
| F3-12 | Captura obligatoria de datos fiscales en el checkout cuando la facturación esté activa. | `[ ]` |
| F3-13 | Manejo de anulaciones y notas de crédito/débito. | `[ ]` |
| F3-14 | Pruebas con el ambiente de pruebas del servicio de facturación y validación con el contador. | `[ ]` |

**GATE F3:** pagos automáticos conciliados en producción durante un periodo acordado sin diferencias; facturación validada por el contador; métodos manuales operativos como respaldo.

---

## 11. PRUEBAS Y CALIDAD (TRANSVERSAL)

- **Base de datos:** pruebas de RPC (pgTAP o scripts SQL), concurrencia, idempotencia, expiración.
- **Frontend:** pruebas de componentes críticos (carrito, checkout) y E2E (Playwright o similar).
- **Seguridad:** pruebas explícitas de RLS para `anon` y para staff.
- **Definición de "hecho" para cualquier tarea:** compila, linter limpio, pruebas relevantes en verde, migraciones reversibles, documento actualizado (estado + Bitácora).
- Evitar `any` en TypeScript; usar tipos generados de Supabase.

---

## 12. PROVEEDORES DE PASARELA: PREGUNTAS Y MATRIZ (para F0-09 y F3-01)

**Preguntas a cada proveedor:**
1. ¿Aceptan comercios **sin NIT** o persona natural? ¿Qué documentos piden exactamente?
2. ¿Hay costo de afiliación o monto mínimo mensual?
3. Comisión por método (QR, tarjeta, billetera) y plazo de liquidación.
4. ¿Ofrecen **sandbox** y documentación de API/webhooks antes de contratar?
5. ¿Incluyen facturación electrónica o debe integrarse aparte?
6. ¿Soportan reembolsos y por qué medio?
7. ¿Cómo notifican los pagos (webhook, polling) y cómo se firma/valida la notificación?
8. ¿Existe SLA y soporte técnico?

**Matriz de comparación (completar):**

| Criterio | Libélula | Livees | PagosNet / Pago Fácil | Otro |
|---|---|---|---|---|
| Acepta sin NIT | ? | ? | ? | ? |
| QR Simple | ? | ? | ? | ? |
| Tarjeta | ? | ? | ? | ? |
| Billeteras | ? | ? | ? | ? |
| Comisiones | ? | ? | ? | ? |
| Liquidación | ? | ? | ? | ? |
| Sandbox/API | ? | ? | ? | ? |
| Facturación incluida | ? | ? | ? | ? |
| Integración con Supabase/Lambda | ? | ? | ? | ? |

---

## 13. TABLERO DE ESTADO (ACTUALIZAR SIEMPRE)

| Fase | Estado | Gate | Responsable/Agente | Fecha |
|---|---|---|---|---|
| Fase 0 — Descubrimiento | `[~]` En curso (F0-01…F0-06 y F0-08 con datos mock listos) | `[ ]` | DeepSeek | 2026-12-16 |
| Fase 1 — MVP pagos manuales | `[~]` En curso (F1-02, F1-07…F1-10, F1-12…F1-16, F1-18…F1-23 listas; F1-24 config de repo lista; admin de métodos de pago/QR listo) | `[ ]` | DeepSeek | 2026-12-16 |
| Fase 2 — Operación y mejoras | `[ ]` Pendiente | `[ ]` | — | — |
| Fase 3 — Pasarela + facturación | `[ ]` Pendiente (bloqueada por NIT) | `[ ]` | — | — |

**Tarea actual:** F1-23 completada; se añadió la configuración de métodos de pago/QR desde Administración del POS (F0-08 definido con datos mock; reemplazar cobro, contacto y catálogo mock antes de cobrar a clientes reales). F1-17 sigue siendo la siguiente tarea pendiente de la subfase. F0-07 sigue pendiente.
**Seguimiento UI:** rediseño visual de storefront aplicado el 2026-12-15 en `feat/F1-storefront-ui-redesign`; se conserva F1-17 como tarea funcional pendiente y el Gate F1 sigue abierto.
**Bloqueos conocidos:** NIT del cliente (afecta solo Fase 3).

---

## 14. BITÁCORA Y REGISTRO DE DECISIONES

> Agregar entradas al final. Formato: `AAAA-MM-DD · Agente/Persona · Tarea · Resumen · Archivos tocados`.

| Fecha | Agente/Persona | Tarea | Resumen | Archivos |
|---|---|---|---|---|
| 2026-12-11 | Claude | — | Creación del plan v1.0 a partir de la investigación y las decisiones de la conversación. | `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-11 | Claude | F0-01 / F0-02 / F0-03 | Auditoría de solo lectura del esquema real, checkout del POS y roles/RLS. Secciones 3 y 5 adaptadas al esquema real; hallazgos y preguntas abiertas documentados. No se modificó código ni migraciones y no se ejecutaron pruebas. | `docs/audit/F0-audit.md`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-11 | Cliente / Claude | F0-01 / F0-08 | Respuestas a preguntas abiertas: precio final abierto a descuentos/promociones aprobados por ADMIN y MANAGER con límites, `sale_price` neto mantenido como precio final hasta facturación, métodos de pago aún sin definir, confirmación manual en caja y comprobantes en Supabase Storage. | `docs/audit/F0-audit.md`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-11 | Copilot | F0-04 / F0-05 / F0-06 | Se eligió opción (b): el POS se movió de `apps/web` a `apps/pos`; se confirmó el build de `packages/shared`, se agregó `types:gen` y se actualizaron workspaces, Amplify y documentación. | `apps/pos`; `packages/shared`; `package.json`; `amplify.yml`; `README.md`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-11 | Cliente / Kimi | F0-01 | Se cierra la política de precios y descuentos: precio neto congelado en `create_order`, conversión sin recálculo ni diferencias, MANAGER hasta 10 % y ADMIN hasta `storefront_settings.admin_discount_limit`. Solo se actualizó documentación; no se ejecutaron pruebas. | `docs/audit/F0-audit.md`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-11 | DeepSeek | F1-02 | Flag `products.is_published` (default `false`) y vista owner-privileged `storefront_products` con `available_qty = stock real − reservas activas`. `anon` recibe solo `select` en la vista. `supabase db reset` limpio y 20 pruebas pgTAP en verde. | `supabase/migrations/20261211000002_storefront_products.sql`; `supabase/tests/storefront_products.test.sql`; `packages/shared/src/database.types.ts`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-12 | DeepSeek | F1-07 | RPCs públicas `get_order`, `create_proof_upload` y `submit_payment_proof`; rutas no adivinables de 30 min con una sola activa por pedido, verificadas por la política INSERT de Storage; transición `pending|rejected → proof_submitted` con bloqueo de fila y consumo de ruta. `supabase db reset` limpio, 64 pruebas pgTAP en verde y smoke HTTP real de firma + subida a Storage local. | `supabase/migrations/20261211000005_order_lookup_proof_upload.sql`; `supabase/tests/order_lookup_proof_upload.test.sql`; `packages/shared/src/database.types.ts`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-12 | DeepSeek | F1-08 | Núcleo compartido `private.post_sale_core` extraído de `post_sale`; `convert_order_to_sale` interna, atómica e idempotente por `orders.sale_id`/`order:<id>`, con precios congelados, stock real, liberación de reservas, pagos mapeados y topes de descuento por rol. Se agregó `sale_channel`/`sales.channel` y el POS muestra el origen en historial y recibo sin cambiar el contrato de `post_sale`. `supabase db reset` limpio y 56 pruebas pgTAP en verde para F1-08. El suite completo conserva fallos preexistentes en `create_order.test.sql` y `test_do_block.sql`, ajenos a esta tarea. | `supabase/migrations/20261212000001_convert_order_to_sale.sql`; `supabase/tests/convert_order_to_sale.test.sql`; `packages/shared/src/database.types.ts`; `apps/pos/src/features/sales/SalesPage.tsx`; `apps/pos/src/features/sales/ReceiptPage.tsx`; `apps/pos/src/features/sales/labels.ts`; `apps/pos/src/features/sales/types.ts`; `apps/pos/src/lib/i18n.ts`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-12 | Codex | F1-09 | RPCs staff-only para aprobar/rechazar pagos, cobrar en tienda, cambiar fulfillment y cancelar pedidos. Las transiciones se validan y bloquean por fila; aprobar convierte en venta en la misma transacción e idempotentemente. Rechazo guarda motivo/revisor/fecha y mantiene el pedido reintentable; cancelar audita el motivo y libera reservas. Se corrigió la denegación explícita para perfiles inactivos. `supabase db reset` local limpio, 20 pruebas pgTAP específicas y lint/typecheck/build/tests del monorepo en verde. | `supabase/migrations/20261212000002_staff_order_actions.sql`; `supabase/tests/staff_order_actions.test.sql`; `packages/shared/src/database.types.ts`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-12 | Codex | F1-10 | `expire_orders()` bloquea pedidos vencidos con `FOR UPDATE SKIP LOCKED`, expira estados pending/rejected y pagos relacionados y libera reservas; `proof_submitted` no entra en el filtro. `pg_cron` programa `storefront-expire-orders` cada cinco minutos. Se documentaron consultas de verificación y desactivación reversible. `supabase db reset` local limpio y 12 pruebas pgTAP en verde. | `supabase/migrations/20261212000003_expire_orders_cron.sql`; `supabase/tests/expire_orders.test.sql`; `packages/shared/src/database.types.ts`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |

|| 2026-12-12 | Devin | F1-12 | Workspace `apps/storefront` creado con Vite 8, React 19, TypeScript 5.9 estricto, React Router 7, TanStack Query 5 y cliente Supabase (solo anon key). Layout base con Header/Footer responsive mobile-first, rutas placeholder (/, /producto/:id, /carrito, /checkout, /pedido/:token), ErrorBoundary global, React Query provider y Tailwind CSS 4. Build, typecheck y lint del monorepo en verde. No hay referencias a service_role ni imports desde apps/pos. | `apps/storefront/package.json`; `apps/storefront/vite.config.ts`; `apps/storefront/tsconfig.json`; `apps/storefront/.env.example`; `apps/storefront/index.html`; `apps/storefront/src/main.tsx`; `apps/storefront/src/App.tsx`; `apps/storefront/src/index.css`; `apps/storefront/src/components/ErrorBoundary.tsx`; `apps/storefront/src/components/layout/Header.tsx`; `apps/storefront/src/components/layout/Footer.tsx`; `apps/storefront/src/routes/HomePage.tsx`; `apps/storefront/src/routes/ProductPage.tsx`; `apps/storefront/src/routes/CartPage.tsx`; `apps/storefront/src/routes/CheckoutPage.tsx`; `apps/storefront/src/routes/OrderPage.tsx`; `apps/storefront/src/lib/supabaseClient.ts`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
|| 2026-12-12 | Devin | F1-13 | Catálogo de productos con listado paginado desde `storefront_products`, búsqueda por texto, filtro por categoría y página de producto detallada. Muestra `available_qty` con estados (agotado, pocas unidades, disponible), unidad de medida e imagen con placeholder. React Query con claves bien definidas, estados de carga/vacío/error accesibles y responsive mobile-first. Pruebas de componentes para ProductCard y ProductList. Sin N+1 queries (vista SQL con joins). Build, typecheck y lint en verde. | `apps/storefront/src/lib/types.ts`; `apps/storefront/src/hooks/useProducts.ts`; `apps/storefront/src/components/ProductCard.tsx`; `apps/storefront/src/components/ProductList.tsx`; `apps/storefront/src/routes/HomePage.tsx`; `apps/storefront/src/routes/ProductPage.tsx`; `apps/storefront/src/components/__tests__/ProductCard.test.tsx`; `apps/storefront/src/components/__tests__/ProductList.test.tsx`; `apps/storefront/vitest.config.ts`; `apps/storefront/vitest.setup.ts`; `apps/storefront/tsconfig.json`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-12 | DeepSeek | F1-15 | Checkout invitado completo: formulario validado con zod (contacto, entrega pickup/delivery con dirección condicional, datos fiscales opcionales, método de pago y captcha), revalidación de stock/precio antes de enviar, `idempotency_key` estable por intento, errores tipados con mensajes junto al producto afectado y redirección a `/pedido/:public_token`. Se agregó la vista pública `storefront_checkout_settings` y se extendió `create_order` para validar y persistir `payment_method` en `order_payments`. `supabase db reset` limpio, 15 pruebas pgTAP nuevas, 25 pruebas de storefront y 34 de validation en verde. Persisten fallos preexistentes ajenos: 8 pruebas de ProductCard/ProductList y 35/47 de `create_order.test.sql`. | `supabase/migrations/20261212000004_storefront_checkout_settings.sql`; `supabase/tests/storefront_checkout_settings.test.sql`; `packages/shared/src/database.types.ts`; `packages/validation/src/storefront.ts`; `packages/validation/src/storefront.test.ts`; `apps/storefront/src/features/checkout/CheckoutForm.tsx`; `apps/storefront/src/features/checkout/CaptchaField.tsx`; `apps/storefront/src/features/checkout/api.ts`; `apps/storefront/src/features/checkout/cartValidation.ts`; `apps/storefront/src/features/checkout/errors.ts`; `apps/storefront/src/features/checkout/models.ts`; `apps/storefront/src/features/checkout/paymentMethods.ts`; `apps/storefront/src/features/checkout/useCheckoutSettings.ts`; `apps/storefront/src/features/checkout/useCreateOrder.ts`; `apps/storefront/src/features/checkout/checkout.test.ts`; `apps/storefront/src/features/checkout/useCreateOrder.test.tsx`; `apps/storefront/src/routes/CheckoutPage.tsx`; `apps/storefront/src/routes/__tests__/CheckoutPage.test.tsx`; `apps/storefront/src/hooks/useCart.ts`; `apps/storefront/src/lib/cart.ts`; `apps/storefront/src/components/CartItem.tsx`; `apps/storefront/package.json`; `apps/storefront/tsconfig.json`; `apps/storefront/vite.config.ts`; `apps/storefront/vitest.config.ts`; `package-lock.json`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |

| 2026-12-13 | DeepSeek | F1-14 | Carrito client-side persistido con contexto compartido `CartProvider`: estado versionado en `localStorage`, validación de enteros/fracciones (3 decimales), stock vigente, edición de cantidad, eliminación y vaciado. La página de producto ya agrega al carrito con feedback y el header muestra el contador. `/carrito` revalida stock/precio contra `storefront_products` al cargar: conserva todos los ítems, marca los problemas por producto, permite aceptar los precios actuales y bloquea el checkout solo por stock o producto no disponible. Totales estimados con `@storeops/shared` y aviso de que el servidor confirma el total. 42 pruebas unitarias del carrito + 4 de la página + checkout en verde; typecheck, lint y build del storefront en verde. Persisten 8 fallos preexistentes ajenos en ProductCard/ProductList. | `apps/storefront/src/lib/cart.ts`; `apps/storefront/src/lib/cart.test.ts`; `apps/storefront/src/hooks/useCart.tsx`; `apps/storefront/src/hooks/useCart.test.tsx`; `apps/storefront/src/components/CartItem.tsx`; `apps/storefront/src/components/layout/Header.tsx`; `apps/storefront/src/routes/CartPage.tsx`; `apps/storefront/src/routes/__tests__/CartPage.test.tsx`; `apps/storefront/src/routes/ProductPage.tsx`; `apps/storefront/src/App.tsx`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-13 | Codex | F1-16 | `/pedido/:token` consulta `get_order` por token UUID cada 30 s, muestra estados de pago/entrega, resumen, expiración, instrucciones QR/cuenta/retiro y permite subir comprobantes JPG/PNG/WebP/PDF hasta 10 MB (límite del bucket) mediante `create_proof_upload`, Storage firmado y `submit_payment_proof`; muestra rechazo y permite reintento. Token inválido/desconocido no revela detalles. 11 pruebas específicas y typecheck/build/lint pasan. Suite completa: 8 fallos preexistentes en ProductCard/ProductList; los demás tests de POS, storefront, shared y validation pasan. | `apps/storefront/src/routes/OrderPage.tsx`; `apps/storefront/src/routes/__tests__/OrderPage.test.tsx`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-13 | Copilot | F1-18 | Sección "Pedidos online" en el POS con ruta protegida por `orders.view`, navegación para ADMIN/MANAGER/CASHIER, lista con filtros de pago/entrega y búsqueda por número/cliente/teléfono, indicador de comprobante pendiente y suscripción Realtime a `orders` con invalidación, reconexión y limpieza al desmontar. Tests de filtros, permisos, invalidación, reconexión y desmontaje; lint, typecheck y build completos pasan. Suite completa conserva 8 fallos preexistentes en ProductCard/ProductList del storefront. | `apps/pos/src/features/orders/*`; `apps/pos/src/app/router.tsx`; `apps/pos/src/components/layout/AppLayout.tsx`; `apps/pos/src/components/layout/AppLayout.test.tsx`; `apps/pos/src/lib/i18n.ts`; `packages/shared/src/permissions.ts`; `packages/shared/src/permissions.test.ts`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-13 | Copilot | F1-18 / corrección carga | Se identificó que `20261211000003_storefront_rls_storage.sql` revocaba todo privilegio de `authenticated` sobre `orders` y `order_payments`, dejando las políticas RLS sin permiso SQL efectivo. Se agregó una migración nueva que concede solo `SELECT` a `authenticated`; `anon` sigue sin acceso. `supabase db reset` limpio, prueba pgTAP (4/4) y consulta REST real con sesión CASHIER local pasan. | `supabase/migrations/20261213000001_staff_orders_read_grants.sql`; `supabase/tests/staff_orders_read.test.sql`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-14 | DeepSeek | F1-19…F1-22 | Detalle de pedido en `/orders/:orderId` con ítems, datos del cliente, total esperado destacado, comprobante mediante URL firmada de 5 minutos e historial de pagos. Acciones de pago (aprobar/rechazar con motivo obligatorio/cobrado en tienda) y cumplimiento (preparando, listo, enviado, completado, cancelar con motivo) con confirmaciones, bloqueo de doble envío y transiciones derivadas del estado real. Enlace `wa.me` con mensaje según estado. Se agregó la concesión `SELECT` faltante sobre `order_items` para staff y su prueba pgTAP. `supabase db reset` limpio, 212 pruebas pgTAP (nueva prueba 2/2), 55 pruebas POS, typecheck/lint/build y E2E de aprobación en verde; el suite completo conserva fallos preexistentes en `create_order.test.sql` y `expire_orders.test.sql` y 8 pruebas de ProductCard/ProductList del storefront. | `apps/pos/src/features/orders/OrderDetailPage.tsx`; `apps/pos/src/features/orders/workflow.ts`; `apps/pos/src/features/orders/workflow.test.ts`; `apps/pos/src/features/orders/api.ts`; `apps/pos/src/features/orders/queries.ts`; `apps/pos/src/features/orders/types.ts`; `apps/pos/src/features/orders/labels.ts`; `apps/pos/src/features/orders/OrderDetailPage.test.tsx`; `apps/pos/src/features/orders/OnlineOrdersPage.tsx`; `apps/pos/src/features/orders/OnlineOrdersPage.test.tsx`; `apps/pos/src/app/router.tsx`; `apps/pos/src/lib/i18n.ts`; `supabase/migrations/20261213000002_staff_order_detail_read_grants.sql`; `supabase/tests/staff_order_detail_read.test.sql`; `e2e/staff-orders.spec.ts`; `e2e/global-setup.ts`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-15 | DeepSeek | F1-23 | Endpoint `POST /orders` en Lambda con validación zod, límite de cuerpo, captcha Turnstile/hCaptcha y rate limiting compartido en Postgres. `create_order` deja de ser ejecutable por `anon`/`authenticated` y solo lo usa `service_role` desde la Lambda; se agrega `private.order_rate_limits` + `consume_order_rate_limit` (solo `service_role`, buckets HMAC). El storefront deja de llamar la RPC directo, usa `/api/orders`, widgets reales de captcha y mapea 403/429. `supabase db reset` limpio; `order_rate_limit.test.sql` 10/10, 25 pruebas unitarias del handler, 5 de integración real contra Supabase local (creación, idempotencia, ambos 429, anon denegado), 105 pruebas de storefront, 43 de validation, typecheck/lint/build en verde. Persisten fallos preexistentes de `create_order.test.sql` (emisión TAP de bloques `DO` y mensajes de error desactualizados) y `test_do_block.sql` (1/2); el resto de la suite pasa. | `supabase/migrations/20261215000001_orders_endpoint_security.sql`; `supabase/tests/order_rate_limit.test.sql`; `supabase/tests/create_order.test.sql`; `api/orders.ts`; `api/orders.test.ts`; `api/orders.integration.test.ts`; `packages/validation/src/storefront.ts`; `packages/validation/src/storefront.test.ts`; `packages/shared/src/database.types.ts`; `serverless/template.yaml`; `amplify.yml`; `apps/storefront/src/features/checkout/api.ts`; `apps/storefront/src/features/checkout/api.test.ts`; `apps/storefront/src/features/checkout/CaptchaField.tsx`; `apps/storefront/src/features/checkout/CheckoutForm.tsx`; `apps/storefront/src/features/checkout/errors.ts`; `apps/storefront/src/routes/CheckoutPage.tsx`; `apps/storefront/src/routes/__tests__/CheckoutPage.test.tsx`; `apps/storefront/.env.example`; `e2e/staff-orders.spec.ts`; `package.json`; `docs/implementation/F1-23-orders-endpoint.md`; `docs/implementation/Deployment-and-Rollback-Plan.md`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |

| 2026-12-16 | DeepSeek | F0-08 / admin de métodos de pago | Migración nueva: grants `select/insert/update` de `authenticated` sobre `storefront_settings` (la RLS existente mantiene lectura para staff y escritura solo ADMIN) y bucket público `storefront-assets` (2 MB, JPEG/PNG/WebP) con política única para ADMIN. El POS agrega la pestaña «Métodos de pago» en Administración para habilitar métodos, subir/quitar el QR con URL pública versionada, editar cuentas bancarias, dirección de retiro y WhatsApp, con validación Zod (no guarda QR sin imagen ni transferencias sin cuentas). `supabase db reset` limpio; pgTAP nuevo 18/18; validation 51/51; POS 61/61; suite completa 312 pruebas en verde y 5 de integración omitidas; lint/typecheck/build en verde; smoke real en navegador con login ADMIN (subida al bucket, URL pública 200, persistencia tras recarga) y CASHIER bloqueado en escritura. Persisten fallos preexistentes de `format:check`. | `supabase/migrations/20261216000001_storefront_payment_settings.sql`; `supabase/tests/storefront_payment_settings.test.sql`; `packages/validation/src/storefront.ts`; `packages/validation/src/storefront.test.ts`; `apps/pos/src/features/admin/AdminPage.tsx`; `apps/pos/src/features/admin/AdminPage.test.tsx`; `apps/pos/src/features/admin/api.ts`; `apps/pos/src/features/admin/queries.ts`; `apps/pos/src/features/admin/types.ts`; `apps/pos/src/features/admin/components/PaymentSettingsTab.tsx`; `apps/pos/src/features/admin/components/PaymentSettingsTab.test.tsx`; `apps/pos/src/lib/i18n.ts`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |
| 2026-12-16 | DeepSeek | F1-24 (config en repo) | Configuración de producción preparada en el repositorio: `amplify.yml` con `applications` para dos app roots (`apps/pos` y `apps/storefront`), builds por workspace y guía de variables de entorno por app/app root/rewrites en el plan de despliegue; `.env.example` de POS y storefront actualizados; panel de credenciales demo del login del POS condicionado a `VITE_SHOW_DEMO_ACCOUNTS=true` (oculto por defecto en producción) con pruebas; `ORDER_RATE_LIMIT_HASH_SECRET` opcional expuesto en la plantilla SAM. Pendiente para cerrar F1-24: crear las dos apps en Amplify, configurar app roots/ramas/dominios/valores de entorno y rewrites reales. Pruebas POS y builds en verde. | `amplify.yml`; `apps/pos/.env.example`; `apps/pos/src/vite-env.d.ts`; `apps/pos/src/pages/LoginPage.tsx`; `apps/pos/src/pages/LoginPage.test.tsx`; `apps/storefront/.env.example`; `serverless/template.yaml`; `README.md`; `docs/implementation/Deployment-and-Rollback-Plan.md`; `docs/plans/PLAN_ECOMMERCE_FERRETERIA.md` |

**Registro complementario de diseño UI (2026-12-15 · Codex · storefront):** header/footer responsivos, filtros de catálogo, tarjetas con carrito, detalle, drawer de carrito, checkout visual y metadatos SEO; sin cambios de rutas, esquema o RPC. Capturas posteriores en `docs/design/phase1-screenshots/`.

**Registro complementario de diseño UI (2026-12-15 · Codex · POS dashboard):** banner de caja cerrada, bloqueo de punto de venta hasta verificar una sesión abierta, tendencia de ventas como línea (resumen para un día), dona de medios de pago sin valores cero, KPI de stock bajo y sin existencias enlazados a `/purchases/new` para roles con permiso de creación (roles con acceso de solo lectura van a compras o inventario), filas recientes navegables, fechas compartidas, chips retirados y tablas más densas con encabezados sticky. Sin cambios de rutas, esquema, RPC ni lógica de negocio en estos cambios visuales. Lint, typecheck, build y pruebas completas pasan. Pendientes del entregable visual: comparativas antes/después, auditoría Lighthouse y captura del dashboard POS con sesión autenticada. El gate de F1 permanece abierto según su estado técnico.

**Registro complementario (2026-12-15 · Codex · cobro de pedidos en tienda):** la acción `mark_paid_at_store` admite efectivo, QR o tarjeta y conserva la firma anterior de un argumento como efectivo. Se persiste `order_payments.collection_method`; la venta registra el método seleccionado y solo efectivo crea movimiento de caja. Se añadió migración aditiva y pruebas de UI/SQL. El proxy local `/api/orders` no se modificó.

**Decisiones nuevas o cambios al plan:**

| Fecha | ID | Decisión / cambio | Motivo |
|---|---|---|---|
| 2026-12-11 | F0-01 | Se adopta el mapeo de la sección 5 como base para F1-01: `orders`, `order_items`, `stock_reservations`, `order_payments`, `storefront_settings`; `qty` → `quantity`; `invoice_id` eliminado (se usa `siat_invoices.sale_id`); `reviewed_by` → `profiles(id)`. | Evitar colisiones con `store_settings` y `sale_payments`, y alinear FKs, IDs y precisión con el esquema real. Sujeto a confirmación en F1-01. |
| 2026-12-11 | F0-02 | La lógica de `post_sale` se reutilizará mediante un núcleo adaptado y una RPC de conversión `security definer`; no se llamará directamente desde el storefront ni desde un cron sin actor staff. | La función exige `auth.uid()` y rol; los precios congelados, el tope de ADMIN, los pagos online y la caja requieren adaptación explícita. |
| 2026-12-11 | F0-03 | “Staff” se define operativamente como `auth.uid()` no nulo y `current_user_role()` no nulo; la autorización no dependerá de claims del JWT. | No hay custom claims ni `app_metadata`; RLS y las RPC ya usan `current_user_role()`. |
| 2026-12-11 | F0-01 | `create_order` calcula en servidor y **congela** el precio neto de cada ítem; la conversión lo honra aunque cambie el catálogo. MANAGER aprueba descuentos hasta 10 % del subtotal y ADMIN hasta `storefront_settings.admin_discount_limit` (fracción 0–1); CASHIER no aprueba promociones del storefront. | Respuesta del cliente; evita cobrar un precio distinto al pagado y mantiene límites para ambos roles. El valor inicial del tope de ADMIN se define en F1-05. |
| 2026-12-11 | F0-01 | `products.sale_price` es **neto** y se mantiene como **precio final hasta activar facturación**. En Fase 1 no se suma IVA (`tax_total = 0`). | Respuesta del cliente; el desglose neto/IVA se define al activar SIAT. |
| 2026-12-11 | F0-08 | Los métodos de pago manuales siguen **sin definir**; se cierran en F0-08. | Respuesta del cliente. |
| 2026-12-11 | F1-09 | La confirmación de pagos es **manual en caja/POS**; no hay automatización en Fase 1. | Respuesta del cliente; falta definir caja para prepagos QR/transferencia. |
| 2026-12-11 | F0-04 | Se adopta la opción (b): el POS se mueve a `apps/pos`. El storefront futuro irá a `apps/storefront` y solo compartirá código mediante `packages/*`. | Mantiene una separación clara entre POS y tienda sin cambiar el comportamiento del POS. |
| 2026-12-11 | F1-04 | Los comprobantes de pago van a **Supabase Storage** (bucket privado); S3 se revisará más adelante. Las imágenes de producto siguen en S3 por ahora. | Respuesta del cliente; faltan límites de tamaño, MIME y retención. |
| 2026-12-11 | F0-01 | Cliente invitado: se propone guardar snapshots en `orders` y dejar `customer_id` nullable; solo crear/reutilizar `customers` si hay documento o historial. | El cliente no tenía contexto; queda como propuesta para F1-01. |
| 2026-12-11 | F1-02 | `storefront_products` se implementa con privilegios del owner (`security_invoker = false`), no con `security_invoker`: `anon` recibe `select` solo en la vista y conserva cero grants en `products`, `inventory_balances` y `stock_reservations`. | Evita abrir las tablas base y duplicar RLS para `anon`; la vista es el contrato público y el acceso directo sigue cerrado (D-03). |
| 2026-12-12 | F1-07 | La RPC no firma la URL: emite ruta y endpoint, y el navegador obtiene la URL firmada de Storage con la `anon key`. La política INSERT de `storage.objects` valida la ruta activa llamando a `private.can_upload_payment_proof`. | El secreto JWT de Storage no está disponible en Postgres; firmar desde SQL exigiría exponerlo. La subida firmada ya no reevalúa RLS, por eso solo se emiten URLs para rutas activas y de un solo uso lógico. |
| 2026-12-12 | F1-07 | `payment_proof_uploads` (interna, sin grants) registra las rutas emitidas: TTL 30 min, una sola ruta activa por pedido y consumo al enviar. Una URL firmada ya emitida no se puede revocar, pero no se puede asociar a un pedido después de invalidada o consumida. | Evitar rutas adivinables y comprobantes asociados fuera de ventana; el objeto huérfano en Storage queda para limpieza/retención. |
| 2026-12-12 | F1-07 | Como F1-06 aún no persiste el método de pago elegido, `submit_payment_proof` registra `order_payments.provider = 'manual_transfer'` y `amount = orders.total`. | `order_payments.provider` es obligatorio y `amount > 0`; se ajustará cuando el checkout guarde el método seleccionado. |
| 2026-12-12 | F1-08 | La conversión comparte la lógica del POS mediante `private.post_sale_core(...)`; `public.post_sale` queda como wrapper con su contrato intacto y `convert_order_to_sale` es interna. No se usa una Lambda para convertir: la venta, el stock, los pagos y las reservas deben cambiar en una sola transacción. | Evita duplicar reglas y mantiene el POS sin cambios de contrato; una llamada HTTP no puede participar de la transacción de base de datos. |
| 2026-12-12 | F1-08 | Se agrega `sale_channel` (`POS`/`ONLINE`) y `sales.channel` con default `POS`; el POS muestra el origen en el historial y en el recibo. | Permite cumplir el criterio de aceptación de que la venta convertida se vea como online sin alterar las ventas de mostrador existentes. |
| 2026-12-12 | F1-08 | Solo `pay_at_store` mueve `cash_movements`; QR/transferencia confirmados no mueven el cajón. Si el staff no tiene una sesión de caja abierta, `pay_at_store` crea la venta sin movimiento de caja, igual que el comportamiento previo de `post_sale`. | Coherente con la confirmación manual: el prepago ya se cobró fuera del cajón. El movimiento de caja queda asociado a la sesión del staff que convierte. |
| 2026-12-12 | F1-15 | El checkout lee los métodos de pago habilitados y la dirección de retiro de una vista pública mínima, `storefront_checkout_settings`, en lugar de `store_settings` o de la tabla interna `storefront_settings`. | El prompt de F1-15 decía `store_settings`, pero el esquema real guarda la configuración de la tienda en `storefront_settings`; la vista respeta D-03 y expone solo `payment_methods_enabled` y `pickup_address`. |
| 2026-12-12 | F1-15 | `create_order` acepta `payment_method` opcional, lo valida contra `payment_methods_enabled` y crea una fila `order_payments` pendiente con ese `provider` y el total calculado. | Evita que `submit_payment_proof` adivine el método elegido (antes asumía `manual_transfer`) y mantiene compatibles a los llamadores que no envían el campo. |
| 2026-12-12 | F1-15 | El captcha actual es un widget de cliente que emite un token; la verificación real del token y el rate limiting quedan en F1-23. | F1-15 pide el captcha en el formulario, pero el endpoint Lambda que lo valida es una tarea posterior; el RPC actual ignora el token y el servidor no puede verificarlo todavía. |
| 2026-12-15 | F1-23 | `create_order` se revoca de `anon`/`authenticated` y se concede solo a `service_role`; la Lambda usa la service-role key sin fallback a la anon key. | La anon key es pública; si la RPC siguiera abierta, captcha y rate limiting se saltarían llamando PostgREST directamente (D-03/D-14). El handler solo invoca dos RPCs controladas; el riesgo de la service-role key se acota y se documenta para revisión humana. |
| 2026-12-15 | F1-23 | Rate limiting en Postgres con `private.order_rate_limits` y ventana fija; límites por IP (20/10 min) y teléfono (3/10 min), bucket HMAC y fallo cerrado. | Varias instancias Lambda no comparten memoria; los contadores en base son la única forma barata de imponer un límite global con la infraestructura actual. Deliberadamente no se agrega Redis/ElastiCache por costo. |
| 2026-12-15 | F1-23 | Captcha soporta Turnstile (default) y hCaptcha; el sitio usa solo `VITE_CAPTCHA_SITE_KEY` y la Lambda guarda `CAPTCHA_SECRET`. | Permite elegir proveedor sin cambiar código y mantiene el secreto fuera del bundle. Sin site key el checkout muestra error de configuración y no permite enviar; no hay checkbox falso. |
| 2026-12-16 | F0-08 / F1-03 | F0-08 se define internamente con datos mock configurables desde el POS (métodos, cuentas, QR, retiro y WhatsApp); los valores reales se reemplazarán antes de cobrar a clientes reales. `storefront_settings` recibe solo `select/insert/update` para `authenticated` y conserva RLS: lectura para staff activo, escritura solo ADMIN. | Desbloquea la operación y el checkout con datos de ejemplo sin exponer la tabla a `anon`; la UI ADMIN necesita privilegios SQL efectivos sobre la RLS ya existente. |
| 2026-12-16 | F1-03 / F1-04 | El QR de cobro se guarda en un bucket público nuevo `storefront-assets` (2 MB; JPEG/PNG/WebP) con política de Storage API solo para ADMIN; `qr_image_path` almacena la URL pública versionada. Los comprobantes de clientes siguen en el bucket privado `payment-proofs`. | El QR está diseñado para mostrarse a cualquier cliente en la página del pedido y el storefront ya lo consume como `<img src>`; un bucket privado + URLs firmadas añadiría complejidad sin proteger información sensible. El nombre versionado evita caché vieja al reemplazar el QR. |

---

## 15. RIESGOS Y MITIGACIONES

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Sobreventa por doble fuente de stock | Alto | Un solo inventario + reservas con bloqueo de fila (D-02, D-05). |
| Pedidos fantasma que reservan stock | Medio | Expiración, captcha, límites de tasa, topes por pedido. |
| Pagos manuales mal conciliados | Medio | Panel de revisión, monto esperado visible, conciliación periódica. |
| Fraude con comprobantes falsos | Medio | Verificar el abono en la cuenta/app bancaria antes de aprobar; no entregar sin confirmar. |
| Requisito de NIT retrasa la pasarela | Alto (Fase 3) | Fase 1 funcional sin pasarela; iniciar trámite de NIT en paralelo. |
| Incumplimiento tributario por vender sin facturar | Alto | Validar con contador; limitar en el tiempo la etapa manual. |
| Exposición accidental de datos del POS en la tienda | Alto | RLS estricto, vistas públicas, solo `anon key`, dominios separados. |
| Precio neto mal interpretado en la tienda | Medio | `sale_price` es neto y es el precio final en Fase 1 (2026-12-11); no sumar IVA hasta activar facturación. Al activar SIAT, recalcular y comunicar el cambio de precio. |
| La conversión cobra un precio distinto al pagado | Alto | Honrar `order_items.unit_price` congelado en `create_order`; no llamar a `post_sale` sin adaptar su recálculo. Prueba obligatoria en F1-11. |
| SPA con SEO débil | Bajo-Medio | Prerender del catálogo en Fase 2 (F2-04). |
| Cambios de esquema del POS rompen la tienda | Medio | Tipos generados compartidos + CI con pruebas de ambas apps. |

---

## 16. PREGUNTAS ABIERTAS (RESOLVER Y REGISTRAR EN LA BITÁCORA)

1. ¿Qué métodos de pago manuales ofrecerá el cliente y con qué cuentas/QR? *(Cliente 2026-12-11: aún sin definir; se cierra en F0-08.)*
2. ¿Entrega a domicilio, solo retiro en tienda, o ambos? ¿Cobertura y tarifas?
3. ¿Tiempo de expiración deseado para pedidos sin pago (por defecto 24 h)?
4. ¿Cuántos productos se publican al inicio y quién carga fotos y descripciones?
5. ¿Hay varias sucursales/almacenes en el inventario?
6. ¿Los productos se venden por unidad, peso o medida (cantidades fraccionarias)?
7. ¿Cuál es el plan del cliente para obtener NIT y cuándo?
8. ¿Qué régimen/mecanismo de facturación recomienda su contador?
9. **Resuelta 2026-12-11:** el precio neto se mantiene como precio final hasta activar facturación; en Fase 1 no se suma IVA. Al activar SIAT se define el desglose y el redondeo.
10. **Resuelta 2026-12-11:** el precio neto se congela al crear el pedido y se honra al convertir, sin cobrar diferencias. MANAGER aprueba descuentos hasta 10 % del subtotal y ADMIN hasta `storefront_settings.admin_discount_limit`; CASHIER no aprueba promociones del storefront. El valor inicial del tope de ADMIN se define en F1-05.
11. **Pendiente 2026-12-11:** en la confirmación manual en caja, ¿un prepago por QR/transferencia debe mover `cash_movements` o solo el efectivo/`pay_at_store`?
12. **Pendiente 2026-12-11:** cliente invitado: ¿se crea un registro en `customers` cuando da documento, o el pedido queda solo con snapshots y `customer_id` nullable? La propuesta es lo segundo.

> **Preguntas técnicas detectadas en F0:** mapeo de métodos de pago online al enum de `sale_payments`, cliente invitado (`customers` vs. snapshots), caja para ventas prepagadas, `pg_cron`, límites/tipo de archivo en Storage, pruebas de DB/RLS y uso de `service_role`. Están desarrolladas en **`docs/audit/F0-audit.md` §5** y deben resolverse antes de F1-01/F1-06/F1-08. El congelamiento del precio y los límites de descuento ya quedaron resueltos el 2026-12-11.

---

## 17. GLOSARIO

- **SIM:** System Inventory Management (sistema de inventario).
- **POS:** Point of Sale (punto de venta).
- **NIT:** Número de Identificación Tributaria (Bolivia).
- **SIN / SIAT:** Servicio de Impuestos Nacionales / Sistema de facturación en línea.
- **QR Simple:** estándar de pago interoperable por código QR entre bancos y billeteras de Bolivia.
- **RPC:** función de PostgreSQL invocada vía Supabase.
- **RLS:** Row Level Security (seguridad a nivel de fila).
- **Idempotencia:** repetir una operación produce el mismo resultado sin duplicar efectos.
- **Gate:** condición obligatoria para cerrar una fase.
