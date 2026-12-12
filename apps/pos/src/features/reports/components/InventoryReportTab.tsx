import { useEffect, useMemo, useState, type MutableRefObject } from 'react'
import { Link } from 'react-router-dom'
import { formatCurrency, formatQuantity } from '@storeops/shared'
import alertIcon from '@/assets/icons/alert.svg'
import coinIcon from '@/assets/icons/coin.svg'
import kpiBoxIcon from '@/assets/icons/kpi-box.svg'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { KpiCard } from '@/components/ui/kpi-card'
import { TableSkeleton } from '@/components/ui/skeleton'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useInventoryReportBalances, useReportProductMeta } from '../queries'
import type { CsvExportPayload } from '../types'
import { summarizeInventoryValuation } from '../utils'
import { ReportBarChart } from './ReportBarChart'
import { FilterBar, SearchInput, FilterSelect } from '@/components/ui/filter-bar'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { EmptyState } from '@/components/ui/empty-state'

interface InventoryReportTabProps {
  currency: string
  includeCosts: boolean
  valuationMethod: string
  exporterRef: MutableRefObject<(() => CsvExportPayload | null) | null>
}

type StockStatusFilter = 'ALL' | 'LOW' | 'OUT' | 'OK'

export function InventoryReportTab({
  currency,
  includeCosts,
  valuationMethod,
  exporterRef,
}: InventoryReportTabProps) {
  const metaQuery = useReportProductMeta(true)
  const balancesQuery = useInventoryReportBalances(includeCosts, true)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [stockFilter, setStockFilter] = useState<StockStatusFilter>('ALL')

  const summary = useMemo(
    () =>
      summarizeInventoryValuation(
        metaQuery.data?.products ?? [],
        balancesQuery.data ?? new Map(),
      ),
    [metaQuery.data, balancesQuery.data],
  )

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return summary.rows.filter((row) => {
      if (categoryFilter !== 'ALL' && row.categoryName !== categoryFilter) return false
      if (stockFilter === 'LOW' && row.stockStatus === 'OK') return false
      if (stockFilter === 'OUT' && row.stockStatus !== 'OUT') return false
      if (stockFilter === 'OK' && row.stockStatus !== 'OK') return false
      if (q && ![row.sku, row.name, row.categoryName].some((v) => v.toLowerCase().includes(q))) {
        return false
      }
      return true
    })
  }, [summary.rows, categoryFilter, stockFilter, search])

  useEffect(() => {
    exporterRef.current = () => ({
      filename: 'reporte-inventario-cpp',
      headers: includeCosts
        ? [
            'SKU',
            'Producto',
            'Categoría',
            'Unidad',
            'Existencia',
            'Stock Mínimo',
            'Estado',
            'Método Valuación',
            'Costo CPP',
            'Valor Inventario',
            'Precio Venta',
          ]
        : ['SKU', 'Producto', 'Categoría', 'Unidad', 'Existencia', 'Stock Mínimo', 'Estado'],
      rows: filteredRows.map((row) =>
        includeCosts
          ? [
              row.sku,
              row.name,
              row.categoryName,
              row.unitAbbr,
              row.quantityOnHand,
              row.minimumStock,
              row.stockStatus,
              valuationMethod,
              row.averageCost.toFixed(6),
              row.inventoryValue.toFixed(2),
              row.salePrice.toFixed(2),
            ]
          : [
              row.sku,
              row.name,
              row.categoryName,
              row.unitAbbr,
              row.quantityOnHand,
              row.minimumStock,
              row.stockStatus,
            ],
      ),
    })
    return () => {
      exporterRef.current = null
    }
  }, [exporterRef, filteredRows, includeCosts, valuationMethod])

  if (metaQuery.isLoading || balancesQuery.isLoading) {
    return <TableSkeleton headerLabel="VALUACIÓN DE INVENTARIO" rows={6} />
  }

  if (metaQuery.error || balancesQuery.error) {
    return (
      <Card className="p-4">
        <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
      </Card>
    )
  }

  const categoryChartItems = summary.categoryBreakdown.slice(0, 7).map((cat) => ({
    label: cat.label,
    secondaryLabel: `${cat.count} SKUs`,
    value: cat.value,
    tone: 'brand' as const,
  }))

  // Column definitions for TableWrapper - we need different columns based on includeCosts
  const columns = useMemo(() => {
    const baseColumns = [
      createColumn('name', 'SKU / Producto', { className: 'font-semibold text-ink', width: 'w-[220px]' }),
      createColumn('categoryName', 'Categoría', { className: 'text-ink-secondary', width: 'w-[160px]' }),
      createColumn('quantityOnHand', t('inventory.balance'), { className: 'font-numeric font-semibold', align: 'right', width: 'w-[130px]' }),
      createColumn('minimumStock', t('inventory.minimum'), { className: 'font-numeric', align: 'right', width: 'w-[130px]' }),
      createColumn('stockStatus', t('inventory.status'), { width: 'w-[120px]' }),
    ]

    if (includeCosts) {
      return [
        ...baseColumns,
        createColumn('averageCost', 'Costo CPP', { className: 'font-numeric', align: 'right', width: 'w-[120px]' }),
        createColumn('inventoryValue', 'Valorizado', { className: 'font-numeric font-semibold', align: 'right', width: 'w-[130px]' }),
        createColumn('salePrice', 'Precio venta', { className: 'font-numeric', align: 'right', width: 'w-[130px]' }),
        createColumn('potentialMarginPct', 'Margen est.', { className: 'font-numeric', align: 'right', width: 'w-[100px]' }),
      ]
    }

    return baseColumns
  }, [includeCosts, t])

  const categoryOptions = useMemo(
    () => [
      { value: 'ALL', label: 'Todas las categorías' },
      ...(metaQuery.data?.categories ?? []).map((cat) => ({ value: cat.name, label: cat.name })),
    ],
    [metaQuery.data],
  )

  const stockOptions = useMemo(
    () => [
      { value: 'ALL', label: 'Todo el stock' },
      { value: 'LOW', label: 'Bajo stock / Agotado' },
      { value: 'OUT', label: 'Sin stock' },
      { value: 'OK', label: 'Suficiente' },
    ],
    [],
  )

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Productos activos"
          value={summary.activeSkus}
          caption={`${formatQuantity(summary.totalUnits)} unidades totales`}
          iconSrc={kpiBoxIcon}
        />
        {includeCosts ? (
          <>
            <KpiCard
              label="Valorizado CPP Móvil"
              value={formatCurrency(summary.totalValue, currency)}
              caption={`Método bloqueado: ${valuationMethod}`}
              iconSrc={coinIcon}
            />
            <KpiCard
              label="Valor potencial de venta"
              value={formatCurrency(summary.totalRetailValue, currency)}
              caption="Existencias × precio de venta"
              iconSrc={coinIcon}
            />
          </>
        ) : (
          <KpiCard
            label="Método de valuación"
            value="CPP Móvil"
            caption="Montos financieros restringidos por rol"
            iconSrc={kpiBoxIcon}
          />
        )}
        <KpiCard
          label="Alertas de stock"
          value={summary.lowStockCount}
          caption={`${summary.outOfStockCount} sin existencias`}
          iconSrc={alertIcon}
          tone={summary.lowStockCount > 0 ? 'alert' : 'default'}
        />
      </div>

      {includeCosts ? (
        <ReportBarChart
          title="Valorización por categoría (CPP)"
          subtitle="Distribución del capital inmovilizado en inventario"
          items={categoryChartItems}
          currency={currency}
        />
      ) : null}

      <Card className="overflow-hidden">
        <FilterBar className="border-t-0 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              placeholder="Buscar SKU o producto"
              value={search}
              onChange={setSearch}
              className="flex-1 min-w-[190px]"
            />
            <FilterSelect
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={categoryOptions}
              className="w-[165px]"
            />
            <FilterSelect
              value={stockFilter}
              onChange={(value) => setStockFilter(value as StockStatusFilter)}
              options={stockOptions}
              className="w-[145px]"
            />
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="accent">Método: Costo Promedio Ponderado ({valuationMethod})</Badge>
            <Badge variant="neutral">{filteredRows.length} ítems</Badge>
          </div>
        </FilterBar>

        {metaQuery.isLoading || balancesQuery.isLoading ? (
          <TableSkeleton headerLabel="VALUACIÓN DE INVENTARIO" rows={6} className="rounded-none border-0" />
        ) : metaQuery.error || balancesQuery.error ? (
          <p className="p-4 text-[13px] text-danger-text">{t('catalog.error.load')}</p>
        ) : (
          <TableWrapper
            columns={columns}
            isLoading={false}
            error={metaQuery.error || balancesQuery.error}
            emptyMessage={t('inventory.empty')}
            showRowCount
            rowCount={filteredRows.length}
          >
            <tbody className="divide-y divide-line">
              {filteredRows.map((row) => (
                <tr
                  key={row.productId}
                  className={cn(
                    'transition-colors hover:bg-surface-hover',
                    row.stockStatus !== 'OK' && 'bg-surface-alert-row',
                  )}
                >
                  <td className="px-3 py-2.5">
                    <Link
                      className="font-semibold text-ink hover:text-accent-text hover:underline"
                      to={`/inventory/${row.productId}`}
                    >
                      {row.name}
                    </Link>
                    <p className="font-numeric text-[11px] text-ink-secondary">{row.sku}</p>
                  </td>
                  <td className="px-3 py-2.5 text-ink-secondary">{row.categoryName}</td>
                  <td className="font-numeric px-3 py-2.5 text-right font-semibold text-ink">
                    {formatQuantity(row.quantityOnHand)} {row.unitAbbr}
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                    {formatQuantity(row.minimumStock)} {row.unitAbbr}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge
                      variant={
                        row.stockStatus === 'OK'
                          ? 'success'
                          : row.stockStatus === 'LOW'
                            ? 'accent'
                            : 'danger'
                      }
                    >
                      {row.stockStatus === 'OK'
                        ? t('inventory.statusOk')
                        : row.stockStatus === 'LOW'
                          ? t('inventory.statusLow')
                          : t('pos.outOfStock')}
                    </Badge>
                  </td>
                  {includeCosts ? (
                    <>
                      <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                        {formatCurrency(row.averageCost, currency)}
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right font-semibold text-ink">
                        {formatCurrency(row.inventoryValue, currency)}
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                        {formatCurrency(row.salePrice, currency)}
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right text-ink">
                        {row.potentialMarginPct.toFixed(1)}%
                      </td>
                    </>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        )}

        {/* Empty state */}
        {!metaQuery.isLoading && !metaQuery.error && !balancesQuery.error && (!metaQuery.data || filteredRows.length === 0) && (
          <EmptyState message={t('inventory.empty')} size="sm" />
        )}
      </Card>
    </div>
  )
}
