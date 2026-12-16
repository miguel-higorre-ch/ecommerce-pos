import { useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { formatCurrency, formatQuantity } from '@storeops/shared'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { PAYMENT_LABEL } from '@/features/sales/labels'
import {
  FULFILLMENT_ACTION_LABEL,
  FULFILLMENT_STATUS_LABEL,
  PAYMENT_PROVIDER_LABEL,
  PAYMENT_STATUS_LABEL,
} from './labels'
import {
  useCancelOrder,
  useMarkOrderPaidAtStore,
  useOnlineOrder,
  useOnlineOrdersRealtime,
  usePaymentProofUrl,
  useReviewOrderPayment,
  useUpdateOrderFulfillment,
} from './queries'
import type { FulfillmentStatus, OnlineOrderDetail, PaymentStatus, StoreCollectionMethod } from './types'
import {
  buildWhatsappMessage,
  buildWhatsappUrl,
  getCancelAvailability,
  getFulfillmentActions,
  getPaymentAvailability,
  type OrderWorkflowState,
} from './workflow'

const dateFormatter = new Intl.DateTimeFormat('es-BO', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

type OrderPayment = OnlineOrderDetail['order_payments'][number]

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
}

function sortPayments(payments: OrderPayment[]): OrderPayment[] {
  return [...payments].sort((a, b) => {
    const byDate = b.created_at.localeCompare(a.created_at)
    return byDate !== 0 ? byDate : b.id.localeCompare(a.id)
  })
}

function paymentProviderLabel(provider: string | null | undefined): string {
  if (!provider) return t('orders.detail.paymentMethodUnknown')
  const key = PAYMENT_PROVIDER_LABEL[provider]
  return key ? t(key) : provider
}

function paymentBadgeVariant(status: PaymentStatus): BadgeProps['variant'] {
  if (status === 'paid') return 'success'
  if (status === 'rejected') return 'danger'
  if (status === 'proof_submitted') return 'warning'
  return 'neutral'
}

function fulfillmentBadgeVariant(status: FulfillmentStatus): BadgeProps['variant'] {
  if (status === 'completed') return 'success'
  if (status === 'cancelled') return 'danger'
  if (status === 'preparing' || status === 'ready_for_pickup' || status === 'shipped') {
    return 'accent'
  }
  return 'neutral'
}

function buildWorkflowState(
  order: OnlineOrderDetail,
  latestPayment: OrderPayment | null,
): OrderWorkflowState {
  const hasPayAtStorePayment = order.order_payments.some(
    (payment) =>
      payment.provider === 'pay_at_store' &&
      (payment.status === 'pending' || payment.status === 'paid'),
  )

  return {
    paymentStatus: order.payment_status as PaymentStatus,
    fulfillmentStatus: order.fulfillment_status as FulfillmentStatus,
    deliveryMethod: order.delivery_method === 'delivery' ? 'delivery' : 'pickup',
    hasSale: order.sale_id !== null,
    total: Number(order.total),
    expiresAt: order.expires_at,
    paymentCount: order.order_payments.length,
    latestPaymentProvider: latestPayment?.provider ?? null,
    hasPayAtStorePayment,
  }
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase text-ink-secondary">{label}</dt>
      <dd className="mt-0.5 text-[13px] text-ink">{children}</dd>
    </div>
  )
}

function ActionPanel({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <div className="space-y-3 rounded-[8px] border border-line bg-canvas p-3">
      <div className="space-y-1">
        <h3 className="text-[13px] font-bold text-ink">{title}</h3>
        <p className="text-[12px] text-ink-secondary">{description}</p>
      </div>
      {children}
    </div>
  )
}

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const orderQuery = useOnlineOrder(orderId)
  useOnlineOrdersRealtime()

  const order = orderQuery.data
  const payments = order ? sortPayments(order.order_payments) : []
  const latestPayment = payments[0] ?? null
  const proofQuery = usePaymentProofUrl(latestPayment?.proof_path ?? null)

  const review = useReviewOrderPayment(orderId ?? '')
  const markPaid = useMarkOrderPaidAtStore(orderId ?? '')
  const updateFulfillment = useUpdateOrderFulfillment(orderId ?? '')
  const cancelOrder = useCancelOrder(orderId ?? '')

  const [actionError, setActionError] = useState<string | null>(null)
  const [approveOpen, setApproveOpen] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [markPaidOpen, setMarkPaidOpen] = useState(false)
  const [storePaymentMethod, setStorePaymentMethod] = useState<StoreCollectionMethod>('CASH')
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const inFlight = useRef(false)

  const run = async (action: () => Promise<unknown>, onSuccess?: () => void) => {
    if (inFlight.current) return
    inFlight.current = true
    setSubmitting(true)
    setActionError(null)
    try {
      await action()
      onSuccess?.()
    } catch (error) {
      setActionError(
        error instanceof Error && error.message ? error.message : t('orders.detail.actionError'),
      )
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  if (orderQuery.isLoading) {
    return <p className="text-[13px] text-ink-secondary">{t('orders.detail.loading')}</p>
  }

  if (orderQuery.error) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-danger-text">{t('orders.detail.error')}</p>
        <Link to="/orders">
          <Button variant="outline">{t('orders.detail.back')}</Button>
        </Link>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-secondary">{t('orders.detail.notFound')}</p>
        <Link to="/orders">
          <Button variant="outline">{t('orders.detail.back')}</Button>
        </Link>
      </div>
    )
  }

  const paymentStatus = order.payment_status as PaymentStatus
  const fulfillmentStatus = order.fulfillment_status as FulfillmentStatus
  const workflow = buildWorkflowState(order, latestPayment)
  const payment = getPaymentAvailability(workflow)
  const fulfillmentActions = getFulfillmentActions(workflow)
  const cancelAvailability = getCancelAvailability(workflow)
  const whatsappUrl = buildWhatsappUrl(
    order.customer_phone,
    buildWhatsappMessage({
      customerName: order.customer_name,
      orderNumber: order.order_number,
      paymentStatus,
      fulfillmentStatus,
      rejectReason: latestPayment?.reject_reason ?? null,
    }),
  )
  const documentLabel = [order.doc_type, order.doc_number].filter(Boolean).join(' · ')

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('orders.detail.eyebrow')}
        title={`${t('orders.detail.titlePrefix')} #${order.order_number}`}
        subtitle={`${order.customer_name} · ${order.customer_phone}`}
        actions={
          <>
            <Link to="/orders">
              <Button variant="outline" size="sm">
                {t('orders.detail.back')}
              </Button>
            </Link>
            {whatsappUrl ? (
              <a
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
              >
                {t('orders.detail.whatsapp')}
              </a>
            ) : (
              <Button
                variant="outline"
                size="sm"
                disabled
                title={t('orders.detail.whatsappUnavailable')}
              >
                {t('orders.detail.whatsapp')}
              </Button>
            )}
            {order.sale_id ? (
              <Link to={`/sales/${order.sale_id}`}>
                <Button size="sm">{t('orders.detail.viewSale')}</Button>
              </Link>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={paymentBadgeVariant(paymentStatus)}>
          {t(PAYMENT_STATUS_LABEL[paymentStatus])}
        </Badge>
        <Badge variant={fulfillmentBadgeVariant(fulfillmentStatus)}>
          {t(FULFILLMENT_STATUS_LABEL[fulfillmentStatus])}
        </Badge>
        <span className="text-[12px] text-ink-secondary">
          {t('orders.detail.delivery')}:{' '}
          {workflow.deliveryMethod === 'pickup'
            ? t('orders.detail.pickup')
            : t('orders.detail.shipping')}
        </span>
        {order.expires_at ? (
          <span className="text-[12px] text-ink-secondary">
            {t('orders.detail.expiresAt')}: {formatDateTime(order.expires_at)}
          </span>
        ) : null}
      </div>

      {actionError ? (
        <p
          role="alert"
          className="rounded-[6px] bg-danger-bg px-3 py-2 text-[12px] font-medium text-danger-text"
        >
          {actionError}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card className="border-accent-border-soft bg-accent-tint/40">
            <CardContent className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-ink-secondary">
                  {t('orders.detail.expectedAmount')}
                </p>
                <p className="font-numeric mt-1 text-[34px] font-bold leading-none text-ink">
                  {formatCurrency(Number(order.total))}
                </p>
                <p className="mt-2 text-[12px] text-ink-secondary">
                  {t('orders.detail.paymentMethod')}:{' '}
                  {paymentProviderLabel(latestPayment?.provider)}
                  {latestPayment?.collection_method
                    ? ` · ${t(PAYMENT_LABEL[latestPayment.collection_method])}`
                    : ''}
                </p>
              </div>
              <div className="min-w-[220px] max-w-sm space-y-1">
                <p className="text-[10px] font-bold uppercase text-ink-secondary">
                  {t('orders.detail.proof')}
                </p>
                {latestPayment?.proof_path ? (
                  proofQuery.isLoading ? (
                    <p className="text-[12px] text-ink-secondary">
                      {t('orders.detail.generatingProof')}
                    </p>
                  ) : proofQuery.error ? (
                    <div className="space-y-1">
                      <p className="text-[12px] text-danger-text">
                        {t('orders.detail.proofError')}
                      </p>
                      <Button size="sm" variant="ghost" onClick={() => void proofQuery.refetch()}>
                        {t('orders.detail.proofRefresh')}
                      </Button>
                    </div>
                  ) : proofQuery.data ? (
                    <div className="space-y-1">
                      <a
                        className="text-[13px] font-semibold text-brand underline"
                        href={proofQuery.data}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t('orders.detail.openProof')}
                      </a>
                      <p className="text-[11px] text-ink-secondary">
                        {t('orders.detail.proofExpires')}
                      </p>
                      <Button size="sm" variant="ghost" onClick={() => void proofQuery.refetch()}>
                        {t('orders.detail.proofRefresh')}
                      </Button>
                    </div>
                  ) : null
                ) : payment.isPayAtStore ? (
                  <p className="text-[12px] text-ink-secondary">
                    {t('orders.detail.proofNotRequired')}
                  </p>
                ) : (
                  <p className="text-[12px] text-ink-secondary">{t('orders.detail.noProof')}</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[15px] font-bold text-ink">
                  {t('orders.detail.paymentActions')}
                </h2>
                <Badge variant={paymentBadgeVariant(paymentStatus)}>
                  {t(PAYMENT_STATUS_LABEL[paymentStatus])}
                </Badge>
              </div>

              {payment.isCancelled ? (
                <p className="text-[12px] text-ink-secondary">
                  {t('orders.detail.paymentCancelled')}
                </p>
              ) : payment.isExpired ? (
                <p className="text-[12px] text-danger-text">{t('orders.detail.paymentExpired')}</p>
              ) : paymentStatus === 'proof_submitted' ? (
                <p className="text-[12px] text-ink-secondary">
                  {t('orders.detail.paymentReviewPending')}
                </p>
              ) : paymentStatus === 'paid' ? (
                <p className="text-[12px] text-success-text">{t('orders.detail.paymentPaid')}</p>
              ) : paymentStatus === 'rejected' ? (
                <div className="space-y-1">
                  <p className="text-[12px] text-danger-text">
                    {t('orders.detail.paymentRejected')}
                  </p>
                  {latestPayment?.reject_reason ? (
                    <p className="text-[12px] text-ink-secondary">
                      {t('orders.detail.rejectReason')}: {latestPayment.reject_reason}
                    </p>
                  ) : null}
                </div>
              ) : payment.isPayAtStore ? (
                <p className="text-[12px] text-ink-secondary">
                  {t('orders.detail.paymentPayAtStore')}
                </p>
              ) : (
                <p className="text-[12px] text-ink-secondary">
                  {t('orders.detail.paymentAwaitingProof')}
                </p>
              )}

              {payment.canApprove || payment.canReject ? (
                <div className="flex flex-wrap gap-2">
                  {payment.canApprove ? (
                    <Button
                      disabled={submitting}
                      onClick={() => {
                        setActionError(null)
                        setRejectOpen(false)
                        setApproveOpen(true)
                      }}
                    >
                      {t('orders.detail.approve')}
                    </Button>
                  ) : null}
                  {payment.canReject ? (
                    <Button
                      variant="danger"
                      disabled={submitting}
                      onClick={() => {
                        setActionError(null)
                        setApproveOpen(false)
                        setRejectOpen(true)
                      }}
                    >
                      {t('orders.detail.reject')}
                    </Button>
                  ) : null}
                </div>
              ) : null}

              {!payment.isPaid && !payment.isCancelled && payment.isPayAtStore ? (
                <div className="space-y-1">
                  <Button
                    variant="outline"
                    disabled={!payment.canMarkPaidAtStore || submitting}
                    title={
                      payment.canMarkPaidAtStore ? undefined : t('orders.detail.actionUnavailable')
                    }
                    onClick={() => {
                      setActionError(null)
                      setMarkPaidOpen(true)
                    }}
                  >
                    {t('orders.detail.markPaid')}
                  </Button>
                  {!payment.canMarkPaidAtStore ? (
                    <p className="text-[12px] text-ink-secondary">
                      {payment.isExpired
                        ? t('orders.detail.paymentExpired')
                        : t('orders.detail.actionUnavailable')}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {approveOpen && payment.canApprove ? (
                <ActionPanel
                  title={t('orders.detail.approveTitle')}
                  description={t('orders.detail.approveWarning')}
                >
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      variant="outline"
                      disabled={submitting}
                      onClick={() => setApproveOpen(false)}
                    >
                      {t('common.cancel')}
                    </Button>
                    <Button
                      disabled={submitting}
                      onClick={() =>
                        void run(
                          () => review.mutateAsync({ approve: true }),
                          () => setApproveOpen(false),
                        )
                      }
                    >
                      {submitting ? t('common.loading') : t('orders.detail.confirmApprove')}
                    </Button>
                  </div>
                </ActionPanel>
              ) : null}

              {rejectOpen && payment.canReject ? (
                <ActionPanel
                  title={t('orders.detail.rejectTitle')}
                  description={t('orders.detail.rejectHint')}
                >
                  <div className="space-y-1">
                    <Label htmlFor="reject-reason">{t('orders.detail.rejectReasonLabel')}</Label>
                    <Textarea
                      id="reject-reason"
                      value={rejectReason}
                      onChange={(event) => setRejectReason(event.target.value)}
                    />
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      variant="outline"
                      disabled={submitting}
                      onClick={() => setRejectOpen(false)}
                    >
                      {t('common.cancel')}
                    </Button>
                    <Button
                      variant="danger"
                      disabled={!rejectReason.trim() || submitting}
                      onClick={() =>
                        void run(
                          () =>
                            review.mutateAsync({
                              approve: false,
                              reason: rejectReason.trim(),
                            }),
                          () => {
                            setRejectOpen(false)
                            setRejectReason('')
                          },
                        )
                      }
                    >
                      {submitting ? t('common.loading') : t('orders.detail.confirmReject')}
                    </Button>
                  </div>
                </ActionPanel>
              ) : null}

              {markPaidOpen && payment.canMarkPaidAtStore ? (
                <ActionPanel
                  title={t('orders.detail.markPaidTitle')}
                  description={t('orders.detail.markPaidWarning')}
                >
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="store-payment-method">
                        {t('orders.detail.collectionMethod')}
                      </Label>
                      <Select
                        id="store-payment-method"
                        value={storePaymentMethod}
                        onChange={(event) =>
                          setStorePaymentMethod(event.target.value as StoreCollectionMethod)
                        }
                        disabled={submitting}
                      >
                        {(['CASH', 'QR', 'CARD'] as const).map((method) => (
                          <option key={method} value={method}>
                            {t(PAYMENT_LABEL[method])}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        variant="outline"
                        disabled={submitting}
                        onClick={() => setMarkPaidOpen(false)}
                      >
                        {t('common.cancel')}
                      </Button>
                      <Button
                        disabled={submitting}
                        onClick={() =>
                          void run(
                            () => markPaid.mutateAsync(storePaymentMethod),
                            () => setMarkPaidOpen(false),
                          )
                        }
                      >
                        {submitting ? t('common.loading') : t('orders.detail.confirmMarkPaid')}
                      </Button>
                    </div>
                  </div>
                </ActionPanel>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[15px] font-bold text-ink">
                  {t('orders.detail.fulfillmentSection')}
                </h2>
                <Badge variant={fulfillmentBadgeVariant(fulfillmentStatus)}>
                  {t(FULFILLMENT_STATUS_LABEL[fulfillmentStatus])}
                </Badge>
              </div>

              <p className="text-[12px] text-ink-secondary">
                {workflow.deliveryMethod === 'pickup'
                  ? t('orders.detail.pickup')
                  : t('orders.detail.shipping')}
                {order.delivery_address ? ` · ${order.delivery_address}` : ''}
              </p>

              {fulfillmentActions.length === 0 ? (
                <p className="text-[12px] text-ink-secondary">{t('orders.detail.noActions')}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {fulfillmentActions.map((action) => (
                    <Button
                      key={action.status}
                      variant="outline"
                      disabled={!action.allowed || submitting}
                      onClick={() => void run(() => updateFulfillment.mutateAsync(action.status))}
                    >
                      {t(FULFILLMENT_ACTION_LABEL[action.status])}
                    </Button>
                  ))}
                </div>
              )}

              {fulfillmentActions.some((action) => !action.allowed) ? (
                <p className="text-[12px] text-ink-secondary">
                  {t('orders.detail.preparingBlocked')}
                </p>
              ) : null}

              {cancelAvailability.isCancelled ? (
                <p className="text-[12px] text-ink-secondary">
                  {t('orders.detail.cancelBlockedCancelled')}
                </p>
              ) : (
                <div className="space-y-1">
                  <Button
                    variant="danger"
                    disabled={!cancelAvailability.allowed || submitting}
                    onClick={() => {
                      setActionError(null)
                      setCancelOpen(true)
                    }}
                  >
                    {t('orders.detail.cancel')}
                  </Button>
                  {!cancelAvailability.allowed ? (
                    <p className="text-[12px] text-ink-secondary">
                      {t('orders.detail.cancelBlockedPaid')}
                    </p>
                  ) : null}
                </div>
              )}

              {cancelOpen && cancelAvailability.allowed ? (
                <ActionPanel
                  title={t('orders.detail.cancelTitle')}
                  description={t('orders.detail.cancelHint')}
                >
                  <div className="space-y-1">
                    <Label htmlFor="cancel-reason">{t('orders.detail.cancelReasonLabel')}</Label>
                    <Textarea
                      id="cancel-reason"
                      value={cancelReason}
                      onChange={(event) => setCancelReason(event.target.value)}
                    />
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      variant="outline"
                      disabled={submitting}
                      onClick={() => setCancelOpen(false)}
                    >
                      {t('common.cancel')}
                    </Button>
                    <Button
                      variant="danger"
                      disabled={!cancelReason.trim() || submitting}
                      onClick={() =>
                        void run(
                          () => cancelOrder.mutateAsync(cancelReason.trim()),
                          () => {
                            setCancelOpen(false)
                            setCancelReason('')
                          },
                        )
                      }
                    >
                      {submitting ? t('common.loading') : t('orders.detail.confirmCancel')}
                    </Button>
                  </div>
                </ActionPanel>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <h2 className="mb-4 text-[15px] font-bold text-ink">{t('orders.detail.items')}</h2>
              {order.order_items.length === 0 ? (
                <p className="text-[13px] text-ink-secondary">{t('orders.empty')}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                      <tr>
                        <th className="px-2.5 py-2.5">{t('orders.detail.product')}</th>
                        <th className="px-2.5 py-2.5">{t('orders.detail.sku')}</th>
                        <th className="px-2.5 py-2.5 text-right">{t('orders.detail.quantity')}</th>
                        <th className="px-2.5 py-2.5 text-right">{t('orders.detail.unitPrice')}</th>
                        <th className="px-2.5 py-2.5 text-right">{t('orders.detail.lineTotal')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {order.order_items.map((item) => (
                        <tr key={item.id} className="hover:bg-canvas">
                          <td className="px-2.5 py-2.5 font-semibold text-ink">
                            {item.name_snapshot}
                          </td>
                          <td className="font-code px-2.5 py-2.5 text-ink-secondary">
                            {item.sku_snapshot}
                          </td>
                          <td className="font-numeric px-2.5 py-2.5 text-right text-ink">
                            {formatQuantity(Number(item.quantity))}
                          </td>
                          <td className="font-numeric px-2.5 py-2.5 text-right text-ink">
                            {formatCurrency(Number(item.unit_price))}
                          </td>
                          <td className="font-numeric px-2.5 py-2.5 text-right font-medium text-ink">
                            {formatCurrency(Number(item.line_total))}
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
            <CardContent>
              <h2 className="mb-4 text-[15px] font-bold text-ink">
                {t('orders.detail.paymentsHistory')}
              </h2>
              {payments.length === 0 ? (
                <p className="text-[13px] text-ink-secondary">{t('orders.detail.noPayments')}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead className="border-b border-line bg-surface-subtle text-[10px] font-bold uppercase text-ink-secondary">
                      <tr>
                        <th className="px-2.5 py-2.5">{t('orders.detail.paymentMethod')}</th>
                        <th className="px-2.5 py-2.5">{t('orders.detail.paymentStatus')}</th>
                        <th className="px-2.5 py-2.5 text-right">
                          {t('orders.detail.paymentAmount')}
                        </th>
                        <th className="px-2.5 py-2.5">{t('orders.detail.paymentDate')}</th>
                        <th className="px-2.5 py-2.5">{t('orders.detail.reviewedAt')}</th>
                        <th className="px-2.5 py-2.5">{t('orders.detail.rejectReason')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {payments.map((paymentRow) => {
                        const status = paymentRow.status as PaymentStatus
                        return (
                          <tr key={paymentRow.id} className="hover:bg-canvas">
                            <td className="px-2.5 py-2.5 text-ink">
                              {paymentProviderLabel(paymentRow.provider)}
                            </td>
                            <td className="px-2.5 py-2.5">
                              <Badge variant={paymentBadgeVariant(status)}>
                                {t(PAYMENT_STATUS_LABEL[status])}
                              </Badge>
                            </td>
                            <td className="font-numeric px-2.5 py-2.5 text-right text-ink">
                              {formatCurrency(Number(paymentRow.amount))}
                            </td>
                            <td className="px-2.5 py-2.5 text-ink-secondary">
                              {formatDateTime(paymentRow.created_at)}
                            </td>
                            <td className="px-2.5 py-2.5 text-ink-secondary">
                              {formatDateTime(paymentRow.reviewed_at)}
                            </td>
                            <td className="px-2.5 py-2.5 text-ink-secondary">
                              {paymentRow.reject_reason ?? '—'}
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

        <div className="space-y-4">
          <Card>
            <CardContent>
              <h2 className="mb-4 text-[15px] font-bold text-ink">{t('orders.detail.customer')}</h2>
              <dl className="grid gap-4">
                <Field label={t('orders.detail.customerName')}>{order.customer_name}</Field>
                <Field label={t('orders.detail.customerPhone')}>
                  <a className="hover:underline" href={`tel:${order.customer_phone}`}>
                    {order.customer_phone}
                  </a>
                </Field>
                <Field label={t('orders.detail.email')}>
                  {order.customer_email ? (
                    <a className="hover:underline" href={`mailto:${order.customer_email}`}>
                      {order.customer_email}
                    </a>
                  ) : (
                    '—'
                  )}
                </Field>
                <Field label={t('orders.detail.document')}>{documentLabel || '—'}</Field>
                {order.legal_name ? (
                  <Field label={t('orders.detail.legalName')}>{order.legal_name}</Field>
                ) : null}
                <Field label={t('orders.detail.deliveryMethod')}>
                  {workflow.deliveryMethod === 'pickup'
                    ? t('orders.detail.pickup')
                    : t('orders.detail.shipping')}
                </Field>
                {order.delivery_address ? (
                  <Field label={t('orders.detail.deliveryAddress')}>{order.delivery_address}</Field>
                ) : null}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <h2 className="mb-4 text-[15px] font-bold text-ink">{t('orders.detail.summary')}</h2>
              <dl className="space-y-2 text-[12px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-secondary">{t('orders.detail.subtotal')}</dt>
                  <dd className="font-numeric text-ink">
                    {formatCurrency(Number(order.subtotal))}
                  </dd>
                </div>
                {Number(order.discount_total) > 0 ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-secondary">{t('orders.detail.discount')}</dt>
                    <dd className="font-numeric text-ink">
                      -{formatCurrency(Number(order.discount_total))}
                    </dd>
                  </div>
                ) : null}
                {Number(order.tax_total) > 0 ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-secondary">{t('orders.detail.tax')}</dt>
                    <dd className="font-numeric text-ink">
                      {formatCurrency(Number(order.tax_total))}
                    </dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-3 border-t border-line pt-2 text-[14px] font-bold">
                  <dt className="text-ink">{t('orders.detail.total')}</dt>
                  <dd className="font-numeric text-ink">{formatCurrency(Number(order.total))}</dd>
                </div>
              </dl>
              <dl className="mt-4 grid gap-3">
                <Field label={t('orders.detail.createdAt')}>
                  {formatDateTime(order.created_at)}
                </Field>
                <Field label={t('orders.detail.expiresAt')}>
                  {formatDateTime(order.expires_at)}
                </Field>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
