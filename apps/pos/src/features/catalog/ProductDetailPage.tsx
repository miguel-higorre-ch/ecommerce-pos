import { Link, useParams } from 'react-router-dom'
import { can, formatCurrency, formatQuantity } from '@storeops/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { usePriceHistory, useProduct, useReferenceData, useSetProductActive } from './queries'

const dateFormatter = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { role } = useAuth()
  const productQuery = useProduct(id)
  const reference = useReferenceData()
  const canSeeCost = can(role, 'finance.costMargin')
  const history = usePriceHistory(id, canSeeCost)
  const setActive = useSetProductActive(id ?? '')

  const product = productQuery.data

  if (productQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (!product) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('catalog.detail.notFound')}</p>
        <Link to="/products">
          <Button variant="outline">{t('catalog.detail.back')}</Button>
        </Link>
      </div>
    )
  }

  const category = reference.data?.categories.find((item) => item.id === product.category_id)
  const brand = reference.data?.brands.find((item) => item.id === product.brand_id)
  const unit = reference.data?.units.find((item) => item.id === product.unit_id)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CATÁLOGO / FICHA"
        title={product.name}
        subtitle={product.sku}
        actions={
          <>
            <Link to="/products">
              <Button variant="outline">{t('catalog.detail.back')}</Button>
            </Link>
            {can(role, 'products.write') ? (
              <Link to={`/products/${product.id}/edit`}>
                <Button>{t('catalog.products.edit')}</Button>
              </Link>
            ) : null}
            {can(role, 'products.deactivate') ? (
              <Button
                variant="outline"
                disabled={setActive.isPending}
                onClick={() => setActive.mutate(!product.is_active)}
              >
                {product.is_active
                  ? t('catalog.products.deactivate')
                  : t('catalog.products.activate')}
              </Button>
            ) : null}
          </>
        }
      />

      <Card>
        <CardContent>
          <h3 className="text-[15px] font-bold text-ink mb-4">{t('catalog.detail.title')}</h3>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('catalog.form.category')}
              </dt>
              <dd className="text-[13px] text-ink">{category?.name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('catalog.form.brand')}
              </dt>
              <dd className="text-[13px] text-ink">{brand?.name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('catalog.form.unit')}
              </dt>
              <dd className="text-[13px] text-ink">
                {unit ? `${unit.name} (${unit.abbreviation})` : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('catalog.form.barcode')}
              </dt>
              <dd className="font-code text-[13px] text-ink">{product.barcode ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('catalog.form.salePrice')}
              </dt>
              <dd className="font-numeric text-[13px] font-medium text-ink">
                {formatCurrency(product.sale_price)}
              </dd>
            </div>
            {canSeeCost ? (
              <div>
                <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                  {t('catalog.form.costPrice')}
                </dt>
                <dd className="font-numeric text-[13px] text-ink">
                  {formatCurrency(product.cost_price)}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('catalog.form.minimumStock')}
              </dt>
              <dd className="font-numeric text-[13px] text-ink">
                {formatQuantity(product.minimum_stock)} {unit?.abbreviation ?? ''}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('catalog.table.status')}
              </dt>
              <dd className="text-[13px] text-ink">
                {product.is_active ? t('catalog.status.active') : t('catalog.status.inactive')}
              </dd>
            </div>
          </dl>
          {product.description ? (
            <p className="mt-4 whitespace-pre-line border-t border-line pt-4 text-[13px] text-ink-tertiary">
              {product.description}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {canSeeCost ? (
        <Card>
          <CardContent>
            <h3 className="text-[15px] font-bold text-ink mb-4">{t('catalog.detail.priceHistory')}</h3>
            {history.isLoading ? (
              <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
            ) : history.error ? (
              <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
            ) : (history.data ?? []).length === 0 ? (
              <p className="text-[13px] text-ink-secondary">{t('catalog.detail.noHistory')}</p>
            ) : (
              <div className="overflow-x-auto rounded-[8px] border border-line">
                <table className="w-full text-left text-[12px]">
                  <thead className="border-b border-line bg-surface-table-head text-[10px] font-bold uppercase text-ink-secondary">
                    <tr>
                      <th className="px-3 py-2.5">{t('catalog.detail.changedAt')}</th>
                      <th className="px-3 py-2.5 text-right">{t('catalog.detail.oldSale')}</th>
                      <th className="px-3 py-2.5 text-right">{t('catalog.detail.newSale')}</th>
                      <th className="px-3 py-2.5 text-right">{t('catalog.detail.oldCost')}</th>
                      <th className="px-3 py-2.5 text-right">{t('catalog.detail.newCost')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(history.data ?? []).map((entry) => (
                      <tr key={entry.id} className="transition-colors hover:bg-surface-hover">
                        <td className="px-3 py-2.5 text-ink-secondary">
                          {dateFormatter.format(new Date(entry.changed_at))}
                        </td>
                        <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                          {entry.old_sale_price === null
                            ? '—'
                            : formatCurrency(entry.old_sale_price)}
                        </td>
                        <td className="font-numeric px-3 py-2.5 text-right font-medium text-ink">
                          {entry.new_sale_price === null
                            ? '—'
                            : formatCurrency(entry.new_sale_price)}
                        </td>
                        <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                          {entry.old_cost_price === null
                            ? '—'
                            : formatCurrency(entry.old_cost_price)}
                        </td>
                        <td className="font-numeric px-3 py-2.5 text-right font-medium text-ink">
                          {entry.new_cost_price === null
                            ? '—'
                            : formatCurrency(entry.new_cost_price)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
