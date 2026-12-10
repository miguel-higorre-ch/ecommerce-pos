import { Link, useParams } from 'react-router-dom'
import { formatCurrency } from '@storeops/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { MOVEMENT_LABEL, SESSION_STATUS_LABEL } from './labels'
import { useCashMovements, useCashierLabel, useCashSession, useSessionSales } from './queries'
import { expectedCash } from './utils'

const dateFormatter = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

export function CashSessionDetailPage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const { profile } = useAuth()
  const sessionQuery = useCashSession(sessionId)
  const movements = useCashMovements(sessionId)
  const sales = useSessionSales(sessionId)

  const session = sessionQuery.data
  const cashierLabel = useCashierLabel(session?.opened_by)

  if (sessionQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (!session) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('cash.notFound')}</p>
        <Link to="/cash">
          <Button variant="outline">{t('cash.back')}</Button>
        </Link>
      </div>
    )
  }

  const cashierName =
    session.opened_by === profile?.id
      ? (profile.full_name ?? profile.email)
      : (cashierLabel.data ?? '—')
  const expected =
    session.status === 'CLOSED' && session.expected_cash !== null
      ? Number(session.expected_cash)
      : expectedCash(session.opening_float, movements.data ?? [])
  const variance =
    session.status === 'CLOSED' && session.variance !== null ? Number(session.variance) : null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow">OPERACIÓN / SESIÓN DE CAJA</p>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-ink md:text-[34px]">
            {t('cash.detail.title')}
          </h1>
          <p className="text-[13px] text-ink-secondary">{t('cash.detail.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={
              session.status === 'OPEN'
                ? 'rounded-[5px] bg-success-bg px-2.5 py-1 text-[11px] font-semibold text-success-text'
                : 'rounded-[5px] bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-ink-tertiary'
            }
          >
            {t(SESSION_STATUS_LABEL[session.status])}
          </span>
          <Link to="/cash">
            <Button variant="outline">{t('cash.back')}</Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardContent>
          <dl className="grid gap-4 text-[13px] sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-[11px] text-ink-secondary">{t('cash.openedAt')}</dt>
              <dd className="text-ink">
                {dateFormatter.format(new Date(session.opened_at))}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-ink-secondary">{t('cash.cashier')}</dt>
              <dd className="text-ink">{cashierName}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-ink-secondary">{t('cash.opening')}</dt>
              <dd className="font-numeric text-ink">{formatCurrency(session.opening_float)}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-ink-secondary">{t('cash.expected')}</dt>
              <dd className="font-numeric text-[20px] font-medium text-ink">
                {formatCurrency(expected)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-ink-secondary">{t('cash.counted')}</dt>
              <dd className="font-numeric text-ink">
                {session.counted_cash === null ? '—' : formatCurrency(session.counted_cash)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-ink-secondary">{t('cash.variance')}</dt>
              <dd
                className={
                  variance === null || Math.abs(variance) < 0.005
                    ? 'font-numeric text-ink'
                    : variance > 0
                      ? 'font-numeric font-medium text-success-text'
                      : 'font-numeric font-medium text-danger-text'
                }
              >
                {variance === null ? '—' : varianceText(variance)}
              </dd>
            </div>
          </dl>
          {session.notes ? (
            <p className="mt-4 text-[13px] text-ink-secondary">{session.notes}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('cash.salesTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          {sales.isLoading ? (
            <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
          ) : (sales.data ?? []).length === 0 ? (
            <p className="text-[13px] text-ink-secondary">{t('cash.salesEmpty')}</p>
          ) : (
            <div className="overflow-x-auto rounded-[8px] border border-line">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                  <tr>
                    <th className="px-3 py-2.5">{t('sales.receipt')}</th>
                    <th className="px-3 py-2.5">{t('sales.date')}</th>
                    <th className="px-3 py-2.5 text-right">{t('pos.total')}</th>
                    <th className="px-3 py-2.5 text-right">{t('pos.payment.change')}</th>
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
                      <td className="font-numeric px-3 py-2.5 text-right font-medium text-ink">
                        {formatCurrency(sale.total)}
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                        {formatCurrency(sale.change_total)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Link to={`/sales/${sale.id}`}>
                          <Button variant="ghost" size="sm">
                            {t('cash.view')}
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

      <Card>
        <CardHeader>
          <CardTitle>{t('cash.movementTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          {movements.isLoading ? (
            <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
          ) : (movements.data ?? []).length === 0 ? (
            <p className="text-[13px] text-ink-secondary">{t('cash.movement.empty')}</p>
          ) : (
            <div className="overflow-x-auto rounded-[8px] border border-line">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                  <tr>
                    <th className="px-3 py-2.5">{t('sales.date')}</th>
                    <th className="px-3 py-2.5">{t('cash.movement.type')}</th>
                    <th className="px-3 py-2.5">{t('cash.movement.reason')}</th>
                    <th className="px-3 py-2.5 text-right">{t('cash.movement.amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(movements.data ?? []).map((movement) => (
                    <tr key={movement.id} className="hover:bg-canvas">
                      <td className="px-3 py-2.5 text-ink-secondary">
                        {dateFormatter.format(new Date(movement.created_at))}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-ink">
                        {t(MOVEMENT_LABEL[movement.movement_type])}
                      </td>
                      <td className="px-3 py-2.5 text-ink-secondary">
                        {movement.reason ?? '—'}
                        {movement.reference_type === 'sale' && movement.reference_id ? (
                          <>
                            {' · '}
                            <Link
                              className="font-semibold text-accent-text underline"
                              to={`/sales/${movement.reference_id}`}
                            >
                              {t('cash.view')}
                            </Link>
                          </>
                        ) : null}
                      </td>
                      <td
                        className={
                          Number(movement.amount) >= 0
                            ? 'font-numeric px-3 py-2.5 text-right font-medium text-success-text'
                            : 'font-numeric px-3 py-2.5 text-right font-medium text-danger-text'
                        }
                      >
                        {Number(movement.amount) >= 0 ? '+' : ''}
                        {formatCurrency(Number(movement.amount))}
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

function varianceText(value: number): string {
  if (Math.abs(value) < 0.005) return t('cash.balanced')
  if (value > 0) return `${t('cash.over')} +${formatCurrency(value)}`
  return `${t('cash.short')} ${formatCurrency(value)}`
}
