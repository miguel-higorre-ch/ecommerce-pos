import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  DEFAULT_CURRENCY,
  ROLE_LABELS,
  can,
  formatCurrency,
  formatQuantity,
} from '@storeops/shared'
import alertIcon from '@/assets/icons/alert.svg'
import cartIcon from '@/assets/icons/cart.svg'
import cashIcon from '@/assets/icons/cash.svg'
import clockIcon from '@/assets/icons/clock.svg'
import coinIcon from '@/assets/icons/coin.svg'
import kpiBoxIcon from '@/assets/icons/kpi-box.svg'
import receiptCardIcon from '@/assets/icons/receipt-card.svg'
import truckIcon from '@/assets/icons/truck.svg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { KpiCard } from '@/components/ui/kpi-card'
import { PageHeader } from '@/components/ui/page-header'
import { TableSkeleton } from '@/components/ui/skeleton'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { useAuth } from '@/features/auth/AuthProvider'
import { useDashboardOpenCash, useDashboardPendingPurchases } from '@/features/dashboard/queries'
import {
  summarizeDashboardCash,
  summarizeDashboardInventory,
  summarizeTopProducts,
} from '@/features/dashboard/utils'
import { PURCHASE_STATUS_BADGE, PURCHASE_STATUS_LABEL } from '@/features/purchasing/labels'
import { ReportBarChart } from '@/features/reports/components/ReportBarChart'
import {
  useInventoryReportBalances,
  useProfitabilityReport,
  useReportProductMeta,
  useSalesReport,
  useStoreSettings,
} from '@/features/reports/queries'
import {
  DEFAULT_STORE_TIMEZONE,
  dateRangeToUtcBounds,
  getDateRangeForPreset,
  summarizeSalesReport,
} from '@/features/reports/utils'
import { PAYMENT_LABEL, SALE_STATUS_LABEL } from '@/features/sales/labels'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'

type DashboardRangePreset = 'today' | '7d' | 'month'

const PRESET_OPTIONS: Array<{ id: DashboardRangePreset; label: string }> = [
  { id: 'today', label: 'Hoy' },
  { id: '7d', label: '7 días' },
  { id: 'month', label: 'Este mes' },
]

export function DashboardPage() {
  const { profile, role } = useAuth()
  const [preset, setPreset] = useState<DashboardRangePreset>('today')

  const settingsQuery = useStoreSettings()
  const timeZone = settingsQuery.data?.timezone ?? DEFAULT_STORE_TIMEZONE
  const currency = settingsQuery.data?.currency ?? DEFAULT_CURRENCY
  const billingMode = settingsQuery.data?.billing_mode ?? 'INTERNAL_ONLY'

  const canViewSales = can(role, 'dashboard.sales')
  const canViewInventory = can(role, 'dashboard.inventory')
  const canUsePos = can(role, 'pos.use')
  const canOpenCash = can(role, 'cash.openClose')
  const canReviewCash = can(role, 'cash.review')
  const canViewAllSales = can(role, 'sales.view')
  const canViewCosts = can(role, 'finance.costMargin')
  const canViewPurchases = can(role, 'purchases.view')
  const canReceivePurchases = can(role, 'purchases.receive')
  const canViewReports =
    can(role, 'reports.sales') ||
    can(role, 'reports.inventory') ||
    can(role, 'reports.purchases') ||
    can(role, 'reports.cash')

  const dateRange = useMemo(() => getDateRangeForPreset(preset, timeZone), [preset, timeZone])
  const { fromIso, toIso } = useMemo(
    () => dateRangeToUtcBounds(dateRange.from, dateRange.to, timeZone),
    [dateRange.from, dateRange.to, timeZone],
  )

  const salesQuery = useSalesReport(fromIso, toIso, canViewSales)
  const saleItemsQuery = useProfitabilityReport(fromIso, toIso, canViewSales)
  const openCashQuery = useDashboardOpenCash(canViewSales && canOpenCash)
  const productMetaQuery = useReportProductMeta(canViewInventory)
  const balancesQuery = useInventoryReportBalances(canViewCosts, canViewInventory)
  const pendingPurchasesQuery = useDashboardPendingPurchases(canViewInventory && canViewPurchases)

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat('es-BO', {
        timeZone,
        dateStyle: 'short',
        timeStyle: 'short',
      }),
    [timeZone],
  )

  const salesSummary = useMemo(
    () => summarizeSalesReport(salesQuery.data ?? [], timeZone),
    [salesQuery.data, timeZone],
  )

  const topProducts = useMemo(
    () => summarizeTopProducts(saleItemsQuery.data ?? [], 6),
    [saleItemsQuery.data],
  )

  const cashSummary = useMemo(
    () =>
      summarizeDashboardCash(
        openCashQuery.data?.sessions ?? [],
        openCashQuery.data?.movements ?? [],
      ),
    [openCashQuery.data],
  )

  const inventorySummary = useMemo(
    () =>
      summarizeDashboardInventory(
        productMetaQuery.data?.products ?? [],
        balancesQuery.data ?? new Map(),
        8,
      ),
    [productMetaQuery.data, balancesQuery.data],
  )

  const recentSales = useMemo(() => (salesQuery.data ?? []).slice(0, 6), [salesQuery.data])
  const pendingOrders = pendingPurchasesQuery.data ?? []

  const dailyChartItems = useMemo(
    () =>
      salesSummary.dailySeries.slice(-10).map((day) => ({
        label: day.label,
        secondaryLabel: `${day.count} venta${day.count === 1 ? '' : 's'}`,
        value: day.total,
        tone: 'success' as const,
      })),
    [salesSummary.dailySeries],
  )

  const paymentChartItems = useMemo(
    () =>
      (['CASH', 'QR', 'CARD', 'TRANSFER'] as const).map((method) => ({
        label: t(PAYMENT_LABEL[method]),
        value: salesSummary.byPaymentMethod[method],
        tone: method === 'CASH' ? ('brand' as const) : ('ink' as const),
      })),
    [salesSummary.byPaymentMethod, t],
  )

  // Table columns
  const recentSalesColumns = useMemo(
    () => [
      createColumn('receipt', t('sales.receipt'), {
        className: 'font-code font-medium',
        width: 'w-[140px]',
      }),
      createColumn('date', t('sales.date'), { width: 'w-[160px]' }),
      createColumn('paymentMethod', t('pos.payment.method'), { width: 'w-[160px]' }),
      createColumn('status', t('sales.status'), { width: 'w-[100px]' }),
      createColumn('total', t('pos.total'), {
        className: 'font-numeric font-medium',
        align: 'right',
        width: 'w-[120px]',
      }),
    ],
    [t],
  )

  const lowStockColumns = useMemo(
    () => [
      createColumn('product', t('dashboard.product'), { width: 'w-[280px]' }),
      createColumn('balance', t('inventory.balance'), {
        className: 'font-numeric font-medium',
        align: 'right',
        width: 'w-[140px]',
      }),
      createColumn('minimum', t('inventory.minimum'), {
        className: 'font-numeric',
        align: 'right',
        width: 'w-[120px]',
      }),
      createColumn('status', t('inventory.status'), { width: 'w-[100px]' }),
      createColumn('replenishment', t('dashboard.replenishment'), {
        className: 'font-numeric',
        align: 'right',
        width: 'w-[130px]',
      }),
      createColumn('actions', '', { align: 'right', width: 'w-[90px]' }),
    ],
    [t],
  )

  const pendingPurchasesColumns = useMemo(
    () => [
      createColumn('orderNumber', t('purchases.orderNumber'), {
        className: 'font-numeric font-medium',
        width: 'w-[140px]',
      }),
      createColumn('supplier', t('purchases.supplier'), { width: 'w-[200px]' }),
      createColumn('date', t('purchases.date'), { width: 'w-[120px]' }),
      createColumn('status', t('purchases.status'), { width: 'w-[120px]' }),
      ...(canViewCosts
        ? [
            createColumn('total', t('purchases.total'), {
              className: 'font-numeric',
              align: 'right',
              width: 'w-[120px]',
            }),
          ]
        : []),
      createColumn('actions', '', { align: 'right', width: 'w-[100px]' }),
    ],
    [t, canViewCosts],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('dashboard.eyebrow')}
        title={t('dashboard.title')}
        subtitle={`${t('dashboard.welcome')}${profile?.full_name ? `, ${profile.full_name}` : ''}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {role ? <Badge variant="accent">{ROLE_LABELS[role]}</Badge> : null}
            <Badge variant="neutral" className="gap-1.5">
              <img alt="" className="size-3.5" src={clockIcon} />
              <span>{timeZone}</span>
            </Badge>
            <Badge variant={billingMode === 'SIAT' ? 'accent' : 'neutral'}>
              {billingMode === 'SIAT' ? 'Modo SIAT' : 'Solo notas internas'}
            </Badge>
            {canUsePos ? (
              <Link to="/pos">
                <Button size="sm">
                  <img alt="" className="size-4" src={cartIcon} />
                  {t('nav.pos')}
                </Button>
              </Link>
            ) : null}
            {canViewReports ? (
              <Link to="/reports">
                <Button size="sm" variant="outline">
                  {t('nav.reports')}
                </Button>
              </Link>
            ) : null}
          </div>
        }
      />

      {canViewSales ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-ink">
                {canViewAllSales ? t('dashboard.salesTitle') : t('dashboard.ownSalesTitle')}
              </h2>
              <p className="text-[11px] font-medium text-ink-secondary">
                {dateRange.from} → {dateRange.to}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {PRESET_OPTIONS.map((opt) => (
                <Button
                  key={opt.id}
                  size="sm"
                  variant={preset === opt.id ? 'default' : 'outline'}
                  onClick={() => setPreset(opt.id)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          {!canReviewCash && !openCashQuery.isLoading && cashSummary.openSessionsCount === 0 ? (
            <Card className="border-accent-border bg-surface-alert-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-[7px] bg-accent-tint">
                    <img alt="" className="size-4" src={cashIcon} />
                  </div>
                  <div>
                    <p className="text-[13px] font-bold text-ink">
                      {t('dashboard.noOpenCashTitle')}
                    </p>
                    <p className="text-[12px] text-ink-secondary">
                      {t('dashboard.noOpenCashBody')}
                    </p>
                  </div>
                </div>
                <Link to="/cash">
                  <Button size="sm">{t('cash.openSubmit')}</Button>
                </Link>
              </div>
            </Card>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label={canViewAllSales ? 'Ventas del período' : 'Tus ventas'}
              value={formatCurrency(salesSummary.totalSales, currency)}
              caption={`Descuentos: ${formatCurrency(salesSummary.totalDiscount, currency)}`}
              iconSrc={coinIcon}
            />
            <KpiCard
              label="Transacciones"
              value={salesSummary.completedCount}
              caption={
                salesSummary.voidedCount > 0
                  ? `${salesSummary.voidedCount} anulada(s)`
                  : 'Todas completadas'
              }
              iconSrc={receiptCardIcon}
            />
            <KpiCard
              label="Ticket promedio"
              value={formatCurrency(salesSummary.averageTicket, currency)}
              caption={`Efectivo neto: ${formatCurrency(salesSummary.byPaymentMethod.CASH, currency)}`}
              iconSrc={cartIcon}
            />
            <Link to="/cash" className="block">
              <KpiCard
                label={canReviewCash ? 'Cajas abiertas' : 'Tu sesión de caja'}
                value={
                  cashSummary.openSessionsCount > 0
                    ? formatCurrency(cashSummary.openEstimatedCash, currency)
                    : 'Sin caja abierta'
                }
                caption={
                  cashSummary.openSessionsCount > 0
                    ? `${cashSummary.openSessionsCount} sesión(es) activa(s) · Fondo ${formatCurrency(cashSummary.openFloatTotal, currency)}`
                    : 'Haz clic para abrir caja'
                }
                iconSrc={cashIcon}
                tone={cashSummary.openSessionsCount === 0 ? 'alert' : 'default'}
                className="h-full transition-colors hover:border-brand/50"
              />
            </Link>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {salesQuery.isLoading ? (
              <TableSkeleton headerLabel="TENDENCIA DE VENTAS" rows={5} />
            ) : (
              <ReportBarChart
                title={t('dashboard.salesTrend')}
                subtitle={t('dashboard.salesTrendSubtitle')}
                items={dailyChartItems}
                currency={currency}
                emptyText={t('dashboard.recentSalesEmpty')}
              />
            )}

            {saleItemsQuery.isLoading ? (
              <TableSkeleton headerLabel="PRODUCTOS MÁS VENDIDOS" rows={5} />
            ) : (
              <ReportBarChart
                title={t('dashboard.topProducts')}
                subtitle={t('dashboard.topProductsSubtitle')}
                items={topProducts.map((item) => ({
                  label: item.name,
                  secondaryLabel: `${formatQuantity(item.quantitySold)} u`,
                  value: item.revenue,
                  tone: 'brand' as const,
                }))}
                currency={currency}
                emptyText={t('dashboard.recentSalesEmpty')}
              />
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {salesQuery.isLoading ? (
              <TableSkeleton headerLabel="MÉTODOS DE PAGO" rows={4} />
            ) : (
              <ReportBarChart
                title={t('dashboard.paymentMethods')}
                subtitle={t('dashboard.paymentMethodsSubtitle')}
                items={paymentChartItems}
                currency={currency}
                emptyText={t('dashboard.recentSalesEmpty')}
              />
            )}

            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <div>
                  <h3 className="text-[15px] font-bold text-ink">{t('dashboard.recentSales')}</h3>
                  <p className="text-[12px] text-ink-secondary">
                    Últimos comprobantes emitidos en el período
                  </p>
                </div>
                {canViewAllSales ? (
                  <Link
                    className="text-[12px] font-semibold text-accent-text hover:underline"
                    to="/sales"
                  >
                    Ver historial
                  </Link>
                ) : null}
              </div>

              {salesQuery.isLoading ? (
                <TableSkeleton
                  headerLabel="VENTAS RECIENTES"
                  rows={4}
                  className="rounded-none border-0"
                />
              ) : salesQuery.error ? (
                <p className="p-4 text-[13px] text-danger-text">{t('catalog.error.load')}</p>
              ) : (
                <TableWrapper
                  columns={recentSalesColumns}
                  isLoading={false}
                  error={salesQuery.error}
                  emptyMessage={t('dashboard.recentSalesEmpty')}
                  showRowCount
                  rowCount={recentSales.length}
                >
                  <tbody className="divide-y divide-line">
                    {recentSales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-surface-hover">
                        <td className="font-code px-3 py-2.5 font-semibold text-ink">
                          <Link
                            className="text-accent-text hover:underline"
                            to={`/sales/${sale.id}`}
                          >
                            {sale.receipt_number}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 text-ink-secondary">
                          {dateFormatter.format(new Date(sale.created_at))}
                        </td>
                        <td className="px-3 py-2.5 text-ink-secondary">
                          {sale.payments.length > 0
                            ? sale.payments.map((p) => t(PAYMENT_LABEL[p.method])).join(', ')
                            : '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant={sale.status === 'COMPLETED' ? 'success' : 'danger'}>
                            {t(SALE_STATUS_LABEL[sale.status])}
                          </Badge>
                        </td>
                        <td className="font-numeric px-3 py-2.5 text-right font-semibold text-ink">
                          {formatCurrency(Number(sale.total), currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </TableWrapper>
              )}
            </Card>
          </div>
        </section>
      ) : null}

      {canViewInventory ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-bold text-ink">{t('dashboard.inventoryTitle')}</h2>
              <p className="text-[12px] text-ink-secondary">
                Existencias actuales, alertas de reposición y recepciones pendientes
              </p>
            </div>
            <Link
              className="text-[12px] font-semibold text-accent-text hover:underline"
              to="/inventory"
            >
              Ir a inventario
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <KpiCard
              label="Productos activos"
              value={inventorySummary.activeSkus}
              caption="Catálogo activo"
              iconSrc={kpiBoxIcon}
            />
            <KpiCard
              label="Existencias disponibles"
              value={formatQuantity(inventorySummary.totalUnits)}
              caption="Unidades físicas en stock"
              iconSrc={kpiBoxIcon}
            />
            {canViewCosts ? (
              <KpiCard
                label="Valorizado CPP"
                value={formatCurrency(inventorySummary.totalValue, currency)}
                caption="Costo promedio ponderado móvil"
                iconSrc={coinIcon}
              />
            ) : null}
            <KpiCard
              label="Productos bajo stock"
              value={inventorySummary.lowStockCount}
              caption={`${inventorySummary.outOfStockCount} sin existencias`}
              iconSrc={alertIcon}
              tone={inventorySummary.lowStockCount > 0 ? 'alert' : 'default'}
            />
            <KpiCard
              label="Sin existencias"
              value={inventorySummary.outOfStockCount}
              caption="Requieren reposición inmediata"
              iconSrc={alertIcon}
              tone={inventorySummary.outOfStockCount > 0 ? 'alert' : 'default'}
            />
            {canViewPurchases ? (
              <Link to="/purchases" className="block">
                <KpiCard
                  label="Órdenes por recibir"
                  value={pendingOrders.length}
                  caption="Enviadas o parciales"
                  iconSrc={truckIcon}
                  tone={pendingOrders.length > 0 ? 'alert' : 'default'}
                  className="h-full transition-colors hover:border-brand/50"
                />
              </Link>
            ) : null}
          </div>

          <div className={cn('grid gap-4', canViewPurchases && 'lg:grid-cols-2')}>
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-[15px] font-bold text-ink">{t('dashboard.lowStockTitle')}</h3>
                  {inventorySummary.lowStockCount > 0 ? (
                    <Badge variant="danger">{inventorySummary.lowStockCount}</Badge>
                  ) : null}
                </div>
                <Link
                  className="text-[12px] font-semibold text-accent-text hover:underline"
                  to="/inventory"
                >
                  Ver todo
                </Link>
              </div>

              {productMetaQuery.isLoading || balancesQuery.isLoading ? (
                <TableSkeleton
                  headerLabel="ALERTAS DE STOCK"
                  rows={4}
                  className="rounded-none border-0"
                />
              ) : (
                <TableWrapper
                  columns={lowStockColumns}
                  isLoading={false}
                  error={productMetaQuery.error ?? balancesQuery.error}
                  emptyMessage={t('dashboard.lowStockEmpty')}
                  showRowCount
                  rowCount={inventorySummary.alerts.length}
                >
                  <tbody className="divide-y divide-line">
                    {inventorySummary.alerts.map((item) => {
                      const suggestedReplenishment = Math.max(
                        item.minimumStock - item.quantityOnHand,
                        0,
                      )
                      return (
                        <tr
                          key={item.productId}
                          className="bg-surface-alert-row hover:bg-surface-hover"
                        >
                          <td className="px-3 py-2.5">
                            <Link
                              className="font-semibold text-ink hover:text-accent-text hover:underline"
                              to={`/inventory/${item.productId}`}
                            >
                              {item.name}
                            </Link>
                            <p className="text-[11px] text-ink-secondary">
                              <span className="font-code">{item.sku}</span> · {item.categoryName}
                            </p>
                          </td>
                          <td className="font-numeric px-3 py-2.5 text-right font-semibold text-ink">
                            {formatQuantity(item.quantityOnHand)} {item.unitAbbr}
                          </td>
                          <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                            {formatQuantity(item.minimumStock)} {item.unitAbbr}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant={item.stockStatus === 'OUT' ? 'danger' : 'warning'}>
                              {item.stockStatus === 'OUT'
                                ? t('pos.outOfStock')
                                : t('inventory.statusLow')}
                            </Badge>
                          </td>
                          <td className="font-numeric px-3 py-2.5 text-right font-semibold text-ink">
                            {formatQuantity(suggestedReplenishment)} {item.unitAbbr}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <Link
                              className="font-semibold text-accent-text hover:underline"
                              to={`/inventory/${item.productId}`}
                            >
                              {t('dashboard.view')}
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </TableWrapper>
              )}
            </Card>

            {canViewPurchases ? (
              <Card className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[15px] font-bold text-ink">
                      {t('dashboard.pendingPurchasesTitle')}
                    </h3>
                    <Badge variant="neutral">{pendingOrders.length}</Badge>
                  </div>
                  <Link
                    className="text-[12px] font-semibold text-accent-text hover:underline"
                    to="/purchases"
                  >
                    Ver compras
                  </Link>
                </div>

                {pendingPurchasesQuery.isLoading ? (
                  <TableSkeleton
                    headerLabel="ÓRDENES PENDIENTES"
                    rows={4}
                    className="rounded-none border-0"
                  />
                ) : (
                  <TableWrapper
                    columns={pendingPurchasesColumns}
                    isLoading={false}
                    error={pendingPurchasesQuery.error}
                    emptyMessage={t('dashboard.pendingPurchasesEmpty')}
                    showRowCount
                    rowCount={pendingOrders.length}
                  >
                    <tbody className="divide-y divide-line">
                      {pendingOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-surface-hover">
                          <td className="font-code px-3 py-2.5 font-semibold text-ink">
                            <Link
                              className="text-accent-text hover:underline"
                              to={`/purchases/${order.id}`}
                            >
                              {order.order_number}
                            </Link>
                          </td>
                          <td className="px-3 py-2.5 text-ink">{order.supplierName}</td>
                          <td className="px-3 py-2.5 text-ink-secondary">
                            {order.created_at?.substring(0, 10) || '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant={PURCHASE_STATUS_BADGE[order.status]}>
                              {t(PURCHASE_STATUS_LABEL[order.status])}
                            </Badge>
                          </td>
                          {canViewCosts ? (
                            <td className="font-numeric px-3 py-2.5 text-right font-semibold text-ink">
                              {formatCurrency(order.total, currency)}
                            </td>
                          ) : null}
                          <td className="px-3 py-2.5 text-right">
                            {canReceivePurchases ? (
                              <Link
                                className="font-semibold text-accent-text hover:underline"
                                to={`/purchases/${order.id}/receive`}
                              >
                                Recibir
                              </Link>
                            ) : (
                              <Link
                                className="font-medium text-ink-tertiary hover:underline"
                                to={`/purchases/${order.id}`}
                              >
                                {t('purchases.view')}
                              </Link>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </TableWrapper>
                )}
              </Card>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  )
}
