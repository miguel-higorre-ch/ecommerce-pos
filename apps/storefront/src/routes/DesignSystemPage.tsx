import { useState, type ReactNode } from 'react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Drawer,
  EmptyState,
  FormField,
  Input,
  Modal,
  Pagination,
  PriceTag,
  QuantityStepper,
  Select,
  Skeleton,
  SkeletonText,
  StockBadge,
  Textarea,
  ToastProvider,
  cn,
  useToast,
} from '@storeops/ui'
import { formatCurrency, formatDate, formatDateTime } from '@storeops/shared'

const brandColors = [
  { name: 'brand', hex: '#ff6720', use: 'Acción primaria' },
  { name: 'brand-hover', hex: '#e8570f', use: 'Hover primario' },
  { name: 'accent-text', hex: '#a33a0a', use: 'Texto y enlaces AA' },
  { name: 'accent-tint', hex: '#fff0e8', use: 'Fondo de acento' },
  { name: 'success-text', hex: '#176549', use: 'Éxito' },
  { name: 'success-bg', hex: '#e9f6ef', use: 'Fondo éxito' },
  { name: 'warning-text', hex: '#8a4300', use: 'Advertencia' },
  { name: 'warning-bg', hex: '#fff4e5', use: 'Fondo advertencia' },
  { name: 'danger-text', hex: '#9f332d', use: 'Peligro' },
  { name: 'danger-bg', hex: '#fcebe8', use: 'Fondo peligro' },
  { name: 'info-text', hex: '#175cd3', use: 'Información' },
  { name: 'info-bg', hex: '#eff8ff', use: 'Fondo información' },
]

const neutralColors = [
  { name: 'neutral-50', hex: '#f7f8f9' },
  { name: 'neutral-100', hex: '#f1f3f5' },
  { name: 'neutral-200', hex: '#e4e8eb' },
  { name: 'neutral-300', hex: '#d3d8dd' },
  { name: 'neutral-400', hex: '#b4bec5' },
  { name: 'neutral-500', hex: '#8f9aa3' },
  { name: 'neutral-600', hex: '#66737d' },
  { name: 'neutral-700', hex: '#4b5a64' },
  { name: 'neutral-800', hex: '#32363c' },
  { name: 'neutral-900', hex: '#181b20' },
  { name: 'neutral-950', hex: '#0f1115' },
]

const typeScale = [
  { label: '36 / 44 · 4xl', className: 'text-4xl font-bold', sample: 'Catálogo Ferro Norte' },
  {
    label: '30 / 38 · 3xl',
    className: 'text-3xl font-bold',
    sample: 'Herramientas y construcción',
  },
  { label: '24 / 32 · 2xl', className: 'text-2xl font-semibold', sample: 'Detalle del pedido' },
  { label: '20 / 28 · xl', className: 'text-xl font-semibold', sample: 'Martillo de carpintero' },
  { label: '18 / 26 · lg', className: 'text-lg font-semibold', sample: 'Resumen de compra' },
  { label: '16 / 24 · md', className: 'text-md font-semibold', sample: 'Disponible para retiro' },
  { label: '14 / 20 · base', className: 'text-base', sample: 'Precio por unidad, IVA incluido.' },
  { label: '13 / 18 · sm', className: 'text-sm', sample: 'Ayuda y textos secundarios.' },
  { label: '12 / 16 · xs', className: 'text-xs', sample: 'Etiquetas y metadatos.' },
]

const radii = [
  { label: 'sm · 8px', className: 'rounded-sm' },
  { label: 'md · 12px', className: 'rounded-md' },
  { label: 'lg · 16px', className: 'rounded-lg' },
]

function ColorCard({ name, hex, use }: { name: string; hex: string; use: string }) {
  return (
    <div className="overflow-hidden rounded-md border border-line bg-surface shadow-sm">
      <div className="h-16" style={{ backgroundColor: hex }} />
      <div className="space-y-0.5 p-2.5">
        <p className="text-xs font-semibold text-ink">{name}</p>
        <p className="font-code text-[11px] text-ink-secondary">{hex}</p>
        <p className="text-[11px] text-ink-secondary">{use}</p>
      </div>
    </div>
  )
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="space-y-4">
      <div>
        <h2 id={`${id}-title`} className="text-2xl font-semibold text-ink">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 max-w-3xl text-base text-ink-secondary">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  )
}

function ToastDemo() {
  const { toast } = useToast()

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        onClick={() =>
          toast({
            title: 'Producto agregado',
            description: 'Martillo de carpintero · 1 unidad',
            variant: 'success',
          })
        }
      >
        Toast éxito
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast({
            title: 'No se pudo crear el pedido',
            description: 'Revisa tu conexión e inténtalo de nuevo.',
            variant: 'error',
          })
        }
      >
        Toast error
      </Button>
      <Button
        variant="outline"
        onClick={() => toast({ title: 'Pedido actualizado', variant: 'info' })}
      >
        Toast info
      </Button>
    </div>
  )
}

export default function DesignSystemPage() {
  const [quantity, setQuantity] = useState(1)
  const [page, setPage] = useState(3)
  const [modalOpen, setModalOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [category, setCategory] = useState('herramientas')

  return (
    <ToastProvider>
      <div className="min-h-screen bg-canvas">
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-end sm:justify-between sm:px-6 lg:px-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.11em] text-accent-text">
                Fase 0 · Sistema de diseño
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Ferro Norte Design System
              </h1>
              <p className="mt-2 max-w-2xl text-md text-ink-secondary">
                Tokens y componentes compartidos por el POS y la tienda pública. Revisa colores,
                tipografía, estados y overlays antes de aplicar la Fase 1.
              </p>
            </div>
            <Badge variant="brand" className="w-fit">
              Listo para revisión
            </Badge>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-section px-4 py-section sm:px-6 lg:px-8">
          <Section
            id="color"
            title="Color y semántica"
            description="Naranja de marca para acciones primarias; accent-text para enlaces y texto naranja con contraste AA. La escala neutra cubre superficies, bordes y texto."
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {brandColors.map((color) => (
                <ColorCard key={color.name} {...color} />
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Escala neutra</CardTitle>
                  <CardDescription>De superficie a texto principal.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {neutralColors.map((color) => (
                    <div key={color.name} className="flex items-center gap-3">
                      <span
                        className="size-8 shrink-0 rounded-sm border border-line"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="w-24 font-code text-xs text-ink">{color.name}</span>
                      <span className="font-code text-xs text-ink-secondary">{color.hex}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="grid gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Radios</CardTitle>
                    <CardDescription>8 / 12 / 16 px.</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap items-end gap-4">
                    {radii.map((radius) => (
                      <div
                        key={radius.label}
                        className={cn(
                          'flex size-20 items-center justify-center border border-line bg-surface-subtle text-xs font-medium text-ink-secondary',
                          radius.className,
                        )}
                      >
                        {radius.label}
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Elevación</CardTitle>
                    <CardDescription>Sombras sm / md / lg.</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-4 bg-surface-subtle">
                    <div className="rounded-md bg-surface px-4 py-3 text-xs font-medium text-ink shadow-sm">
                      shadow-sm
                    </div>
                    <div className="rounded-md bg-surface px-4 py-3 text-xs font-medium text-ink shadow-md">
                      shadow-md
                    </div>
                    <div className="rounded-md bg-surface px-4 py-3 text-xs font-medium text-ink shadow-lg">
                      shadow-lg
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </Section>

          <Section
            id="tipografia"
            title="Tipografía y formato"
            description="Inter de 12 a 36 px. Montos y fechas salen de un único formateador compartido (es-BO, America/La_Paz)."
          >
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <Card>
                <CardHeader>
                  <CardTitle>Escala tipográfica</CardTitle>
                  <CardDescription>Tamaño / interlineado en píxeles.</CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-line">
                  {typeScale.map((item) => (
                    <div
                      key={item.label}
                      className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:gap-4"
                    >
                      <span className="w-32 shrink-0 font-code text-xs text-ink-secondary">
                        {item.label}
                      </span>
                      <span className={cn('min-w-0 text-ink', item.className)}>{item.sample}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Formatos compartidos</CardTitle>
                  <CardDescription>Un solo formateador para POS y tienda.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                      Moneda
                    </p>
                    <p className="font-numeric text-xl font-semibold text-ink">
                      {formatCurrency(1234.5)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                      Fecha
                    </p>
                    <p className="text-lg font-semibold text-ink">
                      {formatDate('2026-12-15T17:17:00.000Z')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                      Fecha y hora
                    </p>
                    <p className="text-md font-medium text-ink">
                      {formatDateTime('2026-12-15T17:17:00.000Z')}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </Section>

          <Section
            id="botones"
            title="Botones"
            description="Variantes semánticas, estados de carga y deshabilitado. Todos los tamaños conservan un objetivo táctil mínimo de 44 px."
          >
            <Card>
              <CardContent className="space-y-6">
                <div className="flex flex-wrap items-center gap-3">
                  <Button>Primario</Button>
                  <Button variant="secondary">Secundario</Button>
                  <Button variant="outline">Contorno</Button>
                  <Button variant="ghost">Fantasma</Button>
                  <Button variant="danger">Peligro</Button>
                  <Button variant="link">Enlace</Button>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="sm">Pequeño</Button>
                  <Button size="md">Mediano</Button>
                  <Button size="lg">Grande</Button>
                  <Button size="icon" aria-label="Agregar">
                    +
                  </Button>
                  <Button loading>Guardando</Button>
                  <Button disabled>Deshabilitado</Button>
                </div>
              </CardContent>
            </Card>
          </Section>

          <Section
            id="indicadores"
            title="Badges, stock y precio"
            description="Estados listos para catálogo, detalle de producto y pedidos."
          >
            <div className="grid gap-4 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>Badges</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Badge>Neutral</Badge>
                  <Badge variant="success">Éxito</Badge>
                  <Badge variant="warning">Advertencia</Badge>
                  <Badge variant="danger">Peligro</Badge>
                  <Badge variant="info">Información</Badge>
                  <Badge variant="brand">Marca</Badge>
                  <Badge variant="accent">Acento</Badge>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Stock</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <StockBadge quantity={12} showQuantity />
                  <StockBadge quantity={3} showQuantity />
                  <StockBadge quantity={0} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Precios</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <PriceTag size="sm" amount={45.5} unit="PZA" />
                  <PriceTag amount={1234.5} compareAt={1390} unit="m²" />
                  <PriceTag size="lg" amount={12990} />
                </CardContent>
              </Card>
            </div>
          </Section>

          <Section
            id="formularios"
            title="Formularios"
            description="Controles de 44 px, foco visible y mensajes de error asociados con ARIA."
          >
            <Card>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <FormField label="Nombre completo" hint="Como aparece en tu documento." required>
                  <Input placeholder="Ana Pérez" />
                </FormField>
                <FormField label="Correo electrónico" error="Ingresa un correo válido.">
                  <Input type="email" defaultValue="ana@" />
                </FormField>
                <FormField label="Categoría">
                  <Select value={category} onChange={(event) => setCategory(event.target.value)}>
                    <option value="herramientas">Herramientas</option>
                    <option value="construccion">Construcción</option>
                    <option value="pintura">Pintura</option>
                  </Select>
                </FormField>
                <FormField label="Nota para la entrega" hint="Opcional.">
                  <Textarea placeholder="Ej.: entregar después de las 16:00" />
                </FormField>
              </CardContent>
            </Card>
          </Section>

          <Section
            id="interaccion"
            title="Cantidad y paginación"
            description="Controles para carrito y catálogo."
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Cantidad</CardTitle>
                  <CardDescription>Stepper con límites y entrada manual.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-4">
                  <QuantityStepper value={quantity} onChange={setQuantity} min={1} max={10} />
                  <span className="text-sm text-ink-secondary">
                    Valor: <strong className="font-numeric text-ink">{quantity}</strong>
                  </span>
                  <QuantityStepper value={2} onChange={setQuantity} disabled label="unidades" />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Paginación</CardTitle>
                  <CardDescription>Página actual, elipsis y límites.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Pagination page={page} totalPages={12} onPageChange={setPage} />
                </CardContent>
              </Card>
            </div>
          </Section>

          <Section
            id="estados"
            title="Carga, vacío y notificaciones"
            description="Estados consistentes para todas las pantallas."
          >
            <div className="grid gap-4 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>Cargando</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4" aria-busy="true">
                  <Skeleton className="aspect-[4/3] w-full" />
                  <Skeleton className="h-4 w-2/3" />
                  <SkeletonText lines={2} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Vacío</CardTitle>
                </CardHeader>
                <CardContent>
                  <EmptyState
                    size="sm"
                    title="No hay productos"
                    description="Prueba con otros filtros o revisa el catálogo completo."
                    action={
                      <Button variant="outline" size="sm">
                        Limpiar filtros
                      </Button>
                    }
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Toasts</CardTitle>
                  <CardDescription>Notificaciones no bloqueantes.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ToastDemo />
                </CardContent>
              </Card>
            </div>
          </Section>

          <Section
            id="overlays"
            title="Modal y drawer"
            description="Cierran con Escape o clic en el fondo, atrapan el foco y lo restauran al cerrar."
          >
            <Card>
              <CardContent className="flex flex-wrap gap-3">
                <Button onClick={() => setModalOpen(true)}>Abrir modal</Button>
                <Button variant="outline" onClick={() => setDrawerOpen(true)}>
                  Abrir drawer
                </Button>
              </CardContent>
              <CardFooter className="text-sm text-ink-secondary">
                Prueba Tab, Shift+Tab y Escape.
              </CardFooter>
            </Card>
          </Section>
        </main>

        <footer className="border-t border-line bg-surface py-6">
          <div className="mx-auto max-w-7xl px-4 text-sm text-ink-secondary sm:px-6 lg:px-8">
            Fase 0 completada. La Fase 1 aplica este sistema al storefront (catálogo, producto,
            carrito y checkout); la Fase 2 al panel POS/admin.
          </div>
        </footer>

        <Modal
          open={modalOpen}
          onOpenChange={setModalOpen}
          title="Agregar al carrito"
          description="Confirma la cantidad antes de continuar."
          footer={
            <>
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={() => setModalOpen(false)}>Confirmar</Button>
            </>
          }
        >
          <div className="space-y-4">
            <p className="text-base text-ink-secondary">
              El modal usa portal, bloquea el scroll del fondo y devuelve el foco al botón que lo
              abrió.
            </p>
            <FormField label="Cantidad" hint="Máximo 10 unidades.">
              <Input defaultValue="1" inputMode="numeric" />
            </FormField>
          </div>
        </Modal>

        <Drawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          title="Filtros"
          description="Ejemplo de panel lateral."
          footer={<Button onClick={() => setDrawerOpen(false)}>Aplicar filtros</Button>}
        >
          <div className="space-y-4">
            <FormField label="Categoría">
              <Select defaultValue="herramientas">
                <option value="herramientas">Herramientas</option>
                <option value="construccion">Construcción</option>
                <option value="pintura">Pintura</option>
              </Select>
            </FormField>
            <FormField label="Orden">
              <Select defaultValue="relevancia">
                <option value="relevancia">Relevancia</option>
                <option value="precio-asc">Precio: menor a mayor</option>
                <option value="precio-desc">Precio: mayor a menor</option>
              </Select>
            </FormField>
          </div>
        </Drawer>
      </div>
    </ToastProvider>
  )
}
