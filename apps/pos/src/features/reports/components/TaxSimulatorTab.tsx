import { useEffect, useMemo, useState, type MutableRefObject } from 'react'
import { formatCurrency } from '@storeops/shared'
import alertIcon from '@/assets/icons/alert.svg'
import chartIcon from '@/assets/icons/chart.svg'
import coinIcon from '@/assets/icons/coin.svg'
import infoIcon from '@/assets/icons/info.svg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { KpiCard } from '@/components/ui/kpi-card'
import { Label } from '@/components/ui/label'
import { TableSkeleton } from '@/components/ui/skeleton'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import {
  useProfitabilityReport,
  usePurchasesReport,
  useReportProductMeta,
} from '../queries'
import type { CsvExportPayload } from '../types'
import {
  simulateTaxImpact,
  summarizeProfitability,
  summarizePurchasesReport,
} from '../utils'
import { ReportBarChart } from './ReportBarChart'
import { FilterBar } from '@/components/ui/filter-bar'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { EmptyState } from '@/components/ui/empty-state'

interface TaxSimulatorTabProps {
  from: string
  to: string
  fromIso: string
  toIso: string
  currency: string
  defaultIvaRate: number
  exporterRef: MutableRefObject<(() => CsvExportPayload | null) | null>
}

export function TaxSimulatorTab({
  from,
  to,
  fromIso,
  toIso,
  currency,
  defaultIvaRate,
  exporterRef,
}: TaxSimulatorTabProps) {
  const itemsQuery = useProfitabilityReport(fromIso, toIso, true)
  const metaQuery = useReportProductMeta(true)
  const purchasesQuery = usePurchasesReport(fromIso, toIso, true)

  const [ivaPct, setIvaPct] = useState(() => Math.round(defaultIvaRate * 1000) / 10)
  const [itPct, setItPct] = useState(3)
  const [creditPct, setCreditPct] = useState(60)
  const [priceAdjustmentPct, setPriceAdjustmentPct] = useState(0)

  const actualInvoiceRatio = useMemo(() => {
    if (!purchasesQuery.data) return null
    const pSummary = summarizePurchasesReport(
      purchasesQuery.data.orders,
      purchasesQuery.data.receipts,
    )
    if (pSummary.totalReceivedCost <= 0) return null
    return Math.round((pSummary.withInvoiceTotal / pSummary.totalReceivedCost) * 100)
  }, [purchasesQuery.data])

  const profitSummary = useMemo(
    () =>
      summarizeProfitability(
        itemsQuery.data ?? [],
        metaQuery.data?.byId ?? new Map(),
      ),
    [itemsQuery.data, metaQuery.data],
  )

  const simulation = useMemo(
    () =>
      simulateTaxImpact(profitSummary, {
        ivaRate: ivaPct / 100,
        itRate: itPct / 100,
        creditFiscalRatio: creditPct / 100,
        priceAdjustmentPct,
      }),
    [profitSummary, ivaPct, itPct, creditPct, priceAdjustmentPct],
  )

  useEffect(() => {
    exporterRef.current = () => ({
      filename: `simulador-tributario-${from}_${to}`,
      headers: [
        'SKU',
        'Producto',
        'Cant. Vendida',
        'Precio Actual',
        'Precio Simulado',
        'Costo CPP',
        'Margen Actual %',
        'Margen Proyectado SIAT %',
        'Impacto (pts)',
        'Precio Sugerido Mantener Margen',
      ],
      rows: simulation.products.map((row) => [
        row.sku,
        row.name,
        row.quantitySold,
        row.currentUnitPrice.toFixed(2),
        row.simulatedUnitPrice.toFixed(2),
        row.unitCost.toFixed(4),
        `${row.currentMarginPct.toFixed(2)}%`,
        `${row.projectedNetMarginPct.toFixed(2)}%`,
        row.marginDeltaPts.toFixed(2),
        row.recommendedPrice !== null ? row.recommendedPrice.toFixed(2) : 'N/A',
      ]),
    })
    return () => {
      exporterRef.current = null
    }
  }, [exporterRef, simulation.products, from, to])

  if (itemsQuery.isLoading || metaQuery.isLoading) {
    return <TableSkeleton headerLabel="SIMULADOR DE IMPACTO TRIBUTARIO" rows={6} />
  }

  if (itemsQuery.error || metaQuery.error) {
    return (
      <Card className="p-4">
        <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
      </Card>
    )
  }

  const comparisonChart = [
    {
      label: 'Utilidad actual (Nota interna)',
      value: simulation.currentProfit,
      secondaryLabel: `${simulation.currentMarginPct.toFixed(1)}%`,
      tone: 'ink' as const,
    },
    {
      label: 'Utilidad proyectada (SIAT)',
      value: simulation.projectedNetProfit,
      secondaryLabel: `${simulation.projectedNetMarginPct.toFixed(1)}%`,
      tone: simulation.projectedNetProfit >= 0 ? ('success' as const) : ('danger' as const),
    },
    {
      label: 'IVA neto a pagar',
      value: simulation.ivaNetoAPagar,
      secondaryLabel: `Débito ${formatCurrency(simulation.debitoFiscalIva, currency)} - Créd. ${formatCurrency(simulation.creditoFiscalIva, currency)}`,
      tone: 'brand' as const,
    },
    {
      label: `Impuesto a las Transacciones (${itPct}%)`,
      value: simulation.itAPagar,
      tone: 'brand' as const,
    },
  ]

  // Column definitions for TableWrapper
  const columns = useMemo(
    () => [
      createColumn('name', 'SKU / Producto', { className: 'font-semibold text-ink', width: 'w-[220px]' }),
      createColumn('currentUnitPrice', 'Precio actual', { className: 'font-numeric', align: 'right', width: 'w-[130px]' }),
      createColumn('simulatedUnitPrice', 'Precio simulado', { className: 'font-numeric font-medium', align: 'right', width: 'w-[130px]' }),
      createColumn('unitCost', 'Costo CPP', { className: 'font-numeric', align: 'right', width: 'w-[120px]' }),
      createColumn('currentMarginPct', 'Margen actual', { className: 'font-numeric', align: 'right', width: 'w-[120px]' }),
      createColumn('projectedNetMarginPct', 'Margen c/SIAT', { align: 'right', width: 'w-[130px]' }),
      createColumn('recommendedPrice', 'Precio sugerido', { className: 'font-numeric font-semibold', align: 'right', width: 'w-[140px]' }),
    ],
    [t],
  )

  return (
    <div className="space-y-4">
      <Card className="border-accent-border bg-surface-alert-card">
        <CardContent className="flex flex-wrap items-start justify-between gap-4 p-4">
          <div className="flex items-start gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-[7px] bg-accent-tint">
              <img alt="" className="size-4" src={infoIcon} />
            </div>
            <div className="space-y-1">
              <p className="text-[13px] font-bold text-ink">{t('reports.tax.bannerTitle')}</p>
              <p className="max-w-3xl text-[12px] text-ink-secondary">
                {t('reports.tax.bannerBody')}
              </p>
            </div>
          </div>
          {actualInvoiceRatio !== null ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCreditPct(actualInvoiceRatio)}
            >
              Usar % real de compras c/factura ({actualInvoiceRatio}%)
            </Button>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>{t('reports.tax.paramsTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="sim-iva">Alícuota IVA (%)</Label>
              <Input
                id="sim-iva"
                type="number"
                min={0}
                max={30}
                step={0.5}
                className="font-numeric"
                value={ivaPct}
                onChange={(e) => setIvaPct(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sim-it">Alícuota IT (%)</Label>
              <Input
                id="sim-it"
                type="number"
                min={0}
                max={15}
                step={0.5}
                className="font-numeric"
                value={itPct}
                onChange={(e) => setItPct(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sim-credit">Compras con factura (Crédito Fiscal %)</Label>
              <div className="flex items-center gap-2">
                <input
                  id="sim-credit"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  className="w-full accent-brand"
                  value={creditPct}
                  onChange={(e) => setCreditPct(Number(e.target.value))}
                />
                <span className="font-numeric w-12 text-right text-[12px] font-semibold text-ink">
                  {creditPct}%
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sim-price">Ajuste de precio simulado (%)</Label>
              <div className="flex items-center gap-2">
                <input
                  id="sim-price"
                  type="range"
                  min={-10}
                  max={30}
                  step={1}
                  className="w-full accent-brand"
                  value={priceAdjustmentPct}
                  onChange={(e) => setPriceAdjustmentPct(Number(e.target.value))}
                />
                <span className="font-numeric w-12 text-right text-[12px] font-semibold text-ink">
                  {priceAdjustmentPct > 0 ? `+${priceAdjustmentPct}%` : `${priceAdjustmentPct}%`}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Utilidad actual (sin factura)"
          value={formatCurrency(simulation.currentProfit, currency)}
          caption={`Margen operativo: ${simulation.currentMarginPct.toFixed(2)}%`}
          iconSrc={coinIcon}
        />
        <KpiCard
          label="Carga tributaria proyectada"
          value={formatCurrency(simulation.totalTaxes, currency)}
          caption={`IVA neto: ${formatCurrency(simulation.ivaNetoAPagar, currency)} · IT: ${formatCurrency(simulation.itAPagar, currency)}`}
          iconSrc={alertIcon}
          tone="alert"
        />
        <KpiCard
          label="Utilidad neta proyectada (SIAT)"
          value={formatCurrency(simulation.projectedNetProfit, currency)}
          caption={`Margen neto: ${simulation.projectedNetMarginPct.toFixed(2)}%`}
          iconSrc={chartIcon}
          tone={simulation.projectedNetProfit < 0 ? 'alert' : 'default'}
        />
        <KpiCard
          label="Impacto en margen"
          value={`${simulation.marginImpactPts >= 0 ? '+' : ''}${simulation.marginImpactPts.toFixed(2)} pts`}
          caption={`Venta proyectada: ${formatCurrency(simulation.simulatedRevenue, currency)}`}
          iconSrc={chartIcon}
          tone={simulation.marginImpactPts < -5 ? 'alert' : 'default'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportBarChart
          title="Comparativa de resultado y carga fiscal"
          subtitle="Simulación sobre las ventas del período seleccionado"
          items={comparisonChart}
          currency={currency}
          emptyText={t('reports.profit.empty')}
        />

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Desglose tributario proyectado (Régimen General)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="text-ink-secondary">Ventas proyectadas (con ajuste {priceAdjustmentPct}%)</span>
              <span className="font-numeric font-semibold text-ink">
                {formatCurrency(simulation.simulatedRevenue, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-secondary">Débito Fiscal IVA ({ivaPct}%)</span>
              <span className="font-numeric text-ink">
                {formatCurrency(simulation.debitoFiscalIva, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-secondary">
                (-) Crédito Fiscal IVA ({creditPct}% compras c/factura)
              </span>
              <span className="font-numeric text-success-text">
                -{formatCurrency(simulation.creditoFiscalIva, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-line pt-2">
              <span className="font-medium text-ink">(=) IVA neto a pagar</span>
              <span className="font-numeric font-semibold text-accent-text">
                {formatCurrency(simulation.ivaNetoAPagar, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-ink">(-) IT ({itPct}% ingresos brutos)</span>
              <span className="font-numeric font-semibold text-accent-text">
                {formatCurrency(simulation.itAPagar, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-secondary">(-) Costo de mercadería vendida (CPP)</span>
              <span className="font-numeric text-ink">
                {formatCurrency(simulation.totalCost, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-[7px] bg-surface-subtle px-3 py-2">
              <span className="font-bold text-ink">(=) Utilidad neta proyectada</span>
              <span
                className={cn(
                  'font-numeric text-[15px] font-bold',
                  simulation.projectedNetProfit < 0 ? 'text-danger-text' : 'text-success-text',
                )}
              >
                {formatCurrency(simulation.projectedNetProfit, currency)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <FilterBar className="border-t-0 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-ink">
                Proyección de precios y márgenes por producto
              </h2>
              <p className="text-[12px] text-ink-secondary">
                El precio sugerido conserva tu margen operativo actual al activar facturación SIAT.
              </p>
            </div>
            <Badge variant="neutral">{simulation.products.length} productos</Badge>
          </div>
        </FilterBar>

        {itemsQuery.isLoading || metaQuery.isLoading ? (
          <TableSkeleton headerLabel="SIMULADOR DE IMPACTO TRIBUTARIO" rows={6} className="rounded-none border-0" />
        ) : itemsQuery.error || metaQuery.error ? (
          <p className="p-4 text-[13px] text-danger-text">{t('catalog.error.load')}</p>
        ) : (
          <TableWrapper
            columns={columns}
            isLoading={false}
            error={itemsQuery.error || metaQuery.error}
            emptyMessage={t('reports.profit.empty')}
            showRowCount
            rowCount={simulation.products.length}
          >
            <tbody className="divide-y divide-line">
              {simulation.products.map((row) => (
                <tr
                  key={row.productId}
                  className={cn(
                    'transition-colors hover:bg-surface-hover',
                    row.projectedNetMarginPct < 5 && 'bg-surface-alert-row',
                  )}
                >
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-ink">{row.name}</p>
                    <p className="font-numeric text-[11px] text-ink-secondary">{row.sku}</p>
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right text-ink">
                    {formatCurrency(row.currentUnitPrice, currency)}
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right font-medium text-ink">
                    {formatCurrency(row.simulatedUnitPrice, currency)}
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                    {formatCurrency(row.unitCost, currency)}
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right text-ink">
                    {row.currentMarginPct.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Badge
                      variant={
                        row.projectedNetMarginPct < 0
                          ? 'danger'
                          : row.projectedNetMarginPct < 10
                            ? 'accent'
                            : 'success'
                      }
                    >
                      <span className="font-numeric">
                        {row.projectedNetMarginPct.toFixed(1)}% ({row.marginDeltaPts.toFixed(1)})
                      </span>
                    </Badge>
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right font-semibold text-accent-text">
                    {row.recommendedPrice !== null
                      ? formatCurrency(row.recommendedPrice, currency)
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        )}

        {/* Empty state */}
        {!itemsQuery.isLoading && !metaQuery.error && !itemsQuery.error && (!itemsQuery.data || simulation.products.length === 0) && (
          <EmptyState message={t('reports.profit.empty')} size="sm" />
        )}
      </Card>
    </div>
  )
}