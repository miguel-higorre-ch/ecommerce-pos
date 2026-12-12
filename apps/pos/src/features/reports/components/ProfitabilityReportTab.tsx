import { useEffect, useMemo, useState, type MutableRefObject } from 'react'
import { formatCurrency, formatQuantity } from '@storeops/shared'
import alertIcon from '@/assets/icons/alert.svg'
import chartIcon from '@/assets/icons/chart.svg'
import coinIcon from '@/assets/icons/coin.svg'
import kpiBoxIcon from '@/assets/icons/kpi-box.svg'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { KpiCard } from '@/components/ui/kpi-card'
import { TableSkeleton } from '@/components/ui/skeleton'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useProfitabilityReport, useReportProductMeta } from '../queries'
import type { CsvExportPayload } from '../types'
import { summarizeProfitability } from '../utils'
import { ReportBarChart } from './ReportBarChart'
import { FilterBar, SearchInput, FilterSelect, CheckboxFilter } from '@/components/ui/filter-bar'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { EmptyState } from '@/components/ui/empty-state'

interface ProfitabilityReportTabProps {
  from: string
  to: string
  fromIso: string
  toIso: string
  currency: string
  exporterRef: MutableRefObject<(() => CsvExportPayload | null) | null>
}

export function ProfitabilityReportTab({
  from,
  to,
  fromIso,
  toIso,
  currency,
  exporterRef,
}: ProfitabilityReportTabProps) {
  const itemsQuery = useProfitabilityReport(fromIso, toIso, true)
  const metaQuery = useReportProductMeta(true)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [lowMarginOnly, setLowMarginOnly] = useState(false)

  const summary = useMemo(
    () =>
      summarizeProfitability(
        itemsQuery.data ?? [],
        metaQuery.data?.byId ?? new Map(),
      ),
    [itemsQuery.data, metaQuery.data],
  )

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return summary.products.filter((row) => {
      if (categoryFilter !== 'ALL' && row.categoryName !== categoryFilter) return false
      if (lowMarginOnly && !row.isLowMargin) return false
      if (q && ![row.sku, row.name, row.categoryName].some((v) => v.toLowerCase().includes(q))) {
        return false
      }
      return true
    })
  }, [summary.products, categoryFilter, lowMarginOnly, search])

  useEffect(() => {
    exporterRef.current = () => ({
      filename: `utilidad-real-operativa-${from}_${to}`,
      headers: [
        'SKU',
        'Producto',
        'Categoría',
        'Cantidad Vendida',
        'Venta Neta',
        'Costo Promedio Snapshot',
        'Costo Total CPP',
        'Utilidad Real Operativa',
        'Margen %',
      ],
      rows: filteredProducts.map((row) => [
        row.sku,
        row.name,
        row.categoryName,
        row.quantitySold,
        row.netRevenue.toFixed(2),
        row.averageCostSnapshot.toFixed(4),
        row.totalCost.toFixed(2),
        row.grossProfit.toFixed(2),
        `${row.marginPct.toFixed(2)}%`,
      ]),
    })
    return () => {
      exporterRef.current = null
    }
  }, [exporterRef, filteredProducts, from, to])

  if (itemsQuery.isLoading || metaQuery.isLoading) {
    return <TableSkeleton headerLabel="UTILIDAD REAL OPERATIVA" rows={6} />
  }

  if (itemsQuery.error || metaQuery.error) {
    return (
      <Card className="p-4">
        <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
      </Card>
    )
  }

  const topProfitChart = filteredProducts.slice(0, 6).map((row) => ({
    label: row.name,
    secondaryLabel: `${row.marginPct.toFixed(1)}%`,
    value: row.grossProfit,
    tone: row.grossProfit < 0 ? ('danger' as const) : ('success' as const),
  }))

  const topRevenueChart = [...filteredProducts]
    .sort((a, b) => b.netRevenue - a.netRevenue)
    .slice(0, 6)
    .map((row) => ({
      label: row.name,
      secondaryLabel: `${formatQuantity(row.quantitySold)} u`,
      value: row.netRevenue,
      tone: 'brand' as const,
    }))

  // Column definitions for TableWrapper
  const columns = useMemo(
    () => [
      createColumn('name', 'SKU / Producto', { className: 'font-semibold text-ink', width: 'w-[220px]' }),
      createColumn('categoryName', 'Categoría', { className: 'text-ink-secondary', width: 'w-[160px]' }),
      createColumn('quantitySold', 'Cant. vendida', { className: 'font-numeric', align: 'right', width: 'w-[120px]' }),
      createColumn('netRevenue', 'Venta neta', { className: 'font-numeric font-medium', align: 'right', width: 'w-[130px]' }),
      createColumn('averageCostSnapshot', 'Costo prom. (CPP)', { className: 'font-numeric', align: 'right', width: 'w-[130px]' }),
      createColumn('totalCost', 'Costo vendido', { className: 'font-numeric', align: 'right', width: 'w-[130px]' }),
      createColumn('grossProfit', 'Utilidad real', { className: 'font-numeric font-semibold', align: 'right', width: 'w-[130px]' }),
      createColumn('marginPct', 'Margen', { align: 'right', width: 'w-[100px]' }),
    ],
    [t],
  )

  const categoryOptions = useMemo(
    () => [
      { value: 'ALL', label: 'Todas las categorías' },
      ...(metaQuery.data?.categories ?? []).map((cat) => ({ value: cat.name, label: cat.name })),
    ],
    [metaQuery.data],
  )

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={t('reports.profit.kpiRevenue')}
          value={formatCurrency(summary.netRevenue, currency)}
          caption={`Bruto: ${formatCurrency(summary.grossRevenue, currency)} · Desc: ${formatCurrency(summary.totalDiscount, currency)}`}
          iconSrc={coinIcon}
        />
        <KpiCard
          label={t('reports.profit.kpiCost')}
          value={formatCurrency(summary.totalCost, currency)}
          caption="Calculado con cost_snapshot (CPP)"
          iconSrc={kpiBoxIcon}
        />
        <KpiCard
          label={t('reports.profit.kpiProfit')}
          value={formatCurrency(summary.operatingProfit, currency)}
          caption={`Margen operativo: ${summary.marginPct.toFixed(2)}%`}
          iconSrc={chartIcon}
          tone={summary.operatingProfit < 0 ? 'alert' : 'default'}
        />
        <KpiCard
          label={t('reports.profit.kpiLowMargin')}
          value={summary.lowMarginProductsCount}
          caption="Productos con margen < 10%"
          iconSrc={alertIcon}
          tone={summary.lowMarginProductsCount > 0 ? 'alert' : 'default'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportBarChart
          title={t('reports.profit.topProfitTitle')}
          subtitle="Productos con mayor contribución a la utilidad real"
          items={topProfitChart}
          currency={currency}
          emptyText={t('reports.profit.empty')}
        />
        <ReportBarChart
          title={t('reports.profit.topRevenueTitle')}
          subtitle="Ingresos netos por producto en el período"
          items={topRevenueChart}
          currency={currency}
          emptyText={t('reports.profit.empty')}
        />
      </div>

      <Card className="overflow-hidden">
        <FilterBar className="border-t-0 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              placeholder="Buscar SKU o producto"
              value={search}
              onChange={setSearch}
              className="flex-1 min-w-[200px]"
            />
            <FilterSelect
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={categoryOptions}
              className="w-[170px]"
            />
            <CheckboxFilter
              label="Margen < 10%"
              checked={lowMarginOnly}
              onChange={setLowMarginOnly}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-ink-tertiary">{t('reports.profit.tableTitle')}</span>
            <Badge variant="neutral">{filteredProducts.length} productos</Badge>
          </div>
        </FilterBar>

        {itemsQuery.isLoading || metaQuery.isLoading ? (
          <TableSkeleton headerLabel="UTILIDAD REAL OPERATIVA" rows={6} className="rounded-none border-0" />
        ) : itemsQuery.error || metaQuery.error ? (
          <p className="p-4 text-[13px] text-danger-text">{t('catalog.error.load')}</p>
        ) : (
          <TableWrapper
            columns={columns}
            isLoading={false}
            error={itemsQuery.error || metaQuery.error}
            emptyMessage={t('reports.profit.empty')}
            showRowCount
            rowCount={filteredProducts.length}
          >
            <tbody className="divide-y divide-line">
              {filteredProducts.map((row) => (
                <tr
                  key={row.productId}
                  className={cn(
                    'transition-colors hover:bg-surface-hover',
                    row.isLowMargin && 'bg-surface-alert-row',
                  )}
                >
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-ink">{row.name}</p>
                    <p className="font-numeric text-[11px] text-ink-secondary">{row.sku}</p>
                  </td>
                  <td className="px-3 py-2.5 text-ink-secondary">{row.categoryName}</td>
                  <td className="font-numeric px-3 py-2.5 text-right text-ink">
                    {formatQuantity(row.quantitySold)}
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right font-medium text-ink">
                    {formatCurrency(row.netRevenue, currency)}
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                    {formatCurrency(row.averageCostSnapshot, currency)}
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                    {formatCurrency(row.totalCost, currency)}
                  </td>
                  <td
                    className={cn(
                      'font-numeric px-3 py-2.5 text-right font-semibold',
                      row.grossProfit < 0 ? 'text-danger-text' : 'text-success-text',
                    )}
                  >
                    {formatCurrency(row.grossProfit, currency)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Badge
                      variant={
                        row.grossProfit < 0
                          ? 'danger'
                          : row.isLowMargin
                            ? 'accent'
                            : 'success'
                      }
                    >
                      <span className="font-numeric">{row.marginPct.toFixed(1)}%</span>
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        )}

        {/* Empty state */}
        {!itemsQuery.isLoading && !metaQuery.error && !itemsQuery.error && (!itemsQuery.data || filteredProducts.length === 0) && (
          <EmptyState message={t('reports.profit.empty')} size="sm" />
        )}
      </Card>
    </div>
  )
}
