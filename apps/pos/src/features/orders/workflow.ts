import type { FulfillmentStatus, PaymentStatus } from './types'

/**
 * Pure helpers for the online-order detail workflow. The database (F1-09) is
 * the authority: these helpers only decide which actions the POS may offer so
 * the UI never invites an invalid RPC.
 */

export interface OrderWorkflowState {
  paymentStatus: PaymentStatus
  fulfillmentStatus: FulfillmentStatus
  deliveryMethod: 'pickup' | 'delivery'
  hasSale: boolean
  total: number
  expiresAt: string | null
  paymentCount: number
  latestPaymentProvider: string | null
  hasPayAtStorePayment: boolean
}

export interface PaymentAvailability {
  canApprove: boolean
  canReject: boolean
  canMarkPaidAtStore: boolean
  isPayAtStore: boolean
  isExpired: boolean
  isCancelled: boolean
  isPaid: boolean
}

export interface FulfillmentAction {
  status: FulfillmentStatus
  allowed: boolean
}

export interface CancelAvailability {
  allowed: boolean
  isCancelled: boolean
  isPaid: boolean
}

export function isOrderExpired(state: OrderWorkflowState, now: Date = new Date()): boolean {
  if (state.paymentStatus === 'expired') return true
  if (state.paymentStatus !== 'pending' && state.paymentStatus !== 'rejected') return false
  if (!state.expiresAt) return false

  const expiresAt = new Date(state.expiresAt).getTime()
  return Number.isFinite(expiresAt) && expiresAt <= now.getTime()
}

export function getPaymentAvailability(
  state: OrderWorkflowState,
  now: Date = new Date(),
): PaymentAvailability {
  const isCancelled = state.fulfillmentStatus === 'cancelled' || state.paymentStatus === 'cancelled'
  const isExpired = isOrderExpired(state, now)
  const isPaid = state.paymentStatus === 'paid' || state.hasSale
  const isPayAtStore = state.paymentCount === 0 || state.latestPaymentProvider === 'pay_at_store'
  const canReview = state.paymentStatus === 'proof_submitted' && !isCancelled && !state.hasSale
  const canChargeAtStore =
    (state.paymentStatus === 'pending' || state.paymentStatus === 'rejected') &&
    !isCancelled &&
    !isExpired &&
    !state.hasSale &&
    state.total > 0 &&
    isPayAtStore

  return {
    canApprove: canReview,
    canReject: canReview,
    canMarkPaidAtStore: canChargeAtStore,
    isPayAtStore,
    isExpired,
    isCancelled,
    isPaid,
  }
}

/**
 * Mirrors the transitions accepted by public.update_fulfillment. `preparing`
 * additionally requires a confirmed payment (or a pay-at-store payment), as
 * enforced by the RPC.
 */
export function getFulfillmentActions(
  state: OrderWorkflowState,
  now: Date = new Date(),
): FulfillmentAction[] {
  if (
    state.fulfillmentStatus === 'cancelled' ||
    state.fulfillmentStatus === 'completed' ||
    state.paymentStatus === 'cancelled'
  ) {
    return []
  }

  const paymentReady =
    !isOrderExpired(state, now) && (state.paymentStatus === 'paid' || state.hasPayAtStorePayment)

  switch (state.fulfillmentStatus) {
    case 'new':
      return [{ status: 'preparing', allowed: paymentReady }]
    case 'preparing':
      return [
        {
          status: state.deliveryMethod === 'delivery' ? 'shipped' : 'ready_for_pickup',
          allowed: true,
        },
      ]
    case 'ready_for_pickup':
      return [{ status: 'completed', allowed: true }]
    case 'shipped':
      return [{ status: 'completed', allowed: true }]
    default:
      return []
  }
}

export function getCancelAvailability(state: OrderWorkflowState): CancelAvailability {
  const isCancelled = state.fulfillmentStatus === 'cancelled' || state.paymentStatus === 'cancelled'
  const isPaid = state.paymentStatus === 'paid' || state.hasSale

  return {
    allowed: !isCancelled && !isPaid,
    isCancelled,
    isPaid,
  }
}

export interface WhatsappMessageInput {
  customerName: string
  orderNumber: number
  paymentStatus: PaymentStatus
  fulfillmentStatus: FulfillmentStatus
  rejectReason: string | null
}

export function buildWhatsappMessage(input: WhatsappMessageInput): string {
  const greeting = `Hola ${input.customerName.trim() || 'cliente'}.`
  const order = `pedido #${input.orderNumber}`

  if (input.fulfillmentStatus === 'cancelled' || input.paymentStatus === 'cancelled') {
    return `${greeting} Tu ${order} fue cancelado. Si tienes dudas, respóndenos por este medio.`
  }
  if (input.paymentStatus === 'expired') {
    return `${greeting} Tu ${order} venció sin confirmar el pago. Si aún lo necesitas, puedes crear uno nuevo en la tienda.`
  }
  if (input.paymentStatus === 'rejected') {
    const reason = input.rejectReason?.trim()
    return `${greeting} No pudimos validar el comprobante de tu ${order}.${reason ? ` Motivo: ${reason}.` : ''} Puedes enviar un nuevo comprobante desde el enlace de tu pedido.`
  }
  if (input.fulfillmentStatus === 'completed') {
    return `${greeting} Tu ${order} fue completado. ¡Gracias por tu compra!`
  }
  if (input.fulfillmentStatus === 'shipped') {
    return `${greeting} Tu ${order} fue enviado. Te avisaremos cuando esté entregado.`
  }
  if (input.fulfillmentStatus === 'ready_for_pickup') {
    return `${greeting} Tu ${order} está listo para retiro en la tienda.`
  }
  if (input.fulfillmentStatus === 'preparing') {
    return input.paymentStatus === 'paid'
      ? `${greeting} Confirmamos el pago de tu ${order}. Ya estamos preparándolo.`
      : `${greeting} Estamos preparando tu ${order}. Recuerda que el pago se realiza en tienda.`
  }
  if (input.paymentStatus === 'paid') {
    return `${greeting} Confirmamos el pago de tu ${order}. Pronto comenzaremos a prepararlo.`
  }
  if (input.paymentStatus === 'proof_submitted') {
    return `${greeting} Recibimos el comprobante de tu ${order}. Estamos validando el pago.`
  }
  return `${greeting} Recibimos tu ${order}. Está pendiente de pago; si ya pagaste, envía el comprobante desde el enlace de tu pedido.`
}

/** Bolivia is the only market for now: add +591 to local 8/9 digit numbers. */
export function normalizeWhatsappPhone(phone: string): string | null {
  let digits = phone.replace(/\D/g, '')
  if (!digits) return null
  digits = digits.replace(/^0+/, '')
  if (!digits) return null
  if (digits.startsWith('591')) return digits
  if (digits.length === 8 || digits.length === 9) return `591${digits}`
  return digits
}

export function buildWhatsappUrl(phone: string, message: string): string | null {
  const normalized = normalizeWhatsappPhone(phone)
  if (!normalized) return null
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
}
