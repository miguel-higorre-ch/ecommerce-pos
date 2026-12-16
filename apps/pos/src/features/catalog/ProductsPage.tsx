import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { can, formatCurrency, formatQuantity } from '@storeops/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { TableSkeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { useProducts, useReferenceData, useToggleProductActive } from './queries'
import { FilterBar, SearchInput, CheckboxFilter } from '@/components/ui/filter-bar'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { EmptyState } from '@/components/ui/empty-state'
import { ActionButtons } from '@/components/ui/action-buttons'

export function ProductsPage() {
  const { role } = useAuth()
  const navigate = useNavigate()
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

  const columns = useMemo(
    () => [
      createColumn('sku', t('catalog.table.sku'), { className: 'font-code text-[11px] text-ink-secondary', width: 'w-[100px]' }),
      createColumn('name', t('catalog.table.name'), { width: 'w-[240px]' }),
      createColumn('category', t('catalog.table.category'), { width: 'w-[140px]' }),
      createColumn('brand', t('catalog.table.brand'), { width: 'w-[140px]' }),
      createColumn('salePrice', t('catalog.table.salePrice'), { className: 'font-numeric font-medium', align: 'right', width: 'w-[120px]' }),
      createColumn('minimumStock', t('catalog.table.minimumStock'), { className: 'font-numeric', align: 'right', width: 'w-[120px]' }),
      createColumn('status', t('catalog.table.status'), { width: 'w-[100px]' }),
      createColumn('actions', t('catalog.table.actions'), { align: 'right', width: 'w-[160px]' }),
    ],
    [t],
  )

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
          <FilterBar>
            <SearchInput
              placeholder={t('catalog.products.search')}
              value={search}
              onChange={setSearch}
              className="max-w-sm"
            />
            <CheckboxFilter
              label={t('catalog.products.includeInactive')}
              checked={includeInactive}
              onChange={setIncludeInactive}
            />
          </FilterBar>

          {products.isLoading ? (
            <TableSkeleton headerLabel="PRODUCTO / SKU" rows={5} className="rounded-none border-0" />
          ) : products.error ? (
            <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
          ) : (
            <TableWrapper
              columns={columns}
              isLoading={false}
              error={products.error}
              emptyMessage={t('catalog.products.empty')}
              showRowCount
              rowCount={filtered.length}
            >
              <tbody className="divide-y divide-line">
                {filtered.map((product) => (
                  <tr key={product.id} className="align-middle transition-colors hover:bg-surface-hover">
                    <td className="font-code px-3 py-2.5 text-[11px] text-ink-secondary">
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
                      <ActionButtons
                        view={{ href: `/products/${product.id}` }}
                        custom={
                          canDeactivate
                            ? [
                                {
                                  label: product.is_active
                                    ? t('catalog.products.deactivate')
                                    : t('catalog.products.activate'),
                                  variant: 'outline',
                                  disabled: toggleActive.isPending,
                                  onClick: () =>
                                    toggleActive.mutate({
                                      id: product.id,
                                      isActive: !product.is_active,
                                    }),
                                },
                              ]
                            : []
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrapper>
          )}

          {/* Empty state with CTA when no data and can write */}
          {!products.isLoading && !products.error && filtered.length === 0 && canWrite && !search.trim() && !includeInactive && (
            <EmptyState
              message={t('catalog.products.empty')}
              action={{
                label: t('catalog.products.new'),
                onClick: () => navigate('/products/new'),
              }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
