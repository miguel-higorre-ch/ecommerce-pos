import { useMemo, useState } from 'react'
import { formatCurrency } from '@storeops/shared'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { TableSkeleton } from '@/components/ui/skeleton'
import { t } from '@/lib/i18n'
import { SALE_CHANNEL_LABEL, SALE_STATUS_LABEL } from './labels'
import { useSales } from './queries'
import type { SaleStatus, SalesFilters } from './types'
import { FilterBar, SearchInput, FilterSelect } from '@/components/ui/filter-bar'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { EmptyState } from '@/components/ui/empty-state'
import { ActionButtons } from '@/components/ui/action-buttons'

const dateFormatter = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

const initialFilters: SalesFilters = { from: '', to: '', status: 'ALL', receipt: '' }

export function SalesPage() {
  const [filters, setFilters] = useState<SalesFilters>(initialFilters)
  const sales = useSales(filters)

  const update = (patch: Partial<SalesFilters>) => {
    setFilters((current) => ({ ...current, ...patch }))
  }

  const columns = useMemo(
    () => [
      createColumn('receipt', t('sales.receipt'), {
        className: 'font-code font-medium',
        width: 'w-[140px]',
      }),
      createColumn('date', t('sales.date'), { width: 'w-[180px]' }),
      createColumn('status', t('sales.status'), { width: 'w-[120px]' }),
      createColumn('channel', t('sales.channel'), { width: 'w-[110px]' }),
      createColumn('subtotal', t('pos.subtotal'), {
        className: 'font-numeric',
        align: 'right',
        width: 'w-[120px]',
      }),
      createColumn('discount', t('pos.discount'), {
        className: 'font-numeric',
        align: 'right',
        width: 'w-[120px]',
      }),
      createColumn('total', t('pos.total'), {
        className: 'font-numeric font-medium',
        align: 'right',
        width: 'w-[120px]',
      }),
      createColumn('actions', t('catalog.table.actions'), { align: 'right', width: 'w-[100px]' }),
    ],
    [t],
  )

  const statusOptions = useMemo(
    () => [
      { value: 'ALL', label: t('sales.status.ALL') },
      { value: 'COMPLETED', label: t('sales.status.COMPLETED') },
      { value: 'VOIDED', label: t('sales.status.VOIDED') },
    ],
    [t],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="OPERACIÓN / HISTORIAL"
        title={t('sales.title')}
        subtitle={t('sales.subtitle')}
      />

      <Card className="overflow-hidden">
        <CardContent className="space-y-4">
          <FilterBar>
            <div className="flex flex-wrap items-center gap-3 w-full">
              <FilterSelect
                value={filters.status}
                onChange={(value) => update({ status: value as SaleStatus | 'ALL' })}
                options={statusOptions}
                className="w-40"
              />
              <Input
                type="date"
                placeholder={t('sales.from')}
                className="w-full sm:w-[140px]"
                value={filters.from}
                onChange={(e) => update({ from: e.target.value })}
              />
              <Input
                type="date"
                placeholder={t('sales.to')}
                className="w-full sm:w-[140px]"
                value={filters.to}
                onChange={(e) => update({ to: e.target.value })}
              />
            </div>
          </FilterBar>
          <FilterBar className="border-t-0 pt-2">
            <SearchInput
              placeholder={t('sales.receiptPlaceholder')}
              value={filters.receipt}
              onChange={(value) => update({ receipt: value })}
              className="flex-1 min-w-[200px]"
            />
          </FilterBar>

          {sales.isLoading ? (
            <TableSkeleton
              headerLabel="RECIBO / VENTA"
              rows={4}
              className="rounded-none border-0"
            />
          ) : sales.error ? (
            <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
          ) : (
            <TableWrapper
              columns={columns}
              isLoading={false}
              error={sales.error}
              emptyMessage={t('sales.empty')}
              showRowCount
              rowCount={sales.data?.length ?? 0}
            >
              <tbody className="divide-y divide-line">
                {(sales.data ?? []).map((sale) => (
                  <tr key={sale.id} className="transition-colors hover:bg-surface-hover">
                    <td className="font-code px-3 py-2.5 font-medium text-ink">
                      {sale.receipt_number}
                    </td>
                    <td className="px-3 py-2.5 text-ink-secondary">
                      {dateFormatter.format(new Date(sale.created_at))}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant={sale.status === 'COMPLETED' ? 'success' : 'danger'}>
                        {t(SALE_STATUS_LABEL[sale.status])}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant={sale.channel === 'ONLINE' ? 'accent' : 'neutral'}>
                        {t(SALE_CHANNEL_LABEL[sale.channel])}
                      </Badge>
                    </td>
                    <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                      {formatCurrency(sale.subtotal)}
                    </td>
                    <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                      -{formatCurrency(sale.discount_total)}
                    </td>
                    <td className="font-numeric px-3 py-2.5 text-right font-medium text-ink">
                      {formatCurrency(sale.total)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <ActionButtons view={{ href: `/sales/${sale.id}` }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrapper>
          )}

          {/* Empty state */}
          {!sales.isLoading && !sales.error && (!sales.data || sales.data.length === 0) && (
            <EmptyState message={t('sales.empty')} size="sm" />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
