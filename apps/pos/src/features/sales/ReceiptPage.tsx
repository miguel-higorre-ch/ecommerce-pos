import { Link, useParams } from 'react-router-dom'
import { can, formatCurrency, formatQuantity } from '@storeops/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { PAYMENT_LABEL, SALE_CHANNEL_LABEL, SALE_STATUS_LABEL } from './labels'
import { useCashierLabel, useSale, useSaleItems, useSalePayments } from './queries'

const dateFormatter = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

export function ReceiptPage() {
  const { saleId } = useParams<{ saleId: string }>()
  const { profile, role } = useAuth()
  const saleQuery = useSale(saleId)
  const items = useSaleItems(saleId)
  const payments = useSalePayments(saleId)
  const sale = saleQuery.data
  const cashierQuery = useCashierLabel(sale?.cashier_id)

  if (saleQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (!sale) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('sales.notFound')}</p>
        <Link to={can(role, 'sales.view') ? '/sales' : '/pos'}>
          <Button variant="outline">{t('sales.back')}</Button>
        </Link>
      </div>
    )
  }

  const cashierName =
    sale.cashier_id === profile?.id ? (profile.full_name ?? profile.email) : cashierQuery.data

  return (
    <div className="space-y-6">
      <PageHeader
        className="print:hidden"
        eyebrow="VENTA COMPLETADA"
        title={t('sales.receipt.title')}
        subtitle={`${sale.receipt_number} · ${dateFormatter.format(new Date(sale.created_at))}`}
        actions={
          <>
            <Link to={can(role, 'sales.view') ? '/sales' : '/pos'}>
              <Button variant="outline">{t('sales.back')}</Button>
            </Link>
            <Button onClick={() => window.print()}>{t('sales.receipt.print')}</Button>
          </>
        }
      />

      <Card className="mx-auto max-w-2xl print:border-0 print:shadow-none">
        <CardContent className="p-6">
          <div id="receipt" className="space-y-4">
            <div className="text-center">
              <p className="text-[16px] font-bold text-ink">{t('app.name')}</p>
              <p className="text-[11px] font-semibold tracking-wider text-ink-secondary">
                {t('app.tagline')}
              </p>
              <p className="font-code mt-2 text-[14px] font-medium text-ink">
                {sale.receipt_number}
              </p>
              <p className="text-[12px] text-ink-secondary">
                {dateFormatter.format(new Date(sale.created_at))}
              </p>
              <p className="text-[12px] text-ink-secondary">
                {t('sales.cashier')}: {cashierName ?? '—'}
              </p>
              <p className="text-[12px] text-ink-secondary">
                {t('sales.channel')}: {t(SALE_CHANNEL_LABEL[sale.channel])}
              </p>
              {sale.status !== 'COMPLETED' ? (
                <div className="mt-2 flex justify-center">
                  <Badge variant="danger">{t(SALE_STATUS_LABEL[sale.status])}</Badge>
                </div>
              ) : null}
            </div>

            <div className="overflow-hidden rounded-[8px] border border-line">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-line bg-surface-table-head text-[10px] font-bold uppercase text-ink-secondary">
                  <tr>
                    <th className="px-3 py-2">{t('sales.item')}</th>
                    <th className="px-3 py-2 text-right">{t('sales.qty')}</th>
                    <th className="px-3 py-2 text-right">{t('sales.price')}</th>
                    <th className="px-3 py-2 text-right">{t('sales.amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(items.data ?? []).map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2">
                        <p className="font-semibold text-ink">{item.name_snapshot}</p>
                        <p className="font-code text-[11px] text-ink-secondary">
                          {item.sku_snapshot}
                        </p>
                      </td>
                      <td className="font-numeric px-3 py-2 text-right text-ink-secondary">
                        {formatQuantity(item.quantity)}
                      </td>
                      <td className="font-numeric px-3 py-2 text-right text-ink-secondary">
                        {formatCurrency(item.unit_price)}
                      </td>
                      <td className="font-numeric px-3 py-2 text-right font-medium text-ink">
                        {formatCurrency(item.line_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5 rounded-[8px] border border-line bg-canvas p-3 text-[13px]">
              <div className="flex justify-between">
                <span className="text-ink-secondary">{t('pos.subtotal')}</span>
                <span className="font-numeric text-ink">{formatCurrency(sale.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">{t('pos.discount')}</span>
                <span className="font-numeric text-ink">
                  -{formatCurrency(sale.discount_total)}
                </span>
              </div>
              <div className="h-px bg-line" />
              <div className="flex justify-between text-[15px] font-bold text-ink">
                <span>{t('pos.total')}</span>
                <span className="font-numeric">{formatCurrency(sale.total)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">{t('pos.payment.paid')}</span>
                <span className="font-numeric text-ink">{formatCurrency(sale.paid_total)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">{t('pos.payment.change')}</span>
                <span className="font-numeric font-medium text-success-text">
                  {formatCurrency(sale.change_total)}
                </span>
              </div>
            </div>

            <div className="border-t border-line pt-3 text-[13px]">
              <p className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('sales.payments')}
              </p>
              <ul className="mt-1.5 space-y-1">
                {(payments.data ?? []).map((payment) => (
                  <li key={payment.id} className="flex justify-between">
                    <span className="text-ink-secondary">
                      {t(PAYMENT_LABEL[payment.method])}
                      {payment.reference ? ` · ${payment.reference}` : ''}
                    </span>
                    <span className="font-numeric font-medium text-ink">
                      {formatCurrency(payment.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-center text-[12px] text-ink-secondary">
              {t('sales.receipt.footer')}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
