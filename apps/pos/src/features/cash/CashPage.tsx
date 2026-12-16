import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatCurrency } from '@storeops/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { TableSkeleton } from '@/components/ui/skeleton'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@/lib/i18n'
import { MOVEMENT_LABEL, SESSION_STATUS_LABEL } from './labels'
import {
  useActiveCashSession,
  useCashMovements,
  useCashSessions,
  useCloseCashSession,
  useOpenCashSession,
  useRecordCashMovement,
} from './queries'
import { cashBreakdown, expectedCash, varianceFor } from './utils'

const dateFormatter = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' })

function varianceText(value: number | null): string {
  if (value === null || Math.abs(value) < 0.005) return t('cash.balanced')
  if (value > 0) return `${t('cash.over')} +${formatCurrency(value)}`
  return `${t('cash.short')} ${formatCurrency(value)}`
}

export function CashPage() {
  const active = useActiveCashSession()
  const sessions = useCashSessions({ from: '', to: '', status: 'ALL' })
  const session = active.data ?? null
  const movements = useCashMovements(session?.id)
  const openMutation = useOpenCashSession()
  const closeMutation = useCloseCashSession(session?.id)
  const movementMutation = useRecordCashMovement(session?.id)

  const [openingFloat, setOpeningFloat] = useState('0')
  const [openNotes, setOpenNotes] = useState('')
  const [openError, setOpenError] = useState<string | null>(null)

  const [showMovement, setShowMovement] = useState(false)
  const [moveType, setMoveType] = useState<'IN' | 'OUT'>('IN')
  const [moveAmount, setMoveAmount] = useState('')
  const [moveReason, setMoveReason] = useState('')
  const [moveError, setMoveError] = useState<string | null>(null)

  const [showClose, setShowClose] = useState(false)
  const [countedCash, setCountedCash] = useState('')
  const [closeNotes, setCloseNotes] = useState('')
  const [closeError, setCloseError] = useState<string | null>(null)

  const activeMovements = movements.data ?? []
  const expected = session ? expectedCash(session.opening_float, activeMovements) : 0
  const breakdown = cashBreakdown(activeMovements)
  const countedValue = Number(countedCash)
  const variancePreview =
    countedCash.trim() === '' || Number.isNaN(countedValue)
      ? null
      : varianceFor(countedValue, expected)

  const sessionColumns = useMemo(
    () => [
      createColumn('openedAt', t('cash.openedAt'), { width: 'w-[180px]' }),
      createColumn('status', t('cash.statusLabel'), { width: 'w-[120px]' }),
      createColumn('opening', t('cash.opening'), {
        className: 'font-numeric',
        align: 'right',
        width: 'w-[120px]',
      }),
      createColumn('expected', t('cash.expected'), {
        className: 'font-numeric',
        align: 'right',
        width: 'w-[120px]',
      }),
      createColumn('counted', t('cash.counted'), {
        className: 'font-numeric',
        align: 'right',
        width: 'w-[120px]',
      }),
      createColumn('variance', t('cash.variance'), {
        className: 'font-numeric',
        align: 'right',
        width: 'w-[140px]',
      }),
      createColumn('actions', t('catalog.table.actions'), {
        align: 'right',
        width: 'w-[100px]',
      }),
    ],
    [],
  )

  const handleOpen = async () => {
    setOpenError(null)
    const value = Number(openingFloat)
    if (Number.isNaN(value) || value < 0) {
      setOpenError(t('cash.openError'))
      return
    }
    try {
      await openMutation.mutateAsync({ openingFloat: value, notes: openNotes })
      setOpeningFloat('0')
      setOpenNotes('')
    } catch (error) {
      setOpenError(error instanceof Error ? error.message : t('cash.openError'))
    }
  }

  const handleMovement = async () => {
    setMoveError(null)
    const value = Number(moveAmount)
    if (Number.isNaN(value) || value <= 0 || moveReason.trim() === '') {
      setMoveError(t('cash.actionError'))
      return
    }
    try {
      await movementMutation.mutateAsync({
        movementType: moveType,
        amount: value,
        reason: moveReason,
      })
      setMoveAmount('')
      setMoveReason('')
      setShowMovement(false)
    } catch (error) {
      setMoveError(error instanceof Error ? error.message : t('cash.actionError'))
    }
  }

  const handleClose = async () => {
    setCloseError(null)
    const value = Number(countedCash)
    if (countedCash.trim() === '' || Number.isNaN(value) || value < 0) {
      setCloseError(t('cash.actionError'))
      return
    }
    try {
      await closeMutation.mutateAsync({ countedCash: value, notes: closeNotes })
      setShowClose(false)
      setCountedCash('')
      setCloseNotes('')
    } catch (error) {
      setCloseError(error instanceof Error ? error.message : t('cash.actionError'))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="OPERACIÓN / ARQUEO"
        title={t('cash.title')}
        subtitle={t('cash.subtitle')}
      />

      {active.isLoading ? (
        <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
      ) : session ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t('cash.activeTitle')}</CardTitle>
              <span className="rounded-[5px] bg-success-bg px-2 py-1 text-[11px] font-semibold text-success-text">
                {t(SESSION_STATUS_LABEL[session.status])}
              </span>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="grid grid-cols-2 gap-3 text-[13px]">
                <div>
                  <dt className="text-[11px] text-ink-secondary">{t('cash.openedAt')}</dt>
                  <dd className="text-ink">
                    {dateFormatter.format(new Date(session.opened_at))}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-ink-secondary">{t('cash.opening')}</dt>
                  <dd className="font-numeric text-ink">{formatCurrency(session.opening_float)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-ink-secondary">{t('cash.breakdown.sales')}</dt>
                  <dd className="font-numeric text-ink">{formatCurrency(breakdown.sales)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-ink-secondary">{t('cash.breakdown.refunds')}</dt>
                  <dd className="font-numeric text-ink">{formatCurrency(breakdown.refunds)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-ink-secondary">{t('cash.breakdown.in')}</dt>
                  <dd className="font-numeric text-ink">{formatCurrency(breakdown.cashIn)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-ink-secondary">{t('cash.breakdown.out')}</dt>
                  <dd className="font-numeric text-ink">{formatCurrency(breakdown.cashOut)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-ink-secondary">{t('cash.expected')}</dt>
                  <dd className="font-numeric text-[20px] font-medium text-ink">
                    {formatCurrency(expected)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowMovement((value) => !value)
                    setShowClose(false)
                  }}
                >
                  {t('cash.movement.add')}
                </Button>
                <Button
                  onClick={() => {
                    setCountedCash(expected.toFixed(2))
                    setShowClose((value) => !value)
                    setShowMovement(false)
                  }}
                >
                  {t('cash.close.title')}
                </Button>
                <Link to={`/cash/sessions/${session.id}`}>
                  <Button variant="ghost">{t('cash.view')}</Button>
                </Link>
              </div>

              {showMovement ? (
                <div className="space-y-3 rounded-[8px] border border-line bg-canvas p-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="move-type">{t('cash.movement.type')}</Label>
                      <Select
                        id="move-type"
                        value={moveType}
                        onChange={(event) => setMoveType(event.target.value as 'IN' | 'OUT')}
                      >
                        <option value="IN">{t('cash.movement.IN')}</option>
                        <option value="OUT">{t('cash.movement.OUT')}</option>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="move-amount">{t('cash.movement.amount')}</Label>
                      <Input
                        id="move-amount"
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={moveAmount}
                        onChange={(event) => setMoveAmount(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="move-reason">{t('cash.movement.reason')}</Label>
                      <Input
                        id="move-reason"
                        value={moveReason}
                        onChange={(event) => setMoveReason(event.target.value)}
                      />
                    </div>
                  </div>
                  {moveError ? (
                    <p className="text-[12px] font-medium text-danger-text">{moveError}</p>
                  ) : null}
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setShowMovement(false)}>
                      {t('common.cancel')}
                    </Button>
                    <Button
                      onClick={() => void handleMovement()}
                      disabled={movementMutation.isPending}
                    >
                      {t('cash.movement.submit')}
                    </Button>
                  </div>
                </div>
              ) : null}

              {showClose ? (
                <div className="space-y-3 rounded-[8px] border border-line bg-canvas p-3">
                  <p className="text-[12px] text-ink-secondary">{t('cash.close.hint')}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="counted-cash">{t('cash.close.counted')}</Label>
                      <Input
                        id="counted-cash"
                        className="font-numeric"
                        type="number"
                        step="0.01"
                        min="0"
                        value={countedCash}
                        onChange={(event) => setCountedCash(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('cash.close.variancePreview')}</Label>
                      <p
                        className={
                          variancePreview === null || Math.abs(variancePreview) < 0.005
                            ? 'font-numeric py-2 text-[13px] font-medium text-ink'
                            : variancePreview > 0
                              ? 'font-numeric py-2 text-[13px] font-medium text-success-text'
                              : 'font-numeric py-2 text-[13px] font-medium text-danger-text'
                        }
                      >
                        {varianceText(variancePreview)}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="close-notes">{t('cash.close.notes')}</Label>
                    <Textarea
                      id="close-notes"
                      value={closeNotes}
                      onChange={(event) => setCloseNotes(event.target.value)}
                    />
                  </div>
                  {closeError ? (
                    <p className="text-[12px] font-medium text-danger-text">{closeError}</p>
                  ) : null}
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setShowClose(false)}>
                      {t('common.cancel')}
                    </Button>
                    <Button onClick={() => void handleClose()} disabled={closeMutation.isPending}>
                      {t('cash.close.submit')}
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('cash.movementTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              {movements.isLoading ? (
                <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
              ) : activeMovements.length === 0 ? (
                <p className="text-[13px] text-ink-secondary">{t('cash.movement.empty')}</p>
              ) : (
                <ul className="space-y-2.5 text-[13px]">
                  {activeMovements.map((movement) => (
                    <li key={movement.id} className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-ink">
                          {t(MOVEMENT_LABEL[movement.movement_type])}
                        </p>
                        <p className="text-[11px] text-ink-secondary">
                          {movement.reason ?? '—'} ·{' '}
                          {dateFormatter.format(new Date(movement.created_at))}
                        </p>
                        {movement.reference_type === 'sale' && movement.reference_id ? (
                          <Link
                            className="text-[11px] font-semibold text-accent-text underline"
                            to={`/sales/${movement.reference_id}`}
                          >
                            {t('cash.view')}
                          </Link>
                        ) : null}
                      </div>
                      <span
                        className={
                          Number(movement.amount) >= 0
                            ? 'font-numeric font-medium text-success-text'
                            : 'font-numeric font-medium text-danger-text'
                        }
                      >
                        {Number(movement.amount) >= 0 ? '+' : ''}
                        {formatCurrency(Number(movement.amount))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>{t('cash.openTitle')}</CardTitle>
            <p className="text-[12px] text-ink-secondary">{t('cash.noActive')}</p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="opening-float">{t('cash.openFloat')}</Label>
              <Input
                id="opening-float"
                className="font-numeric"
                type="number"
                step="0.01"
                min="0"
                value={openingFloat}
                onChange={(event) => setOpeningFloat(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="open-notes">{t('cash.openNotes')}</Label>
              <Textarea
                id="open-notes"
                value={openNotes}
                onChange={(event) => setOpenNotes(event.target.value)}
              />
            </div>
            {openError ? (
              <p className="text-[12px] font-medium text-danger-text">{openError}</p>
            ) : null}
            <Button
              className="w-full"
              onClick={() => void handleOpen()}
              disabled={openMutation.isPending}
            >
              {t('cash.openSubmit')}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>{t('cash.recent')}</CardTitle>
        </CardHeader>
        <CardContent>
          {sessions.isLoading ? (
            <TableSkeleton
              headerLabel="SESIONES DE CAJA"
              rows={4}
              className="rounded-none border-0"
            />
          ) : sessions.error ? (
            <p className="text-[13px] text-danger-text">{t('cash.actionError')}</p>
          ) : (sessions.data ?? []).length === 0 ? (
            <EmptyState message={t('cash.emptySessions')} size="sm" />
          ) : (
            <TableWrapper
              columns={sessionColumns}
              showRowCount
              rowCount={sessions.data?.length ?? 0}
            >
              <tbody className="divide-y divide-line">
                {(sessions.data ?? []).map((row) => (
                  <tr key={row.id} className="transition-colors hover:bg-surface-hover">
                    <td className="px-3 py-2.5 text-ink-secondary">
                      {dateFormatter.format(new Date(row.opened_at))}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={
                          row.status === 'OPEN'
                            ? 'rounded-[5px] bg-success-bg px-2 py-1 text-[11px] font-semibold text-success-text'
                            : 'rounded-[5px] bg-surface-muted px-2 py-1 text-[11px] font-semibold text-ink-tertiary'
                        }
                      >
                        {t(SESSION_STATUS_LABEL[row.status])}
                      </span>
                    </td>
                    <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                      {formatCurrency(row.opening_float)}
                    </td>
                    <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                      {row.expected_cash === null ? '—' : formatCurrency(row.expected_cash)}
                    </td>
                    <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                      {row.counted_cash === null ? '—' : formatCurrency(row.counted_cash)}
                    </td>
                    <td className="font-numeric px-3 py-2.5 text-right font-medium text-ink">
                      {varianceText(row.variance)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Link to={`/cash/sessions/${row.id}`}>
                        <Button variant="ghost" size="sm">
                          {t('cash.view')}
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrapper>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
