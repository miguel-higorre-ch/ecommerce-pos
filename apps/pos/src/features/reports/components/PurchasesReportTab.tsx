import { useEffect, useMemo, useState, type MutableRefObject } from 'react'
import { Link } from 'react-router-dom'
import { formatCurrency } from '@storeops/shared'
import coinIcon from '@/assets/icons/coin.svg'
import receiptIcon from '@/assets/icons/receipt.svg'
import truckIcon from '@/assets/icons/truck.svg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { KpiCard } from '@/components/ui/kpi-card'
import { TableSkeleton } from '@/components/ui/skeleton'
import { PURCHASE_STATUS_LABEL } from '@/features/purchasing/labels'
import { t } from '@/lib/i18n'
import { usePurchasesReport } from '../queries'
import type { CsvExportPayload, PoStatus } from '../types'
import { summarizePurchasesReport } from '../utils'
import { ReportBarChart } from './ReportBarChart'
import { FilterBar, FilterSelect } from '@/components/ui/filter-bar'
import { TableWrapper, createColumn } from '@/components/ui/table-wrapper'
import { EmptyState } from '@/components/ui/empty-state'
import { ActionButtons } from '@/components/ui/action-buttons'

interface PurchasesReportTabProps {
  from: string
  to: string
  fromIso: string
  toIso: string
  currency: string
  timeZone: string
  includeCosts: boolean
  exporterRef: MutableRefObject<(() => CsvExportPayload | null) | null>
}

export function PurchasesReportTab({
  from,
  to,
  fromIso,
  toIso,
  currency,
  timeZone,
  includeCosts,
  exporterRef,
}: PurchasesReportTabProps) {
  const purchasesQuery = usePurchasesReport(fromIso, toIso, true)
  const [view, setView] = useState<'receipts' | 'orders'>('receipts')
  const [supplierFilter, setSupplierFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState<PoStatus | 'ALL'>('ALL')
  const [invoiceFilter, setInvoiceFilter] = useState<'ALL' | 'CON_FACTURA' | 'SIN_FACTURA'>('ALL')

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat('es-BO', {
        timeZone,
        dateStyle: 'short',
        timeStyle: 'short',
      }),
    [timeZone],
  )

  const filteredOrders = useMemo(() => {
    return (purchasesQuery.data?.orders ?? []).filter((order) => {
      if (supplierFilter !== 'ALL' && order.supplier_id !== supplierFilter) return false
      if (statusFilter !== 'ALL' && order.status !== statusFilter) return false
      return true
    })
  }, [purchasesQuery.data, supplierFilter, statusFilter])

  const filteredReceipts = useMemo(() => {
    return (purchasesQuery.data?.receipts ?? []).filter((receipt) => {
      if (supplierFilter !== 'ALL' && receipt.supplier_id !== supplierFilter) return false
      if (invoiceFilter === 'CON_FACTURA' && !receipt.con_factura) return false
      if (invoiceFilter === 'SIN_FACTURA' && receipt.con_factura) return false
      return true
    })
  }, [purchasesQuery.data, supplierFilter, invoiceFilter])

  const summary = useMemo(
    () => summarizePurchasesReport(filteredOrders, filteredReceipts),
    [filteredOrders, filteredReceipts],
  )

  useEffect(() => {
    exporterRef.current = () => {
      if (view === 'receipts') {
        return {
          filename: `reporte-recepciones-compras-${from}_${to}`,
          headers: includeCosts
            ? [
                'Recepción',
                'Orden',
                'Fecha',
                'Proveedor',
                'Con Factura',
                'Nro Factura Proveedor',
                'Monto Neto',
                'Monto IVA',
                'Costo Total',
              ]
            : ['Recepción', 'Orden', 'Fecha', 'Proveedor', 'Con Factura', 'Nro Factura Proveedor'],
          rows: filteredReceipts.map((r) =>
            includeCosts
              ? [
                  r.receipt_number,
                  r.orderNumber,
                  dateFormatter.format(new Date(r.received_at)),
                  r.supplierName,
                  r.con_factura ? 'Sí' : 'No',
                  r.supplier_invoice_number ?? r.supplier_reference ?? '',
                  Number(r.monto_neto).toFixed(2),
                  Number(r.monto_iva).toFixed(2),
                  Number(r.total_cost).toFixed(2),
                ]
              : [
                  r.receipt_number,
                  r.orderNumber,
                  dateFormatter.format(new Date(r.received_at)),
                  r.supplierName,
                  r.con_factura ? 'Sí' : 'No',
                  r.supplier_invoice_number ?? r.supplier_reference ?? '',
                ],
          ),
        }
      }

      return {
        filename: `reporte-ordenes-compra-${from}_${to}`,
        headers: includeCosts
          ? ['Orden', 'Fecha', 'Proveedor', 'Estado', 'Referencia', 'Total']
          : ['Orden', 'Fecha', 'Proveedor', 'Estado', 'Referencia'],
        rows: filteredOrders.map((o) =>
          includeCosts
            ? [
                o.order_number,
                dateFormatter.format(new Date(o.created_at)),
                o.supplierName,
                o.status,
                o.supplier_reference ?? '',
                Number(o.total).toFixed(2),
              ]
            : [
                o.order_number,
                dateFormatter.format(new Date(o.created_at)),
                o.supplierName,
                o.status,
                o.supplier_reference ?? '',
              ],
        ),
      }
    }
    return () => {
      exporterRef.current = null
    }
  }, [exporterRef, view, filteredReceipts, filteredOrders, from, to, includeCosts, dateFormatter])

  if (purchasesQuery.isLoading) {
    return <TableSkeleton headerLabel="REPORTE DE COMPRAS" rows={5} />
  }

  if (purchasesQuery.error) {
    return (
      <Card className="p-4">
        <p className="text-[13px] text-danger-text">{t('purchases.error.load')}</p>
      </Card>
    )
  }

  const supplierChart = summary.supplierBreakdown.slice(0, 6).map((s) => ({
    label: s.label,
    value: s.value,
    tone: 'ink' as const,
  }))

  // Column definitions for receipts view
  const receiptColumns = useMemo(
    () => {
      const baseColumns = [
        createColumn('receipt_number', t('purchases.receiptNumber'), { className: 'font-numeric font-semibold text-ink', width: 'w-[140px]' }),
        createColumn('orderNumber', t('purchases.orderNumber'), { width: 'w-[140px]' }),
        createColumn('received_at', t('purchases.receiptDate'), { width: 'w-[160px]' }),
        createColumn('supplierName', t('purchases.supplier'), { width: 'w-[180px]' }),
        createColumn('comprobante', 'Comprobante', { width: 'w-[160px]' }),
      ]

      if (includeCosts) {
        return [
          ...baseColumns,
          createColumn('monto_neto', t('reports.fiscal.neto'), { className: 'font-numeric', align: 'right', width: 'w-[120px]' }),
          createColumn('monto_iva', t('reports.fiscal.iva'), { className: 'font-numeric', align: 'right', width: 'w-[120px]' }),
          createColumn('total_cost', t('purchases.receiptTotal'), { className: 'font-numeric font-semibold', align: 'right', width: 'w-[130px]' }),
        ]
      }

      return baseColumns
    },
    [includeCosts, t],
  )

  // Column definitions for orders view
  const orderColumns = useMemo(
    () => {
      const baseColumns = [
        createColumn('order_number', t('purchases.orderNumber'), { className: 'font-numeric font-semibold', width: 'w-[140px]' }),
        createColumn('created_at', t('purchases.date'), { width: 'w-[160px]' }),
        createColumn('supplierName', t('purchases.supplier'), { width: 'w-[180px]' }),
        createColumn('status', t('purchases.status'), { width: 'w-[130px]' }),
        createColumn('supplier_reference', t('purchases.reference'), { width: 'w-[160px]' }),
      ]

      if (includeCosts) {
        return [
          ...baseColumns,
          createColumn('total', t('purchases.total'), { className: 'font-numeric font-semibold', align: 'right', width: 'w-[130px]' }),
        ]
      }

      return baseColumns
    },
    [includeCosts, t],
  )

  const supplierOptions = useMemo(
    () => [
      { value: 'ALL', label: t('purchases.allSuppliers') },
      ...(purchasesQuery.data?.suppliers ?? []).map((sup) => ({ value: sup.id, label: sup.name })),
    ],
    [purchasesQuery.data, t],
  )

  const invoiceOptions = useMemo(
    () => [
      { value: 'ALL', label: 'Todas (c/ y s/ factura)' },
      { value: 'CON_FACTURA', label: 'Solo con factura' },
      { value: 'SIN_FACTURA', label: 'Solo sin factura' },
    ],
    [],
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

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Recepciones registradas"
          value={summary.receiptsCount}
          caption={`${summary.withInvoiceCount} c/factura · ${summary.withoutInvoiceCount} s/factura`}
          iconSrc={truckIcon}
        />
        <KpiCard
          label="Órdenes de compra"
          value={summary.activeOrdersCount}
          caption={`${summary.cancelledOrdersCount} canceladas en el rango`}
          iconSrc={receiptIcon}
        />
        {includeCosts ? (
          <>
            <KpiCard
              label="Total recibido (costo)"
              value={formatCurrency(summary.totalReceivedCost, currency)}
              caption={`Órdenes activas: ${formatCurrency(summary.totalOrderedActive, currency)}`}
              iconSrc={coinIcon}
            />
            <KpiCard
              label="Crédito fiscal IVA compras"
              value={formatCurrency(summary.totalIva, currency)}
              caption={`Neto c/factura: ${formatCurrency(summary.totalNeto, currency)}`}
              iconSrc={receiptIcon}
            />
          </>
        ) : null}
      </div>

      {includeCosts ? (
        <ReportBarChart
          title="Compras recibidas por proveedor"
          subtitle="Basado en recepciones de mercadería del período"
          items={supplierChart}
          currency={currency}
          emptyText="Sin recepciones en el rango seleccionado."
        />
      ) : null}

      <Card className="overflow-hidden">
        <FilterBar className="border-t-0 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={view === 'receipts' ? 'secondary' : 'outline'}
              onClick={() => setView('receipts')}
            >
              Recepciones ({filteredReceipts.length})
            </Button>
            <Button
              size="sm"
              variant={view === 'orders' ? 'secondary' : 'outline'}
              onClick={() => setView('orders')}
            >
              Órdenes de compra ({filteredOrders.length})
            </Button>
            <FilterSelect
              value={supplierFilter}
              onChange={setSupplierFilter}
              options={supplierOptions}
              className="w-[180px]"
            />
            {view === 'receipts' ? (
              <FilterSelect
                value={invoiceFilter}
                onChange={(value) => setInvoiceFilter(value as 'ALL' | 'CON_FACTURA' | 'SIN_FACTURA')}
                options={invoiceOptions}
                className="w-[160px]"
              />
            ) : (
              <FilterSelect
                value={statusFilter}
                onChange={(value) => setStatusFilter(value as PoStatus | 'ALL')}
                options={statusOptions}
                className="w-[145px]"
              />
            )}
          </div>
        </FilterBar>

        {purchasesQuery.isLoading ? (
          <TableSkeleton headerLabel="REPORTE DE COMPRAS" rows={5} className="rounded-none border-0" />
        ) : purchasesQuery.error ? (
          <p className="p-4 text-[13px] text-danger-text">{t('purchases.error.load')}</p>
        ) : view === 'receipts' ? (
          <TableWrapper
            columns={receiptColumns}
            isLoading={false}
            error={purchasesQuery.error}
            emptyMessage={t('purchases.noReceipts')}
            showRowCount
            rowCount={filteredReceipts.length}
          >
            <tbody className="divide-y divide-line">
              {filteredReceipts.map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-surface-hover">
                  <td className="font-numeric px-3 py-2.5 font-semibold text-ink">{r.receipt_number}</td>
                  <td className="font-numeric px-3 py-2.5">
                    <Link
                      className="text-accent-text hover:underline"
                      to={`/purchases/${r.purchase_order_id}`}
                    >
                      {r.orderNumber}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-ink-secondary">
                    {dateFormatter.format(new Date(r.received_at))}
                  </td>
                  <td className="px-3 py-2.5 text-ink">{r.supplierName}</td>
                  <td className="px-3 py-2.5">
                    <Badge variant={r.con_factura ? 'accent' : 'neutral'}>
                      {r.con_factura
                        ? `Factura ${r.supplier_invoice_number ?? r.supplier_reference ?? ''}`.trim()
                        : 'Sin factura'}
                    </Badge>
                  </td>
                  {includeCosts ? (
                    <>
                      <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                        {formatCurrency(Number(r.monto_neto), currency)}
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right text-ink-secondary">
                        {formatCurrency(Number(r.monto_iva), currency)}
                      </td>
                      <td className="font-numeric px-3 py-2.5 text-right font-semibold text-ink">
                        {formatCurrency(Number(r.total_cost), currency)}
                      </td>
                    </>
                  ) : null}
                  <td className="px-3 py-2.5 text-right">
                    <ActionButtons view={{ href: `/purchases/${r.purchase_order_id}` }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        ) : (
          <TableWrapper
            columns={orderColumns}
            isLoading={false}
            error={purchasesQuery.error}
            emptyMessage={t('purchases.empty')}
            showRowCount
            rowCount={filteredOrders.length}
          >
            <tbody className="divide-y divide-line">
              {filteredOrders.map((o) => (
                <tr key={o.id} className="transition-colors hover:bg-surface-hover">
                  <td className="font-numeric px-3 py-2.5 font-semibold">
                    <Link className="text-accent-text hover:underline" to={`/purchases/${o.id}`}>
                      {o.order_number}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-ink-secondary">
                    {dateFormatter.format(new Date(o.created_at))}
                  </td>
                  <td className="px-3 py-2.5 text-ink">{o.supplierName}</td>
                  <td className="px-3 py-2.5">
                    <Badge
                      variant={
                        o.status === 'RECEIVED'
                          ? 'success'
                          : o.status === 'CANCELLED'
                            ? 'danger'
                            : o.status === 'PARTIAL'
                              ? 'accent'
                              : 'neutral'
                      }
                    >
                      {t(PURCHASE_STATUS_LABEL[o.status])}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-ink-secondary">
                    {o.supplier_reference ?? '—'}
                  </td>
                  {includeCosts ? (
                    <td className="font-numeric px-3 py-2.5 text-right font-semibold text-ink">
                      {formatCurrency(Number(o.total), currency)}
                    </td>
                  ) : null}
                  <td className="px-3 py-2.5 text-right">
                    <ActionButtons view={{ href: `/purchases/${o.id}` }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        )}

        {/* Empty state for receipts view */}
        {!purchasesQuery.isLoading && !purchasesQuery.error && view === 'receipts' && filteredReceipts.length === 0 && (
          <EmptyState message={t('purchases.noReceipts')} size="sm" />
        )}

        {/* Empty state for orders view */}
        {!purchasesQuery.isLoading && !purchasesQuery.error && view === 'orders' && filteredOrders.length === 0 && (
          <EmptyState message={t('purchases.empty')} size="sm" />
        )}
      </Card>
    </div>
  )
}
