import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { can, formatCurrency, formatQuantity } from '@storeops/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { useAuth } from '@/features/auth/AuthProvider'
import { t } from '@/lib/i18n'
import { PURCHASE_STATUS_BADGE, PURCHASE_STATUS_LABEL } from './labels'
import {
  useCancelPurchaseOrder,
  useGoodsReceiptItems,
  useGoodsReceipts,
  usePurchaseOrder,
  usePurchaseOrderItems,
  useSubmitPurchaseOrder,
} from './queries'

export function PurchaseOrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { role } = useAuth()
  const orderQuery = usePurchaseOrder(id)
  const itemsQuery = usePurchaseOrderItems(id)
  const receiptsQuery = useGoodsReceipts(id)
  const submitOrder = useSubmitPurchaseOrder(id)
  const cancelOrder = useCancelPurchaseOrder(id)
  const [actionError, setActionError] = useState<string | null>(null)
  const [showCancelForm, setShowCancelForm] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [expandedReceiptId, setExpandedReceiptId] = useState<string | null>(null)
  const canWrite = can(role, 'purchases.write')
  const canReceive = can(role, 'purchases.receive')

  const order = orderQuery.data
  const items = itemsQuery.data
  const receipts = receiptsQuery.data

  // Load receipt items if there are receipts
  const receiptIds = receipts?.map((r) => r.id) ?? []
  const receiptItemsQuery = useGoodsReceiptItems(id, receiptIds)
  const receiptItems = receiptItemsQuery.data

  // Compute received quantities per item
  const receivedQuantities: Record<string, number> = {}
  if (receiptItems) {
    for (const item of receiptItems) {
      receivedQuantities[item.purchase_order_item_id] = (receivedQuantities[item.purchase_order_item_id] ?? 0) + Number(item.quantity_received)
    }
  }

  if (orderQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
  }

  if (!order) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('purchases.notFound')}</p>
        <Link to="/purchases">
          <Button variant="outline">{t('purchases.back')}</Button>
        </Link>
      </div>
    )
  }

  const handleSubmitOrder = async () => {
    setActionError(null)
    try {
      await submitOrder.mutateAsync()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('purchases.error.action'))
    }
  }

  const handleConfirmCancel = async () => {
    const trimmed = cancelReason.trim()
    if (!trimmed) {
      setActionError(t('purchases.cancelReasonRequired'))
      return
    }
    setActionError(null)
    try {
      await cancelOrder.mutateAsync(trimmed)
      setShowCancelForm(false)
      setCancelReason('')
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('purchases.error.action'))
    }
  }

  const orderTotal = Number(order.total ?? 0) || (items ?? []).reduce((sum, item) => sum + Number(item.quantity_ordered) * Number(item.unit_cost), 0)

  // Determine available actions based on status
  const isDraft = order.status === 'DRAFT'
  const isSubmitted = order.status === 'SUBMITTED'
  const isPartial = order.status === 'PARTIAL'
  const canEdit = canWrite && isDraft
  const canSubmit = canWrite && isDraft
  const canCancel = canWrite && (isDraft || isSubmitted || isPartial)
  const canReceiveGoods = canReceive && (isSubmitted || isPartial)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="COMPRAS / DETALLE"
        title={order.order_number}
        subtitle={`${t('purchases.supplier')}: ${order.supplier_name ?? '--'}`}
        actions={
          <>
            <Link to="/purchases">
              <Button variant="outline">{t('purchases.back')}</Button>
            </Link>
            {canEdit && (
              <Link to={`/purchases/${order.id}/edit`}>
                <Button variant="outline">{t('purchases.editTitle')}</Button>
              </Link>
            )}
            {canSubmit && (
              <Button disabled={submitOrder.isPending} onClick={() => void handleSubmitOrder()}>
                {submitOrder.isPending ? t('purchases.submitting') : t('purchases.submit')}
              </Button>
            )}
            {canCancel && !showCancelForm && (
              <Button
                variant="outline"
                onClick={() => {
                  setActionError(null)
                  setShowCancelForm(true)
                }}
              >
                {t('purchases.cancelOrder')}
              </Button>
            )}
            {canReceiveGoods && (
              <Link to={`/purchases/${order.id}/receive`}>
                <Button>{t('purchases.receive')}</Button>
              </Link>
            )}
          </>
        }
      />

      {actionError ? (
        <p className="rounded-[6px] bg-danger-bg px-3 py-2 text-[12px] font-medium text-danger-text">
          {actionError}
        </p>
      ) : null}

      {showCancelForm && canCancel ? (
        <Card className="border-danger-text/30">
          <CardContent className="space-y-3 pt-4">
            <h3 className="text-[15px] font-bold text-ink">{t('purchases.cancelOrder')}</h3>
            <p className="text-[12px] text-ink-secondary">{t('purchases.cancelHint')}</p>
            <div className="space-y-1">
              <Label htmlFor="cancelReason">{t('purchases.cancelReason')}</Label>
              <Input
                id="cancelReason"
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
                placeholder={t('purchases.cancelReason')}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowCancelForm(false)
                  setCancelReason('')
                  setActionError(null)
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                disabled={cancelOrder.isPending}
                onClick={() => void handleConfirmCancel()}
              >
                {t('purchases.confirmCancel')}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Order Info Card */}
      <Card>
        <CardContent>
          <h3 className="text-[15px] font-bold text-ink mb-4">{t('purchases.title')}</h3>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('purchases.supplier')}
              </dt>
              <dd className="text-[13px] font-semibold text-ink">{order.supplier_name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('purchases.date')}
              </dt>
              <dd className="text-[13px] text-ink">{order.created_at?.substring(0, 10) || '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('purchases.status')}
              </dt>
              <dd className="mt-1">
                <Badge variant={PURCHASE_STATUS_BADGE[order.status]}>
                  {t(PURCHASE_STATUS_LABEL[order.status])}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('purchases.supplierReference')}
              </dt>
              <dd className="font-numeric text-[13px] text-ink">{order.supplier_reference ?? '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                {t('purchases.total')}
              </dt>
              <dd className="font-numeric text-[18px] font-bold text-ink">{formatCurrency(orderTotal)}</dd>
            </div>
            {order.notes ? (
              <div className="sm:col-span-2">
                <dt className="text-[10px] font-bold uppercase text-ink-secondary">
                  {t('purchases.notes')}
                </dt>
                <dd className="whitespace-pre-line text-[13px] text-ink-tertiary">{order.notes}</dd>
              </div>
            ) : null}
          </dl>
        </CardContent>
      </Card>

      {/* Items Card */}
      <Card>
        <CardContent>
          <h3 className="text-[15px] font-bold text-ink mb-4">{t('purchases.items')}</h3>
          {itemsQuery.isLoading ? (
            <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
          ) : !items || items.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">{t('purchases.empty')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                  <tr>
                    <th className="px-2.5 py-2.5">{t('purchases.product')}</th>
                    <th className="px-2.5 py-2.5">{t('purchases.quantityOrdered')}</th>
                    <th className="px-2.5 py-2.5">{t('purchases.quantityReceived')}</th>
                    <th className="px-2.5 py-2.5">{t('purchases.remaining')}</th>
                    <th className="px-2.5 py-2.5">{t('purchases.unitCost')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('purchases.lineTotal')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((item) => {
                    const ordered = Number(item.quantity_ordered)
                    const received = receivedQuantities[item.id] ?? 0
                    const remaining = Math.max(0, ordered - received)
                    const lineTotal = ordered * Number(item.unit_cost)

                    return (
                      <tr key={item.id} className="hover:bg-canvas">
                        <td className="px-2.5 py-2.5 font-semibold text-ink">{item.product_name ?? '—'}</td>
                        <td className="px-2.5 py-2.5 font-numeric text-ink">{formatQuantity(ordered)}</td>
                        <td className="px-2.5 py-2.5 font-numeric text-ink">{formatQuantity(received)}</td>
                        <td className="px-2.5 py-2.5 font-numeric text-ink">{formatQuantity(remaining)}</td>
                        <td className="px-2.5 py-2.5 font-numeric text-ink">{formatCurrency(Number(item.unit_cost))}</td>
                        <td className="px-2.5 py-2.5 font-numeric text-ink text-right">{formatCurrency(lineTotal)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Receipts History */}
      <Card>
        <CardContent>
          <h3 className="text-[15px] font-bold text-ink mb-4">{t('purchases.receipts')}</h3>
          {receiptsQuery.isLoading ? (
            <p className="text-[13px] text-ink-secondary">{t('common.loading')}</p>
          ) : !receipts || receipts.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">{t('purchases.noReceipts')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                  <tr>
                    <th className="px-2.5 py-2.5">{t('purchases.receiptNumber')}</th>
                    <th className="px-2.5 py-2.5">{t('purchases.receiptDate')}</th>
                    <th className="px-2.5 py-2.5">{t('purchases.supplierReference')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('purchases.receiptTotal')}</th>
                    <th className="px-2.5 py-2.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {receipts.map((receipt) => {
                    const receiptItemsForReceipt = receiptItems?.filter((ri) => ri.receipt_id === receipt.id) ?? []
                    const receiptTotal = Number(receipt.total_cost ?? 0) || receiptItemsForReceipt.reduce((sum, ri) => {
                      return sum + Number(ri.quantity_received) * Number(ri.unit_cost)
                    }, 0)
                    const isExpanded = expandedReceiptId === receipt.id

                    return (
                      <tr key={receipt.id} className="hover:bg-canvas">
                        <td className="px-2.5 py-2.5 font-numeric font-medium text-ink">
                          {receipt.receipt_number}
                        </td>
                        <td className="px-2.5 py-2.5 text-ink-secondary">
                          {receipt.received_at?.substring(0, 10) || '—'}
                        </td>
                        <td className="px-2.5 py-2.5 text-ink-secondary">
                          {receipt.supplier_reference ?? '—'}
                          {isExpanded && receiptItemsForReceipt.length > 0 ? (
                            <ul className="mt-2 space-y-1 border-t border-line pt-2 text-[11px] text-ink-tertiary">
                              {receiptItemsForReceipt.map((ri) => (
                                <li key={ri.id} className="font-numeric">
                                  {ri.product_name ?? '—'}: {formatQuantity(Number(ri.quantity_received))} ×{' '}
                                  {formatCurrency(Number(ri.unit_cost))} = {formatCurrency(Number(ri.line_total))}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </td>
                        <td className="px-2.5 py-2.5 font-numeric text-ink text-right">
                          {formatCurrency(receiptTotal)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setExpandedReceiptId(isExpanded ? null : receipt.id)}
                          >
                            {t('purchases.view')}
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}