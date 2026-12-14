import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatCurrency } from '@storeops/shared'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { FilterBar, FilterSelect, SearchInput } from '@/components/ui/filter-bar'
import { PageHeader } from '@/components/ui/page-header'
import { TableSkeleton } from '@/components/ui/skeleton'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { t } from '@/lib/i18n'
import { FULFILLMENT_STATUS_LABEL, PAYMENT_STATUS_LABEL } from './labels'
import { useOnlineOrders, useOnlineOrdersRealtime } from './queries'
import type { FulfillmentStatus, OnlineOrder, OnlineOrdersFilters, PaymentStatus } from './types'

const dateFormatter = new Intl.DateTimeFormat('es-BO', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const initialFilters: OnlineOrdersFilters = {
  paymentStatus: 'ALL',
  fulfillmentStatus: 'ALL',
  search: '',
}

function hasPendingProof(order: OnlineOrder): boolean {
  return order.order_payments.some((payment) => payment.status === 'proof_submitted')
}

export function OnlineOrdersPage() {
  const [filters, setFilters] = useState<OnlineOrdersFilters>(initialFilters)
  const orders = useOnlineOrders(filters)
  useOnlineOrdersRealtime()

  const update = (patch: Partial<OnlineOrdersFilters>) => {
    setFilters((current) => ({ ...current, ...patch }))
  }

  const visibleOrders = useMemo(() => {
    const needle = filters.search.trim().toLowerCase()
    return (orders.data ?? []).filter((order) => {
      const matchesPayment =
        filters.paymentStatus === 'ALL' || order.payment_status === filters.paymentStatus
      const matchesFulfillment =
        filters.fulfillmentStatus === 'ALL' ||
        order.fulfillment_status === filters.fulfillmentStatus
      const matchesSearch =
        needle.length === 0 ||
        String(order.order_number).includes(needle) ||
        order.customer_name.toLowerCase().includes(needle) ||
        order.customer_phone.toLowerCase().includes(needle)

      return matchesPayment && matchesFulfillment && matchesSearch
    })
  }, [filters, orders.data])

  const columns = useMemo(
    () => [
      createColumn('number', t('orders.table.number'), {
        className: 'font-code font-medium',
        width: 'w-[110px]',
      }),
      createColumn('customer', t('orders.table.customer'), { width: 'w-[220px]' }),
      createColumn('date', t('orders.table.date'), { width: 'w-[180px]' }),
      createColumn('payment', t('orders.table.payment'), { width: 'w-[180px]' }),
      createColumn('fulfillment', t('orders.table.fulfillment'), { width: 'w-[180px]' }),
      createColumn('total', t('orders.table.total'), {
        className: 'font-numeric',
        align: 'right',
        width: 'w-[120px]',
      }),
    ],
    [],
  )

  const paymentOptions = useMemo(
    () => [
      { value: 'ALL', label: t('orders.filter.allPayment') },
      { value: 'pending', label: t('orders.payment.pending') },
      { value: 'proof_submitted', label: t('orders.payment.proofSubmitted') },
      { value: 'paid', label: t('orders.payment.paid') },
      { value: 'rejected', label: t('orders.payment.rejected') },
      { value: 'cancelled', label: t('orders.payment.cancelled') },
      { value: 'expired', label: t('orders.payment.expired') },
    ],
    [],
  )

  const fulfillmentOptions = useMemo(
    () => [
      { value: 'ALL', label: t('orders.filter.allFulfillment') },
      { value: 'new', label: t('orders.fulfillment.new') },
      { value: 'preparing', label: t('orders.fulfillment.preparing') },
      { value: 'ready_for_pickup', label: t('orders.fulfillment.readyForPickup') },
      { value: 'shipped', label: t('orders.fulfillment.shipped') },
      { value: 'completed', label: t('orders.fulfillment.completed') },
      { value: 'cancelled', label: t('orders.fulfillment.cancelled') },
    ],
    [],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="OPERACIÓN / PEDIDOS"
        title={t('orders.title')}
        subtitle={t('orders.subtitle')}
      />

      <Card className="overflow-hidden">
        <CardContent className="space-y-4">
          <FilterBar>
            <FilterSelect
              label={t('orders.filter.payment')}
              value={filters.paymentStatus}
              onChange={(value) => update({ paymentStatus: value as PaymentStatus | 'ALL' })}
              options={paymentOptions}
              className="w-full sm:w-auto"
            />
            <FilterSelect
              label={t('orders.filter.fulfillment')}
              value={filters.fulfillmentStatus}
              onChange={(value) =>
                update({ fulfillmentStatus: value as FulfillmentStatus | 'ALL' })
              }
              options={fulfillmentOptions}
              className="w-full sm:w-auto"
            />
            <SearchInput
              placeholder={t('orders.search')}
              value={filters.search}
              onChange={(search) => update({ search })}
              className="flex-1 min-w-[220px]"
            />
          </FilterBar>

          {orders.isLoading ? (
            <TableSkeleton
              headerLabel="PEDIDO / CLIENTE"
              rows={4}
              className="rounded-none border-0"
            />
          ) : orders.error ? (
            <p className="text-[13px] text-danger-text">{t('orders.error.load')}</p>
          ) : (
            <TableWrapper
              columns={columns}
              isLoading={false}
              error={orders.error}
              emptyMessage={t('orders.empty')}
              showRowCount
              rowCount={visibleOrders.length}
            >
              <tbody className="divide-y divide-line">
                {visibleOrders.map((order) => {
                  const pendingProof = hasPendingProof(order)
                  return (
                    <tr key={order.id} className="transition-colors hover:bg-surface-hover">
                      <td className="font-code px-3 py-2.5 font-medium text-ink">
                        <Link
                          to={`/orders/${order.id}`}
                          className="hover:text-brand hover:underline"
                        >
                          #{order.order_number}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <Link
                          to={`/orders/${order.id}`}
                          className="font-medium text-ink hover:text-brand hover:underline"
                        >
                          {order.customer_name}
                        </Link>
                        <p className="text-[12px] text-ink-secondary">{order.customer_phone}</p>
                      </td>
                      <td className="px-3 py-2.5 text-ink-secondary">
                        {dateFormatter.format(new Date(order.created_at))}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          <Badge
                            variant={
                              order.payment_status === 'paid'
                                ? 'success'
                                : order.payment_status === 'rejected'
                                  ? 'danger'
                                  : 'neutral'
                            }
                          >
                            {t(PAYMENT_STATUS_LABEL[order.payment_status as PaymentStatus])}
                          </Badge>
                          {pendingProof ? (
                            <Badge variant="warning">{t('orders.payment.proofPending')}</Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant="neutral">
                          {t(
                            FULFILLMENT_STATUS_LABEL[order.fulfillment_status as FulfillmentStatus],
                          )}
                        </Badge>
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right font-medium text-ink">
                        {formatCurrency(order.total)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </TableWrapper>
          )}

          {!orders.isLoading && !orders.error && visibleOrders.length === 0 ? (
            <EmptyState message={t('orders.empty')} size="sm" />
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
