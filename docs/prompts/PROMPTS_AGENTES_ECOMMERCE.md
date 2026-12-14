# GUÍA DE DESARROLLO CON AGENTES + PROMPTS POR FEATURE

Complemento de `PLAN_ECOMMERCE_FERRETERIA.md`. Cubre **Fase 0 y Fase 1**. Los prompts de Fase 2 y 3 se generan cuando se cumpla el gate de la fase anterior (dependen de lo que se decida y construya antes).

---

## PARTE A: RECOMENDACIONES PARA QUE FUNCIONE

1. **Reglas permanentes en el repo, no en cada prompt.** Crea `AGENTS.md` (o `CLAUDE.md`) en la raíz con el bloque de la sección B. Así cada prompt de feature es corto y no se contradice.
2. **Una tarea = una sesión nueva = una rama = un PR.** Sesiones largas acumulan contexto basura. Rama sugerida: `feat/F1-06-create-order`.
3. **El plan es la fuente de verdad.** Los prompts referencian IDs del plan (F1-06) y rutas de archivos; no pegues el contenido del plan dentro del prompt.
4. **Primero contrato, luego implementación.** Define firmas de RPC y tipos (F1-06/07/09) antes de construir UI. Así la tienda y el panel pueden avanzar en paralelo contra tipos generados o mocks.
5. **Fase 0 es solo lectura.** El agente audita y reporta; no escribe código. Evita que invente tablas.
6. **Criterios de aceptación ejecutables.** Cada prompt exige pruebas concretas (concurrencia, idempotencia, RLS). "Funciona" no es criterio.
7. **Entorno aislado.** Trabajar contra Supabase local (`supabase start`). Los agentes **no reciben** credenciales de producción ni la `service_role` en ningún `.env` del frontend.
8. **Revisión humana obligatoria en lo crítico:** RLS, grants, RPC `SECURITY DEFINER`, `convert_order_to_sale`, Lambda y Amplify. Esto es donde un error cuesta dinero o expone datos.
9. **Segundo agente como revisor.** Tras cada PR crítico, abre otra sesión con el prompt de revisión (sección D) sin que vea el razonamiento del primero.
10. **Orden de ejecución** (lo paralelizable está marcado):

```
F0 (secuencial) ──► 1.1 BD ──► 1.2 RPC ──┬──► 1.4 Panel POS
                                          └──► 1.3 Storefront (puede iniciar en paralelo con mocks/tipos)
                                                      │
                                    1.5 Lambda/Amplify/CI ──► 1.6 E2E, seguridad, piloto
```

11. **Si hay ambigüedad, el agente pregunta y se detiene.** Nunca asume nombres de columnas ni reglas de negocio.
12. **Al terminar, el agente actualiza el plan** (estado de tareas y Bitácora) en el mismo PR.
13. **Tareas pequeñas.** Si un prompt produce más de ~400 líneas de diff o toca más de 2 capas, divídelo.
14. **Seeds y datos de prueba** deben existir antes de la UI (productos con stock 0, 1 y muchos; unidades fraccionarias) para probar bordes.

---

## PARTE B: BLOQUE PERMANENTE (copiar en `AGENTS.md`)

```
# Reglas del proyecto (obligatorias)
Proyecto: e-commerce para ferretería integrado a POS + Inventario (Supabase). Monorepo npm workspaces.
Stack: React 19, TypeScript 5.9, Vite 8, React Router 7, TanStack Query 5, Supabase (Postgres 17, Auth, RPC, Realtime, Storage), handler Lambda/API Gateway, Amplify.

1. Lee primero docs/plans/PLAN_ECOMMERCE_FERRETERIA.md: secciones 0, 2 (decisiones D-01..D-14) y la tarea asignada. No contradigas las decisiones; si crees que una debe cambiar, detente y propón el cambio.
2. No inventes tablas, columnas, rutas ni endpoints. Léelos de supabase/migrations y de los tipos generados. Si falta información, pregunta y detente.
3. Trabaja SOLO la tarea asignada. No refactorices ni "mejores" código fuera de alcance.
4. Seguridad: el storefront usa solo la anon key; nunca la service_role. anon no accede directo a tablas; solo vistas públicas y RPC. Precios y totales se recalculan siempre en servidor. Montos en numeric(12,2), nunca float.
5. Toda migración es nueva (nunca editar migraciones aplicadas), reversible y probada en limpio con `supabase db reset`.
6. TypeScript estricto, sin `any`. Usa tipos generados de Supabase y packages/shared.
7. Escribe pruebas para cada criterio de aceptación. Ejecuta lint, typecheck, build y pruebas antes de terminar; reporta resultados reales, no supuestos.
8. Commits pequeños y en inglés (Conventional Commits). Rama por tarea: feat/<ID>-<slug>.
9. Al terminar: marca la tarea en el plan (sección 13 y 14), y entrega un resumen con: qué hiciste, archivos tocados, cómo probarlo, riesgos y supuestos pendientes.
10. No ejecutes comandos contra producción ni uses credenciales reales.
```

---

## PARTE C: PROMPTS POR FEATURE

> **Plantilla de cada prompt:** Objetivo · Lee primero · Alcance · Restricciones · Entregables · Aceptación · Al terminar.
> Todos asumen que `AGENTS.md` ya contiene el bloque de la parte B.

---

### FASE 0 (solo lectura y preparación)

#### P0-A — Auditoría del esquema y del checkout (F0-01, F0-02, F0-03)
```
Objetivo: auditar el sistema existente SIN modificar código ni migraciones.
Lee primero: docs/plans/PLAN_ECOMMERCE_FERRETERIA.md (secciones 3 y 5), supabase/migrations, tipos generados, el handler Lambda de checkout y el código del POS que lo invoca.

Tarea:
1. Completa la lista de "Supuestos a verificar" (sección 3) con evidencia: nombre real de tablas (productos, stock/movimientos, ventas, detalle de ventas, clientes, caja, perfiles/roles), tipos de ID, unidades y cantidades fraccionarias, modelo de precios/impuestos, multi-sucursal.
2. Documenta paso a paso qué hace hoy el checkout del POS: validaciones, descuento de stock, registros creados, manejo de errores y transacciones. Indica si es reutilizable para convertir un pedido en venta y qué habría que extraer.
3. Documenta cómo se identifica a un usuario "staff" (roles/claims) y qué políticas RLS existen.
4. Propón (sin implementar) el mapeo de mi borrador de tablas (sección 5 del plan) al esquema real: qué nombres cambian y qué FK apuntan a qué.

Restricciones: no modifiques archivos salvo crear docs/audit/F0-audit.md. No inventes: si no puedes verificar algo, márcalo "NO VERIFICADO".
Entregable: docs/audit/F0-audit.md con secciones por punto, rutas de archivo citadas y lista de preguntas abiertas.
Aceptación: cada supuesto de la sección 3 tiene estado Verificado/Diferente/No verificado con evidencia.
Al terminar: actualiza secciones 3 y 5 del plan con los hallazgos y registra en la Bitácora.
```

#### P0-B — Preparación del monorepo (F0-04, F0-05, F0-06)
```
Objetivo: dejar el monorepo listo para agregar la tienda, sin cambiar comportamiento del POS.
Lee primero: docs/audit/F0-audit.md, package.json raíz, estructura actual, config de Amplify.
Decisión ya tomada (F0-04): <PEGAR AQUÍ opción (a) o (b) elegida por el humano>.

Tarea:
1. Aplica la estructura decidida (workspaces "apps/*" y "packages/*").
2. Crea packages/shared (TypeScript, build con tsc o tsup, exporta un index vacío con un tipo de ejemplo) y verifica que apps lo puedan importar.
3. Agrega script npm `types:gen` que ejecute `supabase gen types typescript` hacia packages/shared (o packages/supabase) y documenta su uso.
4. Verifica que el POS compila y sus pruebas existentes siguen pasando.

Restricciones: no muevas código del POS salvo que la opción (b) lo exija; sin cambios funcionales.
Aceptación: `npm install`, `npm run build` (todos los workspaces), lint y pruebas existentes en verde; el POS arranca igual que antes.
Al terminar: actualiza el plan (F0-04..F0-06) y deja README corto en packages/shared.
```

---

### FASE 1.1 — Base de datos

#### P1-1 — Tablas del e-commerce (F1-01, F1-05)
```
Objetivo: crear las tablas de pedidos y su configuración.
Lee primero: plan (secciones 5, 6, 7 y 8), docs/audit/F0-audit.md (mapeo al esquema real).

Tarea: crea UNA migración nueva con orders, order_items, stock_reservations, payments y store_settings, adaptadas al esquema real (FK correctas, tipos de ID reales, cantidades con numeric(12,3), montos numeric(12,2)). Incluye CHECK de estados, índices (public_token, payment_status, expires_at, order_id en tablas hijas, product_id en reservas activas) y trigger de updated_at. Crea un seed de store_settings (order_expiry_hours=24, invoicing_enabled=false, payment_methods_enabled, datos de cobro de ejemplo).

Restricciones: sin RLS todavía (lo hace P1-3) pero deja las tablas SIN grants para anon. No toques tablas existentes del POS salvo agregar columnas imprescindibles y documentadas.
Aceptación: `supabase db reset` aplica todo limpio; los tipos se regeneran sin errores; hay una migración down o nota de reversión; constraints rechazan estados inválidos (prueba SQL).
Al terminar: actualiza el plan y la sección 5 con el DDL final.
```

#### P1-2 — Publicación de productos y vista pública (F1-02)
```
Objetivo: exponer a la tienda solo lo publicable, con disponibilidad real.
Lee primero: plan (5.1, 5.2), audit (dónde vive el stock).

Tarea: agrega el flag de publicación a productos (is_published o equivalente, por defecto false) y crea la vista storefront_products con: id, nombre, descripción, precio, imagen, categoría, unidad y available_qty = stock real − reservas activas. Sin costos, márgenes ni campos internos. Debe ser seguro con security_invoker o con permisos explícitos (justifica la elección).
Aceptación: pruebas SQL: producto no publicado no aparece; available_qty baja al crear una reserva y vuelve al liberarla; la vista no expone columnas internas.
Al terminar: actualiza el plan.
```

#### P1-3 — RLS, grants y Storage (F1-03, F1-04)
```
Objetivo: cerrar el acceso. Esta tarea es crítica de seguridad: se revisará por un humano.
Lee primero: plan (secciones 7 y 8), audit (modelo de roles staff).

Tarea:
1. Activa RLS en las 5 tablas nuevas. Políticas: staff puede leer/gestionar según el esquema de roles existente; anon sin acceso directo.
2. Grants mínimos: anon solo `select` en storefront_products. Revoca todo lo demás.
3. Crea bucket privado `payment-proofs` con límite de tamaño y tipos (jpg, png, webp, pdf) y políticas: staff lee; la subida se hará con URL firmada emitida por RPC.
4. Escribe pruebas (pgTAP o SQL) que se ejecuten como anon, como usuario autenticado no staff y como staff.
Aceptación: anon no puede select/insert/update/delete en orders, order_items, stock_reservations, payments, store_settings (probado); usuario autenticado no staff tampoco; staff sí. Un archivo no permitido es rechazado.
Al terminar: lista en el PR cada política y su justificación.
```

---

### FASE 1.2 — Lógica de negocio (RPC)

#### P1-4 — `create_order` con reservas y concurrencia (F1-06, parte de F1-11)
```
Objetivo: crear pedidos de forma segura y sin sobreventa. Tarea crítica: revisión humana obligatoria.
Lee primero: plan (secciones 6, 7, 8), audit, migraciones de P1-1..P1-3.

Tarea: implementa RPC create_order(payload jsonb, idempotency_key text) SECURITY DEFINER con set search_path = '' y grants solo a anon/authenticated.
Reglas:
- Valida el payload (items 1..N máximo configurable, qty > 0, producto publicado, unidad/fracciones válidas).
- Recalcula precios desde la tabla de productos; ignora cualquier precio del cliente.
- Bloquea las filas de producto involucradas en orden determinista (evitar deadlocks) y verifica available_qty.
- Crea orders, order_items (precio congelado), stock_reservations y fija expires_at con store_settings.order_expiry_hours.
- Idempotencia: misma idempotency_key devuelve el pedido existente sin duplicar.
- Retorna order_number, public_token, total, expires_at.
- Errores tipados y claros (sin_stock, producto_no_disponible, payload_invalido).
Pruebas obligatorias: (a) stock=1 y dos llamadas concurrentes → exactamente una exitosa; (b) reintento con misma key no duplica; (c) precio manipulado en payload se ignora; (d) cantidad fraccionaria según reglas; (e) pedido con ítems de varios productos revierte completo si uno falla.
Al terminar: documenta la firma y los errores en el plan (contrato para la UI).
```

#### P1-5 — Consulta de pedido y comprobante (F1-07) -- aqui
```
Objetivo: permitir al cliente ver su pedido y subir comprobante.
Tarea: implementa get_order(public_token), create_proof_upload(public_token) y submit_payment_proof(public_token, path). get_order devuelve solo campos seguros (sin datos internos ni de otros pedidos). create_proof_upload emite ruta/URL firmada en payment-proofs con nombre no adivinable. submit_payment_proof valida que la ruta pertenezca a ese pedido, crea/actualiza payments y pasa payment_status a proof_submitted solo desde pending o rejected.
Aceptación: token inválido no revela nada; no se puede subir comprobante a un pedido pagado, expirado o cancelado; un token no accede a otro pedido; transiciones inválidas son rechazadas.
Al terminar: documenta el contrato en el plan.
```

#### P1-6 — Conversión de pedido a venta (F1-08)
```
Objetivo: convertir un pedido pagado en venta real del POS. Tarea crítica: revisión humana obligatoria.
Lee primero: docs/audit/F0-audit.md (lógica de checkout del POS), plan D-09.

Tarea: implementa convert_order_to_sale(order_id) interna (no expuesta a anon). Reutiliza o extrae la lógica de checkout del POS en lugar de duplicarla: crea la venta y su detalle, descuenta stock real, libera reservas del pedido y guarda sale_id. Debe ser idempotente y atómica. Si el POS usa una Lambda para esto, propone y justifica en el PR la mejor forma de compartir la lógica (RPC común vs. llamada) antes de implementar.
Aceptación: llamarla dos veces no duplica venta ni descuento; stock real y reservas quedan consistentes; si falla a mitad, nada queda a medias; la venta aparece en el POS con origen "online".
Al terminar: actualiza el plan y deja nota de cualquier cambio en la lógica del POS.
```

#### P1-7 — Revisión de pagos y cumplimiento (F1-09)
```
Objetivo: acciones del staff con transiciones validadas.
Tarea: implementa review_payment(order_id, approve, reason), mark_paid_at_store(order_id), update_fulfillment(order_id, new_status) y cancel_order(order_id, reason). Solo staff (verificar rol dentro de la función). Valida transiciones según plan sección 6 (preparing solo con payment_status=paid salvo pay_at_store). Aprobar llama a convert_order_to_sale. Rechazar vuelve a un estado que permita reintento y guarda el motivo y quién revisó. Cancelar libera reservas.
Aceptación: usuario no staff no puede ejecutarlas; transiciones inválidas fallan con error claro; aprobar dos veces no duplica; cancelar libera reservas; auditoría (reviewed_by, reviewed_at) registrada.
```

#### P1-8 — Expiración automática (F1-10)
```
Objetivo: liberar stock de pedidos no pagados.
Tarea: implementa expire_orders() y prográmala con pg_cron cada 5–10 minutos. Expira pedidos con payment_status en (pending, rejected) y expires_at vencido; marca expired, libera reservas y es idempotente y segura ante ejecuciones concurrentes (usar FOR UPDATE SKIP LOCKED).
Aceptación: prueba con pedidos vencidos y no vencidos; un pedido en proof_submitted NO expira automáticamente; ejecutar dos veces seguidas no cambia el resultado; el stock disponible se recupera.
Al terminar: documenta cómo verificar el job y cómo desactivarlo.
```

---

### FASE 1.3 — Storefront

#### P1-9 — Scaffold de la tienda (F1-12)
```
Objetivo: crear apps/storefront funcional y vacía.
Lee primero: plan (secciones 4 y 8), config del POS como referencia de estilo (NO importar código de apps/pos).
Tarea: workspace apps/storefront con Vite 8, React 19, TS estricto, React Router 7, TanStack Query 5, cliente Supabase con VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY únicamente, layout base (header, footer, rutas placeholder: /, /producto/:id, /carrito, /checkout, /pedido/:token), manejo de errores global y diseño responsive mobile-first. Usa packages/shared y tipos generados.
Aceptación: build y lint pasan; no hay ninguna referencia a service_role; no hay imports desde apps/pos; .env.example documentado.
```

#### P1-10 — Catálogo (F1-13)
```
Objetivo: navegar y buscar productos.
Tarea: listado desde storefront_products con paginación, búsqueda por texto, filtro por categoría y página de producto. Muestra available_qty (agotado, pocas unidades), unidad de medida e imagen con placeholder. React Query con claves bien definidas y estados de carga/vacío/error. Estados accesibles y responsive.
Aceptación: pruebas de componentes para búsqueda, filtro y producto agotado; sin N+1 de consultas; funciona bien en móvil.
```

#### P1-11 — Carrito (F1-14) falta
```
Objetivo: carrito confiable en el cliente.
Tarea: estado de carrito persistido localmente (versionado del esquema guardado), agregar/quitar/cambiar cantidad, respeta unidad y fracciones, valida contra available_qty al cargar y revalida al ir a checkout, muestra totales estimados con la lógica de packages/shared y deja claro que el total final lo confirma el servidor.
Aceptación: pruebas unitarias del cálculo y de la persistencia; si un producto deja de estar disponible o cambia de precio, el carrito lo notifica sin perder el resto.
```

#### P1-12 — Checkout invitado (F1-15) ejecutado
```
Objetivo: crear el pedido desde la tienda.
Lee primero: contrato de create_order documentado en el plan.
Tarea: formulario con validación (zod): nombre, teléfono, correo opcional, método de entrega (pickup/delivery con dirección condicional), datos fiscales OPCIONALES (tipo y número de documento, razón social), selección de método de pago habilitado desde store_settings, captcha, y envío con idempotency_key generada una vez por intento (no regenerar en reintentos). Maneja errores tipados (sin stock, precio cambió) con mensajes claros. Al éxito redirige a /pedido/:public_token.
Aceptación: doble clic en "Confirmar" no crea dos pedidos; errores de stock se muestran por producto; datos fiscales opcionales no bloquean el pedido; pruebas de formulario y de la mutación.
```

#### P1-13 — Página de pedido y comprobante (F1-16, F1-17)
```
Objetivo: seguimiento del pedido por el cliente.
Tarea: /pedido/:token muestra estado de pago y de cumplimiento, resumen, tiempo restante antes de expirar y las instrucciones del método elegido (QR o datos de cuenta desde store_settings; dirección de retiro). Subida de comprobante vía create_proof_upload con validación de tipo/tamaño en cliente, vista previa y envío con submit_payment_proof. Si fue rechazado, muestra el motivo y permite reintentar. Maneja pedido expirado/cancelado y token inválido sin filtrar información. Refresco periódico del estado.
Aceptación: pruebas para cada estado; archivo inválido bloqueado; no se muestran datos de otros pedidos; accesible en móvil.
```

---

### FASE 1.4 — Panel de pedidos en el POS

#### P1-14 — Lista de pedidos online con Realtime (F1-18)
```
Objetivo: que el staff vea pedidos entrantes.
Tarea: en apps/pos agrega la sección "Pedidos online" con lista, filtros por payment_status y fulfillment_status, búsqueda por número/cliente/teléfono, indicadores de pedidos con comprobante pendiente y suscripción Realtime a orders (con limpieza de la suscripción y reconexión). Respeta el sistema de rutas, permisos y estilos del POS.
Aceptación: un pedido nuevo aparece sin recargar; usuarios sin rol staff no ven la sección; sin fugas de suscripciones (prueba de montaje/desmontaje).
```

#### P1-15 — Detalle y acciones del pedido (F1-19, F1-20, F1-21, F1-22) ejecutado
```
Objetivo: operar un pedido de punta a punta.
Tarea: vista de detalle con ítems, datos del cliente, comprobante vía URL firmada temporal, monto esperado destacado y acciones: Aprobar, Rechazar (motivo obligatorio), Cobrado en tienda, y cambios de cumplimiento (preparando, listo para retiro, enviado, completado, cancelar). Confirmaciones en acciones destructivas, botones deshabilitados según el estado permitido, manejo de errores de las RPC y enlace wa.me prellenado con mensaje por estado.
Aceptación: solo se ofrecen transiciones válidas; aprobar genera la venta y baja el stock (verificable en el POS); doble clic no duplica; pruebas de componentes y un E2E del flujo de aprobación.
```

---

### FASE 1.5 — Backend serverless y despliegue

#### P1-16 — Captcha y rate limiting (F1-23)
```
Objetivo: proteger create_order contra abuso. Tarea crítica: revisión humana obligatoria.
Lee primero: handler Lambda existente, configuración de /api/* en Amplify.
Tarea: agrega un endpoint (por ejemplo POST /api/orders) que verifique el token de captcha (Turnstile/hCaptcha) con el secreto en variable de entorno de la Lambda, aplique límite de tasa por IP y por teléfono, valide el payload y llame a create_order. Decide y justifica en el PR si la llamada a la BD usa una clave de servicio solo en la Lambda o un rol restringido, y por qué. Actualiza el checkout de la tienda para usar este endpoint.
Aceptación: sin captcha válido → 4xx; superado el límite → 429; no hay secretos en el bundle del frontend; pruebas del handler con mocks y un caso real contra Supabase local.
```

#### P1-17 — Amplify y CI (F1-24, F1-25)
```
Objetivo: despliegue independiente y seguro. Tarea crítica: revisión humana obligatoria.
Tarea: configura amplify.yml para monorepo con dos app roots (pos y storefront), variables de entorno separadas y sin compartir secretos, rewrites /api/*. Agrega pipeline CI que ejecute lint, typecheck, pruebas y build solo de los workspaces afectados, y aplique migraciones en staging antes de producción. Documenta dominios (tienda.* y pos.*) y pasos de rollback.
Aceptación: un cambio en storefront no redespliega el POS y viceversa; la anon key es la única clave en el build de la tienda; el pipeline falla si una migración falla.
Restricción: no ejecutes nada contra producción; entrega la configuración y la guía para que un humano la aplique.
```

---

### FASE 1.6 — Pruebas y salida

#### P1-18 — E2E y seguridad (F1-26, F1-27)
```
Objetivo: validar el flujo completo y la seguridad antes del piloto.
Tarea: con Playwright (o la herramienta ya usada en el repo) automatiza: crear pedido → subir comprobante → aprobar en POS → verificar venta y stock → completar entrega; además flujos de rechazo y reintento, expiración, y dos clientes comprando el último ítem. Suite de seguridad: anon sin acceso a tablas, un token no ve pedidos ajenos, límites de tasa, subida de archivos inválidos, intentos de manipular precios.
Aceptación: suite en verde y ejecutable en CI; cada riesgo de la sección 15 del plan con prueba asociada o justificación de por qué no aplica; reporte de hallazgos en docs/qa/F1-report.md.
```

#### P1-19 — Runbook operativo (F1-29)
```
Objetivo: manual para el dueño del negocio, no técnico.
Tarea: documento en español, claro y con pasos numerados: cómo revisar y aprobar pagos (verificar el abono en el banco antes de aprobar), qué hacer con pedidos expirados o rechazados, cómo ajustar stock y publicar productos, cómo avisar al cliente, y a quién contactar ante errores. Incluye capturas o descripciones de pantalla.
Aceptación: lenguaje sin tecnicismos; cubre los 8 escenarios más frecuentes; revisado por una persona no técnica.
```

---

## PARTE D: PROMPTS TRANSVERSALES

#### R — Revisor independiente (usar en cada PR crítico, en sesión nueva)
```
Eres revisor. No escribas código nuevo. Revisa el PR/rama <RAMA> contra la tarea <ID> del plan.
Lee: docs/plans/PLAN_ECOMMERCE_FERRETERIA.md (secciones 2, 6, 7, 8) y el diff.
Evalúa y reporta con severidad (Crítico/Alto/Medio/Bajo), archivo y línea:
1. ¿Cumple todos los criterios de aceptación? ¿Hay pruebas reales para cada uno?
2. Seguridad: RLS/grants, SECURITY DEFINER sin search_path, confianza en datos del cliente, exposición de secretos, inyección.
3. Concurrencia e idempotencia: condiciones de carrera, deadlocks, doble ejecución.
4. Violaciones de las decisiones D-01..D-14 o cambios fuera de alcance.
5. Casos borde no cubiertos (stock 0, fracciones, pedido expirado a mitad del pago).
Ejecuta las pruebas y reporta resultados reales. Termina con veredicto: Aprobar / Cambios requeridos, y lista priorizada.
```

#### C — Retomar trabajo (cuando una sesión se cortó)
```
Retoma el proyecto. Lee docs/plans/PLAN_ECOMMERCE_FERRETERIA.md (secciones 0, 13 y 14), AGENTS.md y `git log --oneline -20` y `git status`.
1. Identifica la tarea en curso `[~]` o la primera pendiente `[ ]`.
2. Revisa el trabajo parcial en la rama correspondiente, ejecuta las pruebas y dime qué está hecho, qué falta y qué está roto. No modifiques nada aún.
3. Espera mi confirmación y continúa solo esa tarea.
```

#### B — Bug o desviación detectada
```
Problema: <descripción, pasos para reproducir, resultado esperado vs real>.
Primero escribe una prueba que reproduzca el fallo y confirma que falla. Luego corrige con el cambio mínimo, confirma que pasa y que no rompe otras pruebas. No hagas refactors. Explica la causa raíz y si el plan o el contrato necesitan actualizarse.
```

---

## PARTE E: CHECKLIST ANTES DE ACEPTAR CUALQUIER PR DE AGENTE

- [ ] Resuelve solo la tarea indicada (diff acotado).
- [ ] Pruebas nuevas cubren cada criterio de aceptación y pasan en CI.
- [ ] Lint, typecheck y build limpios.
- [ ] Sin secretos, sin `any`, sin `service_role` en el frontend.
- [ ] Migraciones nuevas, aplican con `supabase db reset`, tipos regenerados.
- [ ] Plan actualizado (estado + Bitácora).
- [ ] Revisión humana si toca RLS, RPC `SECURITY DEFINER`, conversión a venta, Lambda o Amplify.
- [ ] Probado manualmente el flujo afectado en entorno local o staging.
