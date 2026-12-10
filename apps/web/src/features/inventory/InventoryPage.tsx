import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { can, formatCurrency, formatQuantity } from '@storeops/shared'
import alertIcon from '@/assets/icons/alert.svg'
import coinIcon from '@/assets/icons/coin.svg'
import kpiBoxIcon from '@/assets/icons/kpi-box.svg'
import searchIcon from '@/assets/icons/search.svg'
import swapIcon from '@/assets/icons/swap.svg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { KpiCard } from '@/components/ui/kpi-card'
import { PageHeader } from '@/components/ui/page-header'
import { TableSkeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { useProducts, useReferenceData } from '@/features/catalog/queries'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useInventoryBalances } from './queries'
import { isLowStock } from './utils'

export function InventoryPage() {
  const { role } = useAuth()
  const products = useProducts()
  const reference = useReferenceData()
  const balances = useInventoryBalances()
  const [search, setSearch] = useState('')
  const [lowOnly, setLowOnly] = useState(false)

  const canAdjust = can(role, 'inventory.adjust')
  const canCount = can(role, 'inventory.count')

  const unitAbbreviations = useMemo(
    () => new Map((reference.data?.units ?? []).map((unit) => [unit.id, unit.abbreviation])),
    [reference.data],
  )
  const fractionalUnitIds = useMemo(
    () =>
      new Set(
        (reference.data?.units ?? [])
          .filter((unit) => unit.allows_fraction)
          .map((unit) => unit.id),
      ),
    [reference.data],
  )
  const brandNames = useMemo(
    () => new Map((reference.data?.brands ?? []).map((brand) => [brand.id, brand.name])),
    [reference.data],
  )
  const balanceByProduct = useMemo(
    () => new Map((balances.data ?? []).map((balance) => [balance.product_id, balance])),
    [balances.data],
  )

  const activeProducts = useMemo(
    () => (products.data ?? []).filter((product) => product.is_active),
    [products.data],
  )

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase()
    return activeProducts
      .map((product) => {
        const balance = balanceByProduct.get(product.id)
        const quantity = balance?.quantity_on_hand ?? 0
        const averageCost = balance?.average_cost ?? product.cost_price
        return {
          product,
          quantity,
          averageCost,
          low: isLowStock(quantity, product.minimum_stock),
        }
      })
      .filter((row) => {
        if (lowOnly && !row.low) return false
        if (!query) return true
        return [row.product.name, row.product.sku, row.product.barcode ?? ''].some((value) =>
          value.toLowerCase().includes(query),
        )
      })
      .sort((a, b) => a.product.name.localeCompare(b.product.name, 'es'))
  }, [activeProducts, balanceByProduct, search, lowOnly])

  const stats = useMemo(() => {
    let lowCount = 0
    let totalValue = 0
    let fractionalCount = 0

    for (const product of activeProducts) {
      const balance = balanceByProduct.get(product.id)
      const quantity = balance?.quantity_on_hand ?? 0
      const averageCost = balance?.average_cost ?? 0
      totalValue += quantity * averageCost
      if (isLowStock(quantity, product.minimum_stock)) lowCount += 1
      if (fractionalUnitIds.has(product.unit_id)) fractionalCount += 1
    }

    return {
      activeCount: activeProducts.length,
      categoryCount: (reference.data?.categories ?? []).length,
      totalValue,
      lowCount,
      fractionalCount,
    }
  }, [activeProducts, balanceByProduct, fractionalUnitIds, reference.data])

  const isLoading = products.isLoading || balances.isLoading
  const hasError = products.error ?? balances.error

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="ALMACÉN / EXISTENCIAS"
        title={t('inventory.title')}
        subtitle={t('inventory.subtitle')}
        actions={
          <>
            {stats.lowCount > 0 ? (
              <Badge variant="danger">
                {stats.lowCount} {t('inventory.lowAlerts')}
              </Badge>
            ) : null}
            {canCount ? (
              <Link to="/inventory/counts">
                <Button variant="outline">{t('inventory.counts.button')}</Button>
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Productos activos"
          value={stats.activeCount}
          caption={`En ${stats.categoryCount} categorías`}
          iconSrc={kpiBoxIcon}
        />
        <KpiCard
          label="Valor del inventario"
          value={formatCurrency(stats.totalValue)}
          caption="Valorizado al costo promedio"
          iconSrc={coinIcon}
        />
        <KpiCard
          label="Stock bajo"
          value={stats.lowCount}
          caption="Por debajo del stock mínimo"
          iconSrc={alertIcon}
          tone={stats.lowCount > 0 ? 'alert' : 'default'}
        />
        <KpiCard
          label="Venta fraccionada"
          value={stats.fractionalCount}
          caption="Unidades con fracción permitida"
          iconSrc={swapIcon}
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-3.5 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-bold text-ink">Existencias por producto</h2>
            <Badge variant="neutral">{rows.length} productos</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex items-center">
              <img
                alt=""
                className="pointer-events-none absolute left-2.5 size-[15px]"
                src={searchIcon}
              />
              <Input
                className="h-[34px] w-full rounded-[6px] bg-canvas pl-8 text-[12px] sm:w-[240px]"
                placeholder={t('inventory.search')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-ink-tertiary">
              <input
                type="checkbox"
                className="size-4 rounded border-line-control accent-brand"
                checked={lowOnly}
                onChange={(event) => setLowOnly(event.target.checked)}
              />
              {t('inventory.lowOnly')}
            </label>
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton headerLabel="PRODUCTO / SKU" rows={5} className="rounded-none border-0" />
        ) : hasError ? (
          <p className="p-4 text-[13px] text-danger-text">{t('catalog.error.load')}</p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-ink-secondary">{t('inventory.empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                <tr>
                  <th className="px-3.5 py-2.5">PRODUCTO / {t('catalog.table.sku')}</th>
                  <th className="px-3 py-2.5 text-right">{t('inventory.balance')}</th>
                  <th className="px-3 py-2.5 text-right">{t('inventory.minimum')}</th>
                  <th className="px-3 py-2.5 text-right">Costo prom.</th>
                  <th className="px-3 py-2.5 text-right">{t('catalog.table.salePrice')}</th>
                  <th className="px-3 py-2.5">{t('inventory.status')}</th>
                  <th className="px-3.5 py-2.5 text-right">{t('catalog.table.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(({ product, quantity, averageCost, low }) => {
                  const unitAbbr = unitAbbreviations.get(product.unit_id) ?? ''
                  const brandName = product.brand_id ? brandNames.get(product.brand_id) : undefined
                  return (
                    <tr
                      key={product.id}
                      className={cn(
                        'transition-colors',
                        low ? 'bg-surface-alert-row' : 'bg-surface hover:bg-canvas',
                      )}
                    >
                      <td className="px-3.5 py-2.5">
                        <Link
                          to={`/inventory/${product.id}`}
                          className="font-semibold text-ink hover:text-accent-text hover:underline"
                        >
                          {product.name}
                        </Link>
                        <p className="font-numeric text-[10px] text-ink-secondary">
                          {product.sku}
                          {brandName ? ` · ${brandName}` : ''}
                        </p>
                      </td>
                      <td
                        className={cn(
                          'font-numeric px-3 py-2.5 text-right font-medium',
                          low ? 'text-accent-text' : 'text-ink',
                        )}
                      >
                        {formatQuantity(quantity)}{' '}
                        <span className="text-[11px] text-ink-secondary">{unitAbbr}</span>
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                        {formatQuantity(product.minimum_stock)}
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right text-ink">
                        {formatCurrency(averageCost)}
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right text-ink">
                        {formatCurrency(product.sale_price)}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant={low ? 'danger' : 'success'}>
                          {low ? t('inventory.statusLow') : t('inventory.statusOk')}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Link to={`/inventory/${product.id}`}>
                            <Button variant="ghost" size="sm">
                              {t('inventory.viewMovements')}
                            </Button>
                          </Link>
                          {canAdjust ? (
                            <Link to={`/inventory/${product.id}`}>
                              <Button variant="outline" size="sm">
                                {t('inventory.adjust')}
                              </Button>
                            </Link>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex h-[41px] items-center justify-between border-t border-line px-3.5 text-[11px] text-ink-secondary">
          <span>
            Mostrando {rows.length} producto{rows.length === 1 ? '' : 's'}
          </span>
        </div>
      </Card>
    </div>
  )
}
