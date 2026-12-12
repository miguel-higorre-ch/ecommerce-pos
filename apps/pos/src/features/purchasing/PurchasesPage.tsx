import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { can, formatCurrency } from '@storeops/shared'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PURCHASE_STATUS_BADGE, PURCHASE_STATUS_LABEL } from './labels'
import { usePurchaseOrders, useSuppliers } from './queries'
import type { PurchaseOrderFilters } from './types'
import { FilterBar, SearchInput, FilterSelect } from '@/components/ui/filter-bar'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { EmptyState } from '@/components/ui/empty-state'
import { ActionButtons } from '@/components/ui/action-buttons'

export function PurchasesPage() {
  const { role } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: suppliers } = useSuppliers()

  // Supplier options for filter
  const [supplierOptions, setSupplierOptions] = useState<
    Array<{ value: string; label: string }>
  >([])

  useEffect(() => {
    if (suppliers) {
      setSupplierOptions(
        suppliers.map((s) => ({
          value: s.id,
          label: s.name,
        }))
      )
    }
  }, [suppliers])

  // Initialize filters from search params
  const initialFilters: PurchaseOrderFilters = {
    from: searchParams.get('from') ?? '',
    to: searchParams.get('to') ?? '',
    status: (searchParams.get('status') as PurchaseOrderFilters['status']) ?? 'ALL',
    supplierId: searchParams.get('supplierId') ?? '',
    reference: searchParams.get('reference') ?? '',
  }

  const [filters, setFilters] = useState<PurchaseOrderFilters>(initialFilters)

  // Update search params when filters change
  useEffect(() => {
    const params = new URLSearchParams()
    if (filters.from) params.set('from', filters.from)
    if (filters.to) params.set('to', filters.to)
    if (filters.status && filters.status !== 'ALL') params.set('status', filters.status)
    if (filters.supplierId) params.set('supplierId', filters.supplierId)
    if (filters.reference) params.set('reference', filters.reference)
    setSearchParams(params, { replace: true })
  }, [filters, setSearchParams])

  // List purchase orders with filters
  const { data: orders, isLoading } = usePurchaseOrders(filters)

  const canWrite = can(role, 'purchases.write')

  const handleNewOrder = () => {
    navigate('/purchases/new')
  }

  const handleFilterChange = (key: keyof PurchaseOrderFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
  }

  const handleClearFilters = () => {
    setFilters({
      from: '',
      to: '',
      status: 'ALL',
      supplierId: '',
      reference: '',
    })
  }

  const columns = useMemo(
    () => [
      createColumn('orderNumber', t('purchases.orderNumber'), { className: 'font-numeric font-medium', width: 'w-[140px]' }),
      createColumn('supplier', t('purchases.supplier'), { width: 'w-[200px]' }),
      createColumn('date', t('purchases.date'), { width: 'w-[120px]' }),
      createColumn('status', t('purchases.status'), { width: 'w-[120px]' }),
      createColumn('total', t('purchases.total'), { className: 'font-numeric', align: 'right', width: 'w-[120px]' }),
      createColumn('actions', '', { align: 'right', width: 'w-[80px]' }),
    ],
    [t],
  )

  const statusOptions = useMemo(
    () => [
      { value: 'ALL', label: t('purchases.status.ALL') },
      { value: 'DRAFT', label: t('purchases.status.DRAFT') },
      { value: 'SUBMITTED', label: t('purchases.status.SUBMITTED') },
      { value: 'PARTIAL', label: t('purchases.status.PARTIAL') },
      { value: 'RECEIVED', label: t('purchases.status.RECEIVED') },
      { value: 'CANCELLED', label: t('purchases.status.CANCELLED') },
    ],
    [t],
  )

  const supplierSelectOptions = useMemo(
    () => [
      { value: '', label: t('purchases.allSuppliers') },
      ...supplierOptions,
    ],
    [supplierOptions],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="COMPRAS / ÓRDENES"
        title={t('purchases.title')}
        subtitle={t('purchases.subtitle')}
        actions={
          canWrite ? (
            <Button onClick={handleNewOrder}>{t('purchases.new')}</Button>
          ) : null
        }
      />

      {/* Filters row */}
      <FilterBar>
        <div className="flex flex-wrap items-center gap-3 w-full">
          <FilterSelect
            value={filters.status}
            onChange={(value) => handleFilterChange('status', value)}
            options={statusOptions}
            className="w-40"
          />
          <FilterSelect
            value={filters.supplierId}
            onChange={(value) => handleFilterChange('supplierId', value)}
            options={supplierSelectOptions}
            className="w-48 flex-1 min-w-[180px]"
          />
          <Input
            type="date"
            placeholder={t('purchases.from')}
            className="w-full sm:w-[140px]"
            value={filters.from}
            onChange={(e) => handleFilterChange('from', e.target.value)}
          />
          <Input
            type="date"
            placeholder={t('purchases.to')}
            className="w-full sm:w-[140px]"
            value={filters.to}
            onChange={(e) => handleFilterChange('to', e.target.value)}
          />
        </div>
      </FilterBar>
      <FilterBar className="border-t-0 pt-2">
        <SearchInput
          placeholder={t('purchases.referencePlaceholder')}
          value={filters.reference}
          onChange={(value) => handleFilterChange('reference', value)}
          className="flex-1 min-w-[200px]"
        />
        <Button variant="outline" size="sm" onClick={handleClearFilters}>
          {t('common.cancel')}
        </Button>
      </FilterBar>

      {/* Purchase orders list */}
      <TableWrapper
        columns={columns}
        isLoading={isLoading}
        emptyMessage={t('purchases.empty')}
        showRowCount
        rowCount={orders?.length ?? 0}
      >
        <tbody className="divide-y divide-line">
          {orders?.map((order) => (
            <tr key={order.id} className="transition-colors hover:bg-surface-hover">
              <td className="px-3 py-2.5 font-numeric font-medium text-ink">
                <Link className="hover:text-accent-text hover:underline" to={`/purchases/${order.id}`}>
                  {order.order_number}
                </Link>
              </td>
              <td className="px-3 py-2.5 font-semibold text-ink">
                {order.supplier_name || '—'}
              </td>
              <td className="px-3 py-2.5 text-ink-secondary">
                {order.created_at?.substring(0, 10) || '—'}
              </td>
              <td className="px-3 py-2.5">
                <Badge variant={PURCHASE_STATUS_BADGE[order.status]}>
                  {t(PURCHASE_STATUS_LABEL[order.status])}
                </Badge>
              </td>
              <td className="px-3 py-2.5 font-numeric text-ink text-right">
                {formatCurrency(Number(order.total ?? 0))}
              </td>
              <td className="px-3 py-2.5 text-right">
                <ActionButtons view={{ href: `/purchases/${order.id}` }} />
              </td>
            </tr>
          ))}
        </tbody>
      </TableWrapper>

      {/* Empty state with CTA when no data and can write */}
      {!isLoading && (!orders || orders.length === 0) && canWrite && (
        <EmptyState
          message={t('purchases.empty')}
          action={{
            label: t('purchases.new'),
            onClick: handleNewOrder,
          }}
        />
      )}
    </div>
  )
}