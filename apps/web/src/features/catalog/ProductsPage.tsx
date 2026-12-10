import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { can, formatCurrency, formatQuantity } from '@storeops/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { TableSkeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { useProducts, useReferenceData, useToggleProductActive } from './queries'

export function ProductsPage() {
  const { role } = useAuth()
  const products = useProducts()
  const reference = useReferenceData()
  const toggleActive = useToggleProductActive()
  const [search, setSearch] = useState('')
  const [includeInactive, setIncludeInactive] = useState(false)

  const canWrite = can(role, 'products.write')
  const canDeactivate = can(role, 'products.deactivate')
  const canManageReference = can(role, 'catalog.reference')

  const categoryNames = useMemo(
    () =>
      new Map((reference.data?.categories ?? []).map((category) => [category.id, category.name])),
    [reference.data],
  )
  const brandNames = useMemo(
    () => new Map((reference.data?.brands ?? []).map((brand) => [brand.id, brand.name])),
    [reference.data],
  )
  const unitAbbreviations = useMemo(
    () => new Map((reference.data?.units ?? []).map((unit) => [unit.id, unit.abbreviation])),
    [reference.data],
  )

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return (products.data ?? []).filter((product) => {
      if (!includeInactive && !product.is_active) return false
      if (!query) return true
      return [product.name, product.sku, product.barcode ?? ''].some((value) =>
        value.toLowerCase().includes(query),
      )
    })
  }, [products.data, search, includeInactive])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CATÁLOGO / ARTÍCULOS"
        title={t('catalog.products.title')}
        subtitle={t('catalog.products.subtitle')}
        actions={
          <>
            {canManageReference ? (
              <Link to="/products/reference">
                <Button variant="outline">{t('catalog.products.reference')}</Button>
              </Link>
            ) : null}
            {canWrite ? (
              <Link to="/products/new">
                <Button>{t('catalog.products.new')}</Button>
              </Link>
            ) : null}
          </>
        }
      />

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <Input
              className="max-w-sm"
              placeholder={t('catalog.products.search')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <label className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-ink-tertiary">
              <input
                type="checkbox"
                className="size-4 rounded border-line-control accent-brand"
                checked={includeInactive}
                onChange={(event) => setIncludeInactive(event.target.checked)}
              />
              {t('catalog.products.includeInactive')}
            </label>
          </div>

          {products.isLoading ? (
            <TableSkeleton headerLabel="PRODUCTO / SKU" rows={5} />
          ) : products.error ? (
            <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
          ) : filtered.length === 0 ? (
            <p className="py-4 text-center text-[13px] text-ink-secondary">
              {t('catalog.products.empty')}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-[8px] border border-line">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                  <tr>
                    <th className="px-3 py-2.5">{t('catalog.table.sku')}</th>
                    <th className="px-3 py-2.5">{t('catalog.table.name')}</th>
                    <th className="px-3 py-2.5">{t('catalog.table.category')}</th>
                    <th className="px-3 py-2.5">{t('catalog.table.brand')}</th>
                    <th className="px-3 py-2.5 text-right">{t('catalog.table.salePrice')}</th>
                    <th className="px-3 py-2.5 text-right">{t('catalog.table.minimumStock')}</th>
                    <th className="px-3 py-2.5">{t('catalog.table.status')}</th>
                    <th className="px-3 py-2.5 text-right">{t('catalog.table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map((product) => (
                    <tr key={product.id} className="align-middle hover:bg-canvas">
                      <td className="font-numeric px-3 py-2.5 text-[11px] text-ink-secondary">
                        {product.sku}
                      </td>
                      <td className="px-3 py-2.5">
                        <Link
                          to={`/products/${product.id}`}
                          className="font-semibold text-ink hover:text-accent-text hover:underline"
                        >
                          {product.name}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-ink-secondary">
                        {product.category_id
                          ? (categoryNames.get(product.category_id) ?? '—')
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-ink-secondary">
                        {product.brand_id ? (brandNames.get(product.brand_id) ?? '—') : '—'}
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right font-medium text-ink">
                        {formatCurrency(product.sale_price)}
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                        {formatQuantity(product.minimum_stock)}{' '}
                        {unitAbbreviations.get(product.unit_id) ?? ''}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant={product.is_active ? 'success' : 'neutral'}>
                          {product.is_active
                            ? t('catalog.status.active')
                            : t('catalog.status.inactive')}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Link to={`/products/${product.id}`}>
                            <Button variant="ghost" size="sm">
                              {t('catalog.products.view')}
                            </Button>
                          </Link>
                          {canDeactivate ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={toggleActive.isPending}
                              onClick={() =>
                                toggleActive.mutate({
                                  id: product.id,
                                  isActive: !product.is_active,
                                })
                              }
                            >
                              {product.is_active
                                ? t('catalog.products.deactivate')
                                : t('catalog.products.activate')}
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
