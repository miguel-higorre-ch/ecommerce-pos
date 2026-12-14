import type { MessageKey } from '@/lib/i18n'
import type { FulfillmentStatus, PaymentStatus } from './types'

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, MessageKey> = {
  pending: 'orders.payment.pending',
  proof_submitted: 'orders.payment.proofSubmitted',
  paid: 'orders.payment.paid',
  rejected: 'orders.payment.rejected',
  cancelled: 'orders.payment.cancelled',
  expired: 'orders.payment.expired',
}

export const FULFILLMENT_STATUS_LABEL: Record<FulfillmentStatus, MessageKey> = {
  new: 'orders.fulfillment.new',
  preparing: 'orders.fulfillment.preparing',
  ready_for_pickup: 'orders.fulfillment.readyForPickup',
  shipped: 'orders.fulfillment.shipped',
  completed: 'orders.fulfillment.completed',
  cancelled: 'orders.fulfillment.cancelled',
}

export const FULFILLMENT_ACTION_LABEL: Record<FulfillmentStatus, MessageKey> = {
  new: 'orders.fulfillment.new',
  preparing: 'orders.detail.markPreparing',
  ready_for_pickup: 'orders.detail.markReady',
  shipped: 'orders.detail.markShipped',
  completed: 'orders.detail.markCompleted',
  cancelled: 'orders.fulfillment.cancelled',
}

export const PAYMENT_PROVIDER_LABEL: Record<string, MessageKey> = {
  manual_qr: 'orders.provider.manualQr',
  manual_transfer: 'orders.provider.manualTransfer',
  pay_at_store: 'orders.provider.payAtStore',
}
