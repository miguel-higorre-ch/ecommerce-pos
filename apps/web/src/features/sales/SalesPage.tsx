import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatCurrency } from '@storeops/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { TableSkeleton } from '@/components/ui/skeleton'
import { t } from '@/lib/i18n'
import { SALE_STATUS_LABEL } from './labels'
import { useSales } from './queries'
import type { SaleStatus, SalesFilters } from './types'

const dateFormatter = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

const initialFilters: SalesFilters = { from: '', to: '', status: 'ALL', receipt: '' }

export function SalesPage() {
  const [filters, setFilters] = useState<SalesFilters>(initialFilters)
  const sales = useSales(filters)

  const update = (patch: Partial<SalesFilters>) => {
    setFilters((current) => ({ ...current, ...patch }))
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="OPERACIÓN / HISTORIAL" title={t('sales.title')} subtitle={t('sales.subtitle')} />

      <Card className="overflow-hidden">
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="sales-from">{t('sales.from')}</Label>
              <Input
                id="sales-from"
                type="date"
                value={filters.from}
                onChange={(event) => update({ from: event.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sales-to">{t('sales.to')}</Label>
              <Input
                id="sales-to"
                type="date"
                value={filters.to}
                onChange={(event) => update({ to: event.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sales-status">{t('sales.status')}</Label>
              <Select
                id="sales-status"
                value={filters.status}
                onChange={(event) => update({ status: event.target.value as SaleStatus | 'ALL' })}
              >
                <option value="ALL">{t('sales.status.ALL')}</option>
                <option value="COMPLETED">{t('sales.status.COMPLETED')}</option>
                <option value="VOIDED">{t('sales.status.VOIDED')}</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="sales-receipt">{t('sales.receipt')}</Label>
              <Input
                id="sales-receipt"
                placeholder={t('sales.receiptPlaceholder')}
                value={filters.receipt}
                onChange={(event) => update({ receipt: event.target.value })}
              />
            </div>
          </div>

          {sales.isLoading ? (
            <TableSkeleton headerLabel="RECIBO / VENTA" rows={4} />
          ) : sales.error ? (
            <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
          ) : (sales.data ?? []).length === 0 ? (
            <p className="py-4 text-center text-[13px] text-ink-secondary">{t('sales.empty')}</p>
          ) : (
            <div className="overflow-x-auto rounded-[8px] border border-line">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                  <tr>
                    <th className="px-3 py-2.5">{t('sales.receipt')}</th>
                    <th className="px-3 py-2.5">{t('sales.date')}</th>
                    <th className="px-3 py-2.5">{t('sales.status')}</th>
                    <th className="px-3 py-2.5 text-right">{t('pos.subtotal')}</th>
                    <th className="px-3 py-2.5 text-right">{t('pos.discount')}</th>
                    <th className="px-3 py-2.5 text-right">{t('pos.total')}</th>
                    <th className="px-3 py-2.5 text-right">{t('catalog.table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(sales.data ?? []).map((sale) => (
                    <tr key={sale.id} className="hover:bg-canvas">
                      <td className="font-numeric px-3 py-2.5 font-medium text-ink">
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
                        <Link to={`/sales/${sale.id}`}>
                          <Button variant="ghost" size="sm">
                            {t('sales.view')}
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
