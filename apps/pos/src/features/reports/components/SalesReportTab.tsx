import { useEffect, useMemo, useState, type MutableRefObject } from 'react'
import { Link } from 'react-router-dom'
import { formatCurrency } from '@storeops/shared'
import alertIcon from '@/assets/icons/alert.svg'
import coinIcon from '@/assets/icons/coin.svg'
import receiptCardIcon from '@/assets/icons/receipt-card.svg'
import receiptIcon from '@/assets/icons/receipt.svg'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { KpiCard } from '@/components/ui/kpi-card'
import { TableSkeleton } from '@/components/ui/skeleton'
import { PAYMENT_LABEL, SALE_STATUS_LABEL } from '@/features/sales/labels'
import { t } from '@/lib/i18n'
import { useSalesReport } from '../queries'
import type {
  ComprobanteType,
  CsvExportPayload,
  PaymentMethod,
  SaleStatus,
} from '../types'
import { summarizeSalesReport } from '../utils'
import { ReportBarChart } from './ReportBarChart'
import { FilterBar, SearchInput, FilterSelect } from '@/components/ui/filter-bar'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { EmptyState } from '@/components/ui/empty-state'
import { ActionButtons } from '@/components/ui/action-buttons'

interface SalesReportTabProps {
  from: string
  to: string
  fromIso: string
  toIso: string
  currency: string
  timeZone: string
  exporterRef: MutableRefObject<(() => CsvExportPayload | null) | null>
}

export function SalesReportTab({
  from,
  to,
  fromIso,
  toIso,
  currency,
  timeZone,
  exporterRef,
}: SalesReportTabProps) {
  const salesQuery = useSalesReport(fromIso, toIso, true)
  const [statusFilter, setStatusFilter] = useState<SaleStatus | 'ALL'>('ALL')
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | 'ALL'>('ALL')
  const [comprobanteFilter, setComprobanteFilter] = useState<ComprobanteType | 'ALL'>('ALL')
  const [cashierFilter, setCashierFilter] = useState<string>('ALL')
  const [search, setSearch] = useState('')

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat('es-BO', {
        timeZone,
        dateStyle: 'short',
        timeStyle: 'short',
      }),
    [timeZone],
  )

  const cashiers = useMemo(() => {
    const map = new Map<string, string>()
    for (const sale of salesQuery.data ?? []) {
      map.set(sale.cashier_id, sale.cashierLabel)
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }))
  }, [salesQuery.data])

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (salesQuery.data ?? []).filter((sale) => {
      if (statusFilter !== 'ALL' && sale.status !== statusFilter) return false
      if (comprobanteFilter !== 'ALL' && sale.tipo_comprobante !== comprobanteFilter) return false
      if (cashierFilter !== 'ALL' && sale.cashier_id !== cashierFilter) return false
      if (
        methodFilter !== 'ALL' &&
        !sale.payments.some((payment) => payment.method === methodFilter)
      ) {
        return false
      }
      if (q) {
        const haystack = [
          sale.receipt_number,
          sale.cashierLabel,
          sale.customer_name ?? '',
          sale.customer_doc_number ?? '',
        ]
        if (!haystack.some((v) => v.toLowerCase().includes(q))) return false
      }
      return true
    })
  }, [salesQuery.data, statusFilter, comprobanteFilter, cashierFilter, methodFilter, search])

  const summary = useMemo(
    () => summarizeSalesReport(filteredSales, timeZone),
    [filteredSales, timeZone],
  )

  useEffect(() => {
    exporterRef.current = () => ({
      filename: `reporte-ventas-${from}_${to}`,
      headers: [
        'Recibo',
        'Fecha',
        'Cajero',
        'Tipo Comprobante',
        'Estado',
        'Metodos Pago',
        'Subtotal',
        'Descuento',
        'Total',
        'Monto Neto',
        'Monto IVA',
        'Monto Total Fiscal',
      ],
      rows: filteredSales.map((sale) => [
        sale.receipt_number,
        dateFormatter.format(new Date(sale.created_at)),
        sale.cashierLabel,
        sale.tipo_comprobante,
        sale.status,
        sale.payments.map((p) => t(PAYMENT_LABEL[p.method])).join(' + '),
        Number(sale.subtotal).toFixed(2),
        Number(sale.discount_total).toFixed(2),
        Number(sale.total).toFixed(2),
        Number(sale.monto_neto).toFixed(2),
        Number(sale.monto_iva).toFixed(2),
        Number(sale.monto_total).toFixed(2),
      ]),
    })
    return () => {
      exporterRef.current = null
    }
  }, [exporterRef, filteredSales, from, to, dateFormatter])

  const paymentChartItems = (['CASH', 'QR', 'CARD', 'TRANSFER'] as PaymentMethod[]).map(
    (method) => ({
      label: t(PAYMENT_LABEL[method]),
      value: summary.byPaymentMethod[method],
      tone: method === 'CASH' ? ('brand' as const) : ('ink' as const),
    }),
  )

  const dailyChartItems = summary.dailySeries.slice(-10).map((day) => ({
    label: day.label,
    secondaryLabel: `${day.count} vta${day.count === 1 ? '' : 's'}`,
    value: day.total,
    tone: 'success' as const,
  }))

  // Column definitions for TableWrapper
  const columns = useMemo(
    () => [
      createColumn('receipt_number', t('sales.receipt'), { className: 'font-numeric font-semibold text-ink', width: 'w-[140px]' }),
      createColumn('date', t('sales.date'), { width: 'w-[160px]' }),
      createColumn('cashierLabel', t('sales.cashier'), { width: 'w-[140px]' }),
      createColumn('tipo_comprobante', t('reports.sales.comprobante'), { width: 'w-[130px]' }),
      createColumn('payments', t('pos.payment.method'), { width: 'w-[140px]' }),
      createColumn('status', t('sales.status'), { width: 'w-[100px]' }),
      createColumn('monto_neto', t('reports.fiscal.neto'), { className: 'font-numeric', align: 'right', width: 'w-[120px]' }),
      createColumn('monto_iva', t('reports.fiscal.iva'), { className: 'font-numeric', align: 'right', width: 'w-[120px]' }),
      createColumn('total', t('pos.total'), { className: 'font-numeric font-semibold', align: 'right', width: 'w-[120px]' }),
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

  const methodOptions = useMemo(
    () => [
      { value: 'ALL', label: 'Todos los métodos' },
      { value: 'CASH', label: t('sales.method.CASH') },
      { value: 'QR', label: t('sales.method.QR') },
      { value: 'CARD', label: t('sales.method.CARD') },
      { value: 'TRANSFER', label: t('sales.method.TRANSFER') },
    ],
    [t],
  )

  const comprobanteOptions = useMemo(
    () => [
      { value: 'ALL', label: 'Todos comprobantes' },
      { value: 'NOTA_VENTA_INTERNA', label: 'Nota interna' },
      { value: 'FACTURA_SIAT', label: 'Factura SIAT' },
    ],
    [t],
  )

  const cashierOptions = useMemo(
    () => [
      { value: 'ALL', label: 'Todos cajeros' },
      ...cashiers.map((c) => ({ value: c.id, label: c.label })),
    ],
    [cashiers],
  )

  if (salesQuery.isLoading) {
    return <TableSkeleton headerLabel="REPORTE DE VENTAS" rows={6} />
  }

  if (salesQuery.error) {
    return (
      <Card className="p-4">
        <p className="text-[13px] text-danger-text">{t('catalog.error.load')}</p>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={t('reports.sales.kpiTotal')}
          value={formatCurrency(summary.totalSales, currency)}
          caption={`${summary.completedCount} ventas completadas`}
          iconSrc={coinIcon}
        />
        <KpiCard
          label={t('reports.sales.kpiAvgTicket')}
          value={formatCurrency(summary.averageTicket, currency)}
          caption={`Descuentos: ${formatCurrency(summary.totalDiscount, currency)}`}
          iconSrc={receiptCardIcon}
        />
        <KpiCard
          label={t('reports.sales.kpiFiscal')}
          value={formatCurrency(summary.totalIva, currency)}
          caption={`Neto: ${formatCurrency(summary.totalNeto, currency)} · SIAT: ${summary.byComprobante.FACTURA_SIAT.count} / Int: ${summary.byComprobante.NOTA_VENTA_INTERNA.count}`}
          iconSrc={receiptIcon}
        />
        <KpiCard
          label={t('reports.sales.kpiVoided')}
          value={summary.voidedCount}
          caption="Excluidas de ingresos totales"
          iconSrc={alertIcon}
          tone={summary.voidedCount > 0 ? 'alert' : 'default'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportBarChart
          title={t('reports.sales.byMethodTitle')}
          subtitle={t('reports.sales.byMethodSubtitle')}
          items={paymentChartItems}
          currency={currency}
        />
        <ReportBarChart
          title={t('reports.sales.dailyTitle')}
          subtitle={t('reports.sales.dailySubtitle')}
          items={dailyChartItems}
          currency={currency}
          emptyText={t('reports.sales.empty')}
        />
      </div>

      <Card className="overflow-hidden">
        <FilterBar className="border-t-0 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              placeholder={t('reports.sales.search')}
              value={search}
              onChange={setSearch}
              className="flex-1 min-w-[190px]"
            />
            <FilterSelect
              value={statusFilter}
              onChange={(value) => setStatusFilter(value as SaleStatus | 'ALL')}
              options={statusOptions}
              className="w-[135px]"
            />
            <FilterSelect
              value={methodFilter}
              onChange={(value) => setMethodFilter(value as PaymentMethod | 'ALL')}
              options={methodOptions}
              className="w-[155px]"
            />
            <FilterSelect
              value={comprobanteFilter}
              onChange={(value) => setComprobanteFilter(value as ComprobanteType | 'ALL')}
              options={comprobanteOptions}
              className="w-[170px]"
            />
            {cashiers.length > 1 && (
              <FilterSelect
                value={cashierFilter}
                onChange={(value) => setCashierFilter(value)}
                options={cashierOptions}
                className="w-[150px]"
              />
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-ink-tertiary">{t('reports.sales.tableTitle')}</span>
            <Badge variant="neutral">{filteredSales.length} registros</Badge>
          </div>
        </FilterBar>

        {salesQuery.isLoading ? (
          <TableSkeleton headerLabel={t('reports.sales.tableTitle')} rows={6} className="rounded-none border-0" />
        ) : salesQuery.error ? (
          <p className="p-4 text-[13px] text-danger-text">{t('catalog.error.load')}</p>
        ) : (
          <TableWrapper
            columns={columns}
            isLoading={false}
            error={salesQuery.error}
            emptyMessage={t('reports.sales.empty')}
            showRowCount
            rowCount={filteredSales.length}
          >
            <tbody className="divide-y divide-line">
              {filteredSales.map((sale) => (
                <tr key={sale.id} className="transition-colors hover:bg-surface-hover">
                  <td className="font-numeric px-3 py-2.5 font-semibold text-ink">
                    <Link
                      className="text-accent-text hover:underline"
                      to={`/sales/${sale.id}`}
                    >
                      {sale.receipt_number}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-ink-secondary">
                    {dateFormatter.format(new Date(sale.created_at))}
                  </td>
                  <td className="px-3 py-2.5 text-ink">{sale.cashierLabel}</td>
                  <td className="px-3 py-2.5">
                    <Badge
                      variant={sale.tipo_comprobante === 'FACTURA_SIAT' ? 'accent' : 'neutral'}
                    >
                      {sale.tipo_comprobante === 'FACTURA_SIAT'
                        ? 'Factura SIAT'
                        : 'Nota interna'}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-ink-secondary">
                    {sale.payments.length > 0
                      ? sale.payments.map((p) => t(PAYMENT_LABEL[p.method])).join(', ')
                      : '—'}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge variant={sale.status === 'COMPLETED' ? 'success' : 'danger'}>
                      {t(SALE_STATUS_LABEL[sale.status])}
                    </Badge>
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                    {formatCurrency(Number(sale.monto_neto), currency)}
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                    {formatCurrency(Number(sale.monto_iva), currency)}
                  </td>
                  <td className="font-numeric px-3 py-2.5 text-right font-semibold text-ink">
                    {formatCurrency(Number(sale.total), currency)}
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
        {!salesQuery.isLoading && !salesQuery.error && (!salesQuery.data || filteredSales.length === 0) && (
          <EmptyState message={t('reports.sales.empty')} size="sm" />
        )}
      </Card>
    </div>
  )
}
