# Changelog

Registro de cambios del rediseño UI de Ferro Norte (POS + storefront), por fases.
Referencia: `docs/design/e-commerce-web-ui-redisign.md`.

## Fase 0 – Design system compartido

### Nuevo paquete `@storeops/ui` (`packages/ui`)

- **Tokens** (`src/theme.css`): naranja de marca (`brand` para fondos con texto oscuro,
  `accent-text` con contraste AA para texto/enlaces), escala neutra 50–950, semánticos
  success/warning/danger/info, radios 8/12/16, sombras sm/md/lg, escala tipográfica
  Inter 12–36 px, espaciado base 4 px, foco visible y `prefers-reduced-motion`.
- **Componentes**: Button (6 variantes, loading, disabled, 44 px mínimo), Badge, Card,
  Input/Select/Textarea/Label + FormField (ARIA), Skeleton, EmptyState, Toast
  (`ToastProvider`/`useToast`), Modal y Drawer (focus trap, Escape, restaura foco),
  QuantityStepper, PriceTag, StockBadge, Pagination, Spinner e iconos.
- **Tests**: 37 pruebas de comportamiento y accesibilidad con Testing Library.

### Formateadores únicos (`packages/shared/src/format.ts`)

- `formatDate` (dd/MM/yyyy), `formatDateTime` (dd/MM/yyyy, 1:17 p. m.), `formatTime`,
  `formatDateLong` y `formatNumber`, todos en `es-BO` con `America/La_Paz`.
- `formatCurrency` existente se mantiene (`Bs 1.234,50`). 12 tests nuevos.

### Integración

- Storefront y POS importan el tema compartido y el alias `@storeops/ui`.
- Storefront carga Inter con `@fontsource/inter` (ya usado en POS).
- Ruta de desarrollo `/design-system` con la galería viva de tokens y componentes
  para revisión visual (no se incluye en producción).

### Notas y seguimiento

- No se rediseñan páginas en esta fase: el storefront y el POS conservan su UI actual.
- Las imágenes rotas de productos y los estilos azules del catálogo se atienden en Fase 1.
- Los formatos de fecha locales del POS se migran al formateador único en Fase 2.
- `max-w-page` no debe usarse: en Tailwind 4 `max-w-*` también lee la escala de
  spacing, por lo que se usa `max-w-7xl` para el ancho de página.
