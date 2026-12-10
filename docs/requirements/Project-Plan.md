# Project Plan & Work Estimate

**Planning baseline:** MVP for one small hardware store  
**Estimate:** 6–9 calendar weeks with one developer, part-time stakeholder support; 4–6 weeks may be possible for a tightly reduced MVP with AI assistance but carries higher risk.

## 1. Work breakdown and estimate

| Phase | Activities | Estimate |
|---|---|---:|
| 0. Discovery | Interview owner/staff, observe current workflows, inventory format, tax/receipt requirements | 2–4 days |
| 1. Requirements & UX | SRS approval, flows, wireframes, permission matrix, backlog | 3–5 days |
| 2. Foundation | Monorepo, React/Vite, CI, local Supabase (CLI/Docker), auth, schema/migrations, design system, AWS Amplify Hosting + API Gateway/Lambda setup | 4–6 days |
| 3. Catalog | Product/category/unit CRUD, search, import template, images | 4–6 days |
| 4. Inventory | Movement ledger, balances, adjustments, stock counts, alerts | 5–7 days |
| 5. POS | Cart, sale posting, payment records, receipt, reversals | 6–9 days |
| 6. Cash | Opening, cash movements, closing, reconciliation | 3–5 days |
| 7. Purchasing | Suppliers, purchase orders, receiving, stock updates | 4–6 days |
| 8. Customers & reports | Customer history, sales/inventory/purchase/cash reports, utility + tax simulator | 4–6 days |
| 8b. Billing / SIAT (configurable add-on, §10) | BillingProvider abstraction, CUFD/CUF, invoice emission, contingency, catalogs, daily report, mode toggle | 6–9 days (optional) |
| 9. QA & UAT | Automated tests, data validation, user acceptance, fixes | 5–8 days |
| 10. Deployment & training | AWS Amplify production config, API Gateway/Lambda deploy, import, training, pilot, go-live | 3–5 days |
| **Base total (without billing)** | **Indicative effort** | **43–67 person-days** |
| **Total with SIAT billing add-on** | **Base + billing module** | **49–76 person-days** |

The base estimate excludes multi-branch functionality, payment gateway, and data cleanup beyond agreed scope. The **SIAT billing module is an explicit, configurable add-on**: it is built once and the client decides at any time whether to bill or not (§10).

## 2. Proposed schedule
| Week | Target |
|---|---|
| 1 | Discovery, SRS, workflows, wireframes, acceptance criteria |
| 2 | Project foundation, auth, database, permissions |
| 3 | Product catalog and initial data import |
| 4 | Inventory ledger, adjustments, alerts |
| 5 | POS and sale transaction |
| 6 | Cash register and purchasing |
| 7 | Reports, customers, audit review, utility + tax simulator |
| 8 | QA, UAT, fixes, training |
| 8b (optional track) | Billing/SIAT module can be built in parallel from week 6 once sales and settings exist; adds 1–2 weeks if enabled |
| 9 | Pilot, deployment, handover buffer |

## 3. Deliverables
- Approved requirements and MVP scope
- UX wireframes/prototype
- Source code repository and CI
- Database migrations and seed scripts
- MVP application
- Automated test suite and test report
- UAT sign-off
- User and admin manuals
- Deployment/rollback documentation
- AWS Amplify Hosting configuration (`amplify.yml`, rewrites, branch environments) and API Gateway/Lambda deployment runbook (AWS SAM), including the zero-cost free-tier budget and $0.01 billing alerts
- Training material
- Production handover checklist
- **Configurable SIAT billing module** with `BillingProvider` abstraction, mode toggle (`INTERNAL_ONLY` default / `SIAT`), CUFD/CUF lifecycle, contingency queue, SIN catalog mappings, daily report, and annulment/credit-note workflow
- **Billing activation runbook** so the owner can enable invoicing without a code change

## 4. Roles and responsibilities
| Role | Responsibility |
|---|---|
| Business Owner | Priorities, policies, approval, acceptance |
| Store Manager | Workflow validation, pilot, staff feedback |
| Cashier/Inventory staff | UAT and usability feedback |
| Developer | Architecture, implementation, tests, deployment |
| Accounting advisor | Tax/invoicing/costing validation if applicable |

## 5. Milestone exit criteria
- M1 Discovery: workflows and assumptions confirmed.
- M2 Foundation: authentication, database migration, and role checks pass on the local Supabase instance before any remote deployment.
- M3 Catalog: import sample data and search validated.
- M4 Inventory: stock ledger reconciliation passes.
- M5 POS: sale/payment/stock transaction tests pass.
- M6 Operations: cash close and purchase receiving pass.
- M7 UAT: critical acceptance criteria signed.
- M7b Billing (if add-on enabled): internal-only mode leaves sales untouched; enabling SIAT mode and issuing an invoice with CUFD/CUF, QR and sequential numbering passes against the SIAT test environment; contingency queue replays successfully; mode switch leaves historical documents unchanged.
- M8 Go-live: backup, restore test, access review, training completed.

## 6. Change control
Any scope change after SRS approval must include:
1. Description and business reason
2. Impact on schedule, cost, data, security, and testing
3. Priority (Must/Should/Could/Won't)
4. Owner approval
5. Updated requirements, backlog, and version

## 7. Estimation assumptions
- One developer; owner/staff available for weekly review.
- Product data supplied in spreadsheet or manageable manual import.
- **Método de valuación obligatorio: Costo Promedio Ponderado (móvil / CPP). UEPS (LIFO) está descartado por no alinearse con normas contables/fiscales bolivianas; PEPS (FIFO) se evita por alta fricción operativa en ferretería con productos indistinguibles (clavos, tornillos, codos PVC, cables, lijas).**
- **Justificación documentada:**
  1. **Transición limpia al Régimen General (SIN):** Aceptado por DS N° 24051 y NC 2; al pasar a facturar y declarar IUE, no habrá que reconstruir el kardex ni solicitar cambio de método.
  2. **Compras mixto (con y sin factura):** Absorbe naturalmente compras con factura (costo neto excluye IVA recuperable cuando aplique) y compras sin factura o con retenciones (desembolso efectivo al costo).
  3. **Operación real de ferretería:** Evita recálculos en cascada por capas/lotes en productos físicamente indistinguibles al registrar ingresos tardíos o devoluciones.
  4. **Margenes reales de reposición:** Refleja el costo promedio actual tras cada compra, protegiendo al dueño de vender por debajo del costo de reposición ante variaciones de proveedores.
- **Reglas técnicas del CPP:**
  - Política de valuación bloqueada como parámetro global de gestión (no modificable libremente por usuarios sobre datos históricos).
  - En cada línea de venta (`venta_detalle`), almacenar `precio_unitario_venta` y `costo_promedio_momento` para congelar la utilidad bruta histórica.
  - Precisión decimal: `DECIMAL(18,6)` para costos unitarios y `DECIMAL(18,2)` para importes finales para evitar arrastres por redondeo.
- **Fiscal decoupling from day 1:** all monetary fields in purchases and sales must include `monto_neto`, `monto_iva` (initialized to `0`), and `monto_total`; `con_factura` flag on purchases and `tipo_comprobante` on sales (`NOTA_VENTA_INTERNA` by default, `FACTURA_SIAT` when the billing module is active).
- **Adaptador de facturación aislado:** `SiatAdapter` se construye y queda disponible desde el inicio (CUF/CUFD, catálogos SIN, eventos significativos, contingencia offline) sin alterar el flujo rápido del POS; `InternalReceiptProvider` atiende el modo por defecto y solo se activa SIAT por configuración (§10).
- **Costo de operación objetivo: USD 0/mes** usando AWS Free Tier (Amplify Hosting, Lambda, API Gateway, S3) y el plan gratuito de Supabase. Se excluyen NAT Gateway, Route 53/dominio propio, WAF, concurrencia aprovisionada y cualquier servicio de pago; se configuran alertas de facturación a USD 0.01. Las licencias gratuitas de 12 meses (Amplify, API Gateway, S3) exigen una decisión del dueño antes del mes 12: aceptar un costo mínimo, reducir uso o migrar.
- AI assistance does not remove review, test, or stakeholder acceptance.

## 8. Reglas de inventario y kardex para ferretería en Bolivia
- **Unidades de medida y fraccionamiento:** Unidad base de inventario por producto con factores de conversión explícitos (compra por caja, rollo, bolsa o quintal; venta por unidad, metro, kilo o fracción). El factor exacto aplicado se guarda en cada movimiento.
- **Kardex auditable e inmutable:** Todo movimiento (compra, venta POS, devolución, anulación, merma, rotura o ajuste) genera un registro inmutable en el kardex con usuario, fecha/hora, tipo de movimiento, documento de respaldo y motivo. Prohibida la edición directa del stock o costo unitario fuera de movimientos formales.
- **Módulo de Control Interno + Simulador Tributario:** Los reportes incluyen dos vistas:
  (a) **Utilidad Real Operativa:** ventas reales vs. costo promedio vendido.
  (b) **Simulador de Impacto Tributario:** proyección de márgenes aplicando IVA e IT, para ayudar al dueño a fijar precios competitivos antes de formalizar facturación.

## 9. Checklist de validación técnica (para activación futura de impuestos y SIAT)
- [ ] Método CPP bloqueado como parámetro global (no editable por usuarios en datos históricos)
- [ ] Todos los productos tienen `unit_id` asignado con factor de conversión documentado
- [ ] Cada `venta_detalle` almacena `precio_unitario_venta` y `costo_promedio_momento`
- [ ] Campos fiscales en compras y ventas: `monto_neto`, `monto_iva` (0 por defecto), `monto_total`, `con_factura`, `tipo_comprobante`
- [ ] Arquitectura de `BillingProvider` / `SiatAdapter` implementada y separada del flujo POS
- [ ] Modo de facturación configurable (`INTERNAL_ONLY` por defecto / `SIAT`) con cambio auditable solo por ADMIN
- [ ] Con `billing_mode = INTERNAL_ONLY`, el POS emite solo nota de venta interna y no realiza llamadas a SIAT
- [ ] Con `billing_mode = SIAT`, el POS puede emitir factura SIAT (CUF, CUFD, numeración secuencial, QR, catálogos SIN) o nota interna según decisión del cliente
- [ ] Ciclo de vida CUFD implementado (solicitud, activación, agotamiento, expiración, reporte de no utilizados)
- [ ] Modo contingencia y eventos significativos con cola de emisión y reenvío posterior
- [ ] Reporte diario SIAT generado y conciliado con facturas emitidas
- [ ] Anulación dentro de ventana regulatoria y notas de crédito/débito fuera de ventana
- [ ] Precisión decimal verificada: `DECIMAL(18,6)` costos, `DECIMAL(18,2)` importes
- [ ] Reportes de utilidad real y simulador tributario generando outputs consistentes
- [ ] Historial de kardex: todos los movimientos tienen usuario, fecha/hora, tipo, motivo y documento de respaldo
- [ ] No hay edición directa de stock ni costo unitario fuera de movimientos formales (validado por RLS/políticas)

## 10. Módulo de facturación SIAT configurable (opción del cliente)

**Decisión de producto:** El sistema **siempre incluye** la funcionalidad de facturación bajo normativa SIAT, pero su activación es una **opción de configuración**. El cliente decide facturar o no, y puede cambiar de modo sin reescribir el núcleo ni migrar datos.

**Modos soportados (`store_settings.billing_mode`):**
- `INTERNAL_ONLY` (**por defecto**): el POS emite solo nota de venta interna (`NOTA_VENTA_INTERNA`); no se contacta a SIAT; los campos fiscales se guardan en `0`.
- `SIAT`: el POS puede emitir factura electrónica conforme a SIAT. En cada venta el cliente puede elegir factura o nota interna (con un valor por defecto configurable).

**Alcance funcional del módulo (construido una vez, disponible siempre):**
1. **Configuración administrativa:** NIT, razón social, sucursal, punto de venta, modalidad (electrónica/computarizada en línea), ambiente (`TEST`/`PRODUCTION`), actividad económica, leyendas y resolución.
2. **Ciclo de vida CUFD:** solicitud, activación, control de vigencia, agotamiento y reporte de CUFD no utilizados.
3. **Generación de CUF y emisión de factura:** numeración secuencial por sucursal/POS/modalidad, documento del cliente (NIT/CI), desglose `monto_neto` / `monto_iva` (13%) / `monto_total`, código QR y XML según especificación vigente.
4. **Catálogos SIN:** mapeo de producto/servicio, unidad de medida, método de pago y tipo de documento de identidad.
5. **Contingencia y eventos significativos:** cola de emisión offline, registro del evento y reenvío/reporte posterior.
6. **Reporte diario:** conciliación de facturas emitidas, no emitidas, montos por método de pago y eventos del día.
7. **Anulación y notas de crédito/débito:** dentro de la ventana regulatoria o mediante nota cuando ya no procede anular.
8. **Auditoría y permisos:** facturas inmutables, cambios de modo y configuración auditados, capacidades por rol.

**Principios de diseño:**
- `BillingProvider` (interfaz) con implementaciones `InternalReceiptProvider` (siempre activa) y `SiatAdapter` (activa solo en modo `SIAT`). El flujo del POS no cambia entre modos.
- Cambiar de modo nunca altera documentos históricos: cada venta conserva su `tipo_comprobante` y sus importes fiscales.
- Las credenciales y certificados SIAT se almacenan server-side; nunca en el bundle del cliente.
- La validez fiscal de la emisión debe validarse con el contador/asesor tributario antes de operar en `PRODUCTION`.
