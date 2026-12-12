import { Link, useParams } from 'react-router-dom'
import { can, formatCurrency } from '@storeops/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { PURCHASE_STATUS_BADGE, PURCHASE_STATUS_LABEL } from './labels'
import { usePurchaseOrders, useSupplier } from './queries'
import type { PurchaseOrderFilters } from './types'

export function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { role } = useAuth()
  const supplierQuery = useSupplier(id)
  const canEdit = can(role, 'suppliers.write')

  // Filters for purchase orders related to this supplier
  const filters: PurchaseOrderFilters = {
    from: '',
    to: '',
    status: 'ALL' as const,
    supplierId: id ?? '',
    reference: '',
  }
  const ordersQuery = usePurchaseOrders(filters)

  const supplier = supplierQuery.data

  if (supplierQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (!supplier) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('suppliers.notFound')}</p>
        <Link to="/suppliers">
          <Button variant="outline">{t('suppliers.back')}</Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="COMPRAS / FICHA"
        title={supplier.name}
        subtitle={supplier.tax_id ?? '—'}
        actions={
          <>
            <Link to="/suppliers">
              <Button variant="outline">{t('suppliers.back')}</Button>
            </Link>
            {canEdit ? (
              <Link to={`/suppliers/${supplier.id}/edit`}>
                <Button>{t('suppliers.edit')}</Button>
              </Link>
            ) : null}
          </>
        }
      />

      <Card>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('suppliers.contact')}
              </dt>
              <dd className="text-[13px] text-ink">{supplier.contact_name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('suppliers.phone')}
              </dt>
              <dd className="text-[13px] text-ink">{supplier.phone ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('suppliers.email')}
              </dt>
              <dd className="text-[13px] text-ink">{supplier.email ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('suppliers.taxId')}
              </dt>
              <dd className="font-numeric text-[13px] text-ink">{supplier.tax_id ?? '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('suppliers.address')}
              </dt>
              <dd className="text-[13px] text-ink">{supplier.address ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('suppliers.active')}
              </dt>
              <dd className="text-[13px] text-ink">
                {supplier.is_active ? t('catalog.status.active') : t('catalog.status.inactive')}
              </dd>
            </div>
          </dl>
          {supplier.notes ? (
            <p className="mt-4 whitespace-pre-line border-t border-line pt-4 text-[13px] text-ink-tertiary">
              {supplier.notes}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {/* Purchase Orders History */}
      <Card>
        <CardContent className="pt-0">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[15px] font-bold text-ink">{t('suppliers.history')}</h2>
          </div>
          {ordersQuery.isLoading ? (
            <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
          ) : ordersQuery.error ? (
            <p className="text-[13px] text-danger-text">{t('suppliers.error.load')}</p>
          ) : !ordersQuery.data || ordersQuery.data.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">{t('suppliers.noHistory')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                  <tr>
                    <th className="px-2.5 py-2.5">{t('purchases.orderNumber')}</th>
                    <th className="px-2.5 py-2.5">{t('purchases.date')}</th>
                    <th className="px-2.5 py-2.5">{t('purchases.status')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('purchases.total')}</th>
                    <th className="px-2.5 py-2.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {ordersQuery.data.map((order) => (
                    <tr key={order.id} className="hover:bg-canvas">
                      <td className="px-2.5 py-2.5 font-numeric font-medium text-ink">
                        <Link className="hover:text-accent-text hover:underline" to={`/purchases/${order.id}`}>
                          {order.order_number}
                        </Link>
                      </td>
                      <td className="px-2.5 py-2.5 text-ink-secondary">
                        {order.created_at?.substring(0, 10) || '—'}
                      </td>
                      <td className="px-2.5 py-2.5">
                        <Badge variant={PURCHASE_STATUS_BADGE[order.status]}>
                          {t(PURCHASE_STATUS_LABEL[order.status])}
                        </Badge>
                      </td>
                      <td className="px-2.5 py-2.5 font-numeric text-ink text-right">
                        {formatCurrency(Number(order.total ?? 0))}
                      </td>
                      <td className="px-2.5 py-2.5 text-right">
                        <Link to={`/purchases/${order.id}`}>
                          <Button size="sm" variant="ghost">
                            {t('purchases.view')}
                          </Button>
                        </Link>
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