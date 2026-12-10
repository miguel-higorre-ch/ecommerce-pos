Actúa como un Arquitecto de Software Senior especializado en sistemas ERP, POS y normativa contable/tributaria de Bolivia (Ley N° 843, DS N° 24051, normativa SIAT del SIN y disposiciones vigentes de 2026 como la Ley N° 1733 sobre IVA Transparente y RND conexas).

Voy a compartirte el plan de implementación actual de un **Sistema de Inventario + POS para una ferretería en Bolivia**. Actualmente el cliente **no emite facturas** (opera en etapa inicial/informal o previa al Régimen General), pero el sistema debe nacer con una arquitectura contable sólida y preparada para activar la facturación electrónica (SIAT) a futuro sin migrar ni reescribir el núcleo.

Analiza mi plan de implementación y modifícalo/enriquecelo integrando obligatoriamente los siguientes criterios técnicos, contables y tributarios:

### 1. Método de Valuación de Inventarios: Costo Promedio Ponderado (CPP / Promedio Móvil)
- **Decisión obligatoria:** Establece **Costo Promedio Ponderado (móvil)** como único motor de valuación de inventarios. Descarta explícitamente UEPS (LIFO) por no estar alineado con normas contables ni criterios fiscales en Bolivia, y evita PEPS (FIFO) por la alta fricción operativa en ferretería.
- **Justificación que debe quedar documentada en el plan:**
  1. **Cumplimiento y transición limpia al Régimen General (SIN):** Es plenamente aceptado por el DS N° 24051 y la NC 2; cuando el negocio pase a facturar y declarar IUE, no habrá que reconstruir el kardex ni pedir autorización de cambio de método.
  2. **Manejo mixto de compras (con y sin factura):** Absorbe naturalmente compras con factura (donde el costo neto excluye el IVA recuperable cuando aplique) y compras sin factura o con retenciones (donde el desembolso efectivo va al costo).
  3. **Operación real de ferretería:** Evita recálculos en cascada por capas/lotes en productos indistinguibles físicamente (clavos, tornillos, codos PVC, cables, lijas) cuando se registran ingresos tardíos o devoluciones.
  4. **Márgenes reales de reposición:** Refleja el costo actual promedio tras cada compra, protegiendo al dueño de vender por debajo del costo de reposición ante variaciones de precios de proveedores.
- **Reglas técnicas para el CPP:**
  - La política de valuación debe quedar bloqueada como parámetro global de gestión (no modificable libremente por usuarios sobre datos históricos).
  - En cada línea de venta (`venta_detalle`), almacenar tanto `precio_unitario_venta` como `costo_promedio_momento` para congelar la utilidad bruta histórica de cada transacción.
  - Garantizar precisión decimal suficiente (ej. `DECIMAL(18,6)` para costos unitarios y `DECIMAL(18,2)` para importes finales) para evitar arrastres por redondeo.

### 2. Diseño de Datos Preparado para Tributación Futura (Modo No-Facturado -> Régimen General / SIAT)
- **Desacoplamiento fiscal desde el día 1:**
  - En compras y ventas, incluir siempre los campos `monto_neto`, `monto_iva` (en `0` mientras no facture) y `monto_total`, además de flags como `con_factura` en compras y `tipo_comprobante` (`NOTA_VENTA_INTERNA` hoy vs. `FACTURA_SIAT` a futuro) en ventas.
  - Preparar el motor de precios para soportar tanto el esquema tradicional como el **IVA Transparente** (Ley N° 1733 / RND 102600000034 y reglamentación vigente), manteniendo separados el precio neto, el impuesto (13%) y el total a pagar mediante un servicio/estrategia configurable.
- **Adaptador aislado para SIAT:**
  - Definir desde la arquitectura una interfaz/capa de facturación desacoplada (`BillingProvider` / `SiatAdapter`) que hoy use una implementación `InternalReceiptProvider` y a futuro permita enchufar la emisión SIAT (gestión de CUF, CUFD, catálogos SIN, eventos significativos y contingencia offline) sin alterar el flujo rápido del POS.

### 3. Reglas Específicas de Inventario y Kardex para Ferretería en Bolivia
- **Unidades de medida y fraccionamiento:** Implementar unidad base de inventario por producto y factores de conversión explícitos (ej. compra por caja, rollo, bolsa o quintal; venta por unidad, metro, kilo o fracción), guardando el factor exacto aplicado en cada movimiento.
- **Kardex auditable e inmutable:** Todo movimiento (compra, venta POS, devolución, anulación, merma, rotura o ajuste) debe generar un registro inmutable en el kardex con usuario, fecha/hora, tipo de movimiento, documento de respaldo y motivo obligatorio (clave para sustentar bajas y mermas ante futuras fiscalizaciones de IUE). Prohibir la edición directa del stock o del costo unitario fuera de movimientos formales.
- **Módulo de Control Interno + Simulador Tributario:** Incluir en los reportes dos vistas: (a) **Utilidad Real Operativa** (ventas reales vs. costo promedio vendido) y (b) **Simulador de Impacto Tributario** (proyección de márgenes aplicando IVA e IT), para ayudar al dueño a fijar precios competitivos antes de formalizar su facturación.

### Formato de salida esperado:
1. **Resumen de cambios arquitectónicos y tributarios** incorporados al plan.
2. **Plan de implementación actualizado** (manteniendo mi estructura de fases/tareas, pero actualizando modelos de datos, reglas de negocio, endpoints/servicios y entregables).
3. **Checklist de validación técnica** para asegurar que el MVP no bloquee la futura activación de impuestos y SIAT.

Aquí está mi plan de implementación actual:
[PEGA AQUÍ TU PLAN DE IMPLEMENTACIÓN]