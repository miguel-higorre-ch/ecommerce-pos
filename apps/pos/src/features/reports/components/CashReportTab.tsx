import { useEffect, useMemo, useState, type MutableRefObject } from 'react'
import { formatCurrency } from '@storeops/shared'
import alertIcon from '@/assets/icons/alert.svg'
import cashIcon from '@/assets/icons/cash.svg'
import coinIcon from '@/assets/icons/coin.svg'
import receiptIcon from '@/assets/icons/receipt.svg'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { KpiCard } from '@/components/ui/kpi-card'
import { TableSkeleton } from '@/components/ui/skeleton'
import { SESSION_STATUS_LABEL } from '@/features/cash/labels'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useCashReport } from '../queries'
import type { CashSessionStatus, CsvExportPayload } from '../types'
import { summarizeCashReport } from '../utils'
import { ReportBarChart } from './ReportBarChart'
import { FilterBar, FilterSelect } from '@/components/ui/filter-bar'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { EmptyState } from '@/components/ui/empty-state'
import { ActionButtons } from '@/components/ui/action-buttons'

interface CashReportTabProps {
  from: string
  to: string
  fromIso: string
  toIso: string
  currency: string
  timeZone: string
  exporterRef: MutableRefObject<(() => CsvExportPayload | null) | null>
}

export function CashReportTab({
  from,
  to,
  fromIso,
  toIso,
  currency,
  timeZone,
  exporterRef,
}: CashReportTabProps) {
  const cashQuery = useCashReport(fromIso, toIso, true)
  const [statusFilter, setStatusFilter] = useState<CashSessionStatus | 'ALL'>('ALL')

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat('es-BO', {
        timeZone,
        dateStyle: 'short',
        timeStyle: 'short',
      }),
    [timeZone],
  )

  const filteredSessions = useMemo(() => {
    return (cashQuery.data?.sessions ?? []).filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false
      return true
    })
  }, [cashQuery.data, statusFilter])

  const filteredMovements = useMemo(() => {
    const allowedIds = new Set(filteredSessions.map((s) => s.id))
    return (cashQuery.data?.movements ?? []).filter((m) => allowedIds.has(m.session_id))
  }, [cashQuery.data, filteredSessions])

  const summary = useMemo(
    () => summarizeCashReport(filteredSessions, filteredMovements),
    [filteredSessions, filteredMovements],
  )

  useEffect(() => {
    exporterRef.current = () => ({
      filename: `reporte-caja-${from}_${to}`,
      headers: [
        'Caja',
        'Usuario',
        'Apertura',
        'Cierre',
        'Estado',
        'Fondo Inicial',
        'Efectivo Esperado',
        'Efectivo Contado',
        'Diferencia',
      ],
      rows: filteredSessions.map((s) => [
        s.registerName,
        s.cashierLabel,
        dateFormatter.format(new Date(s.opened_at)),
        s.closed_at ? dateFormatter.format(new Date(s.closed_at)) : 'Abierta',
        s.status,
        Number(s.opening_float).toFixed(2),
        s.expected_cash !== null ? Number(s.expected_cash).toFixed(2) : '',
        s.counted_cash !== null ? Number(s.counted_cash).toFixed(2) : '',
        s.variance !== null ? Number(s.variance).toFixed(2) : '',
      ]),
    })
    return () => {
      exporterRef.current = null
    }
  }, [exporterRef, filteredSessions, from, to, dateFormatter])

  if (cashQuery.isLoading) {
    return <TableSkeleton headerLabel="REPORTE DE CAJA Y ARQUEOS" rows={5} />
  }

  if (cashQuery.error) {
    return (
      <Card className="p-4">
        <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
      </Card>
    )
  }

  const movementChartItems = [
    { label: 'Ventas en efectivo', value: summary.cashSales, tone: 'success' as const },
    { label: 'Ingresos manuales', value: summary.cashIn, tone: 'brand' as const },
    { label: 'Egresos manuales', value: summary.cashOut, tone: 'ink' as const },
    { label: 'Devoluciones', value: summary.cashRefunds, tone: 'danger' as const },
  ]

  // Column definitions for TableWrapper
  const columns = useMemo(
    () => [
      createColumn('registerName', t('cash.register'), { className: 'font-semibold text-ink', width: 'w-[160px]' }),
      createColumn('cashierLabel', t('cash.cashier'), { width: 'w-[160px]' }),
      createColumn('opened_at', t('cash.openedAt'), { width: 'w-[160px]' }),
      createColumn('status', t('cash.statusLabel'), { width: 'w-[100px]' }),
      createColumn('opening_float', t('cash.opening'), { className: 'font-numeric', align: 'right', width: 'w-[120px]' }),
      createColumn('expected_cash', t('cash.expected'), { className: 'font-numeric', align: 'right', width: 'w-[130px]' }),
      createColumn('counted_cash', t('cash.counted'), { className: 'font-numeric', align: 'right', width: 'w-[130px]' }),
      createColumn('variance', t('cash.variance'), { align: 'right', width: 'w-[120px]' }),
      createColumn('actions', '', { align: 'right', width: 'w-[80px]' }),
    ],
    [t],
  )

  const statusOptions = useMemo(
    () => [
      { value: 'ALL', label: 'Todas' },
      { value: 'OPEN', label: t('cash.status.OPEN') },
      { value: 'CLOSED', label: t('cash.status.CLOSED') },
    ],
    [t],
  )

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Sesiones en rango"
          value={summary.totalSessions}
          caption={`${summary.closedCount} cerradas · ${summary.openCount} abiertas`}
          iconSrc={cashIcon}
        />
        <KpiCard
          label="Ventas en efectivo"
          value={formatCurrency(summary.cashSales, currency)}
          caption={`Ingresos: ${formatCurrency(summary.cashIn, currency)} · Egresos: ${formatCurrency(summary.cashOut, currency)}`}
          iconSrc={coinIcon}
        />
        <KpiCard
          label="Total contado (cierres)"
          value={formatCurrency(summary.totalCounted, currency)}
          caption={`Esperado: ${formatCurrency(summary.totalExpected, currency)}`}
          iconSrc={receiptIcon}
        />
        <KpiCard
          label="Diferencia acumulada"
          value={formatCurrency(summary.totalVariance, currency)}
          caption={
            summary.totalVariance === 0
              ? 'Arqueos cuadrados'
              : summary.totalVariance > 0
                ? 'Sobrante acumulado'
                : 'Faltante acumulado'
          }
          iconSrc={alertIcon}
          tone={summary.totalVariance !== 0 ? 'alert' : 'default'}
        />
      </div>

      <ReportBarChart
        title="Flujo de efectivo del período"
        subtitle="Movimientos registrados en las sesiones filtradas"
        items={movementChartItems}
        currency={currency}
        emptyText="Sin movimientos de efectivo en el rango."
      />

      <Card className="overflow-hidden">
        <FilterBar className="border-t-0 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              value={statusFilter}
              onChange={(value) => setStatusFilter(value as CashSessionStatus | 'ALL')}
              options={statusOptions}
              className="w-[150px]"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-ink-tertiary">Sesiones y arqueos de caja</span>
            <Badge variant="neutral">{filteredSessions.length} sesiones</Badge>
          </div>
        </FilterBar>

        {cashQuery.isLoading ? (
          <TableSkeleton headerLabel="REPORTE DE CAJA Y ARQUEOS" rows={5} className="rounded-none border-0" />
        ) : cashQuery.error ? (
          <p className="p-4 text-[13px] text-danger-text">{t('catalog.error.load')}</p>
        ) : (
          <TableWrapper
            columns={columns}
            isLoading={false}
            error={cashQuery.error}
            emptyMessage={t('cash.emptySessions')}
            showRowCount
            rowCount={filteredSessions.length}
          >
            <tbody className="divide-y divide-line">
              {filteredSessions.map((session) => {
                const variance = session.variance !== null ? Number(session.variance) : null
                return (
                  <tr
                    key={session.id}
                    className={cn(
                      'transition-colors hover:bg-surface-hover',
                      variance !== null && variance !== 0 && 'bg-surface-alert-row',
                    )}
                  >
                    <td className="px-3 py-2.5 font-semibold text-ink">{session.registerName}</td>
                    <td className="px-3 py-2.5 text-ink">{session.cashierLabel}</td>
                    <td className="px-3 py-2.5 text-ink-secondary">
                      {dateFormatter.format(new Date(session.opened_at))}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant={session.status === 'OPEN' ? 'accent' : 'neutral'}>
                        {t(SESSION_STATUS_LABEL[session.status])}
                      </Badge>
                    </td>
                    <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                      {formatCurrency(Number(session.opening_float), currency)}
                    </td>
                    <td className="font-numeric px-3 py-2.5 text-right text-ink">
                      {session.expected_cash !== null
                        ? formatCurrency(Number(session.expected_cash), currency)
                        : '—'}
                    </td>
                    <td className="font-numeric px-3 py-2.5 text-right text-ink">
                      {session.counted_cash !== null
                        ? formatCurrency(Number(session.counted_cash), currency)
                        : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {variance === null ? (
                        <span className="text-ink-secondary">—</span>
                      ) : (
                        <Badge
                          variant={
                            variance === 0 ? 'success' : variance > 0 ? 'accent' : 'danger'
                          }
                        >
                          <span className="font-numeric">
                            {formatCurrency(variance, currency)}
                          </span>
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <ActionButtons view={{ href: `/cash/sessions/${session.id}` }} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </TableWrapper>
        )}

        {/* Empty state */}
        {!cashQuery.isLoading && !cashQuery.error && (!cashQuery.data || filteredSessions.length === 0) && (
          <EmptyState message={t('cash.emptySessions')} size="sm" />
        )}
      </Card>
    </div>
  )
}
