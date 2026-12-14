import { describe, expect, it } from 'vitest'
import {
  buildWhatsappMessage,
  buildWhatsappUrl,
  getCancelAvailability,
  getFulfillmentActions,
  getPaymentAvailability,
  normalizeWhatsappPhone,
  type OrderWorkflowState,
} from './workflow'

function state(overrides: Partial<OrderWorkflowState> = {}): OrderWorkflowState {
  return {
    paymentStatus: 'pending',
    fulfillmentStatus: 'new',
    deliveryMethod: 'pickup',
    hasSale: false,
    total: 219,
    expiresAt: null,
    paymentCount: 1,
    latestPaymentProvider: 'manual_transfer',
    hasPayAtStorePayment: false,
    ...overrides,
  }
}

describe('getPaymentAvailability', () => {
  it('offers approve and reject only while a proof is awaiting review', () => {
    const review = getPaymentAvailability(state({ paymentStatus: 'proof_submitted' }))
    expect(review.canApprove).toBe(true)
    expect(review.canReject).toBe(true)
    expect(review.canMarkPaidAtStore).toBe(false)

    for (const paymentStatus of ['pending', 'rejected', 'paid', 'cancelled', 'expired'] as const) {
      const availability = getPaymentAvailability(state({ paymentStatus }))
      expect(availability.canApprove, paymentStatus).toBe(false)
      expect(availability.canReject, paymentStatus).toBe(false)
    }
  })

  it('offers cash-at-store only for pay-at-store orders that can still be charged', () => {
    expect(
      getPaymentAvailability(
        state({ paymentStatus: 'pending', latestPaymentProvider: 'pay_at_store' }),
      ).canMarkPaidAtStore,
    ).toBe(true)
    expect(
      getPaymentAvailability(state({ paymentStatus: 'rejected', paymentCount: 0 }))
        .canMarkPaidAtStore,
    ).toBe(true)
    expect(
      getPaymentAvailability(
        state({ paymentStatus: 'pending', latestPaymentProvider: 'manual_qr' }),
      ).canMarkPaidAtStore,
    ).toBe(false)
    expect(
      getPaymentAvailability(
        state({ paymentStatus: 'paid', latestPaymentProvider: 'pay_at_store' }),
      ).canMarkPaidAtStore,
    ).toBe(false)
    expect(
      getPaymentAvailability(
        state({
          paymentStatus: 'pending',
          latestPaymentProvider: 'pay_at_store',
          expiresAt: '2020-01-01T00:00:00.000Z',
        }),
      ).canMarkPaidAtStore,
    ).toBe(false)
    expect(
      getPaymentAvailability(
        state({
          paymentStatus: 'proof_submitted',
          fulfillmentStatus: 'cancelled',
        }),
      ).canApprove,
    ).toBe(false)
  })
})

describe('getFulfillmentActions', () => {
  it('only offers the DB-valid next transition', () => {
    const next = (overrides: Partial<OrderWorkflowState>) =>
      getFulfillmentActions(state(overrides)).map((action) => action.status)

    expect(next({ fulfillmentStatus: 'new', paymentStatus: 'paid' })).toEqual(['preparing'])
    expect(next({ fulfillmentStatus: 'preparing', deliveryMethod: 'pickup' })).toEqual([
      'ready_for_pickup',
    ])
    expect(next({ fulfillmentStatus: 'preparing', deliveryMethod: 'delivery' })).toEqual([
      'shipped',
    ])
    expect(next({ fulfillmentStatus: 'ready_for_pickup' })).toEqual(['completed'])
    expect(next({ fulfillmentStatus: 'shipped' })).toEqual(['completed'])
    expect(next({ fulfillmentStatus: 'completed' })).toEqual([])
    expect(next({ fulfillmentStatus: 'cancelled' })).toEqual([])
  })

  it('blocks preparing until the order is paid or configured to pay at store', () => {
    const [unpaid] = getFulfillmentActions(
      state({ fulfillmentStatus: 'new', paymentStatus: 'rejected' }),
    )
    expect(unpaid).toEqual({ status: 'preparing', allowed: false })

    const [payAtStore] = getFulfillmentActions(
      state({
        fulfillmentStatus: 'new',
        paymentStatus: 'pending',
        latestPaymentProvider: 'pay_at_store',
        hasPayAtStorePayment: true,
      }),
    )
    expect(payAtStore).toEqual({ status: 'preparing', allowed: true })

    const [paid] = getFulfillmentActions(state({ fulfillmentStatus: 'new', paymentStatus: 'paid' }))
    expect(paid).toEqual({ status: 'preparing', allowed: true })
  })
})

describe('getCancelAvailability', () => {
  it('allows cancelling unpaid orders only', () => {
    expect(getCancelAvailability(state()).allowed).toBe(true)
    expect(getCancelAvailability(state({ paymentStatus: 'paid' })).allowed).toBe(false)
    expect(getCancelAvailability(state({ hasSale: true })).allowed).toBe(false)
    expect(getCancelAvailability(state({ fulfillmentStatus: 'cancelled' })).allowed).toBe(false)
    expect(getCancelAvailability(state({ paymentStatus: 'cancelled' })).allowed).toBe(false)
  })
})

describe('WhatsApp helpers', () => {
  const baseMessage = {
    customerName: 'Ana Pérez',
    orderNumber: 1001,
    paymentStatus: 'pending' as const,
    fulfillmentStatus: 'new' as const,
    rejectReason: null,
  }

  it('builds a message per order state', () => {
    expect(buildWhatsappMessage(baseMessage)).toContain('pendiente de pago')
    expect(buildWhatsappMessage({ ...baseMessage, paymentStatus: 'proof_submitted' })).toContain(
      'Recibimos el comprobante',
    )
    expect(buildWhatsappMessage({ ...baseMessage, paymentStatus: 'paid' })).toContain(
      'Confirmamos el pago',
    )
    expect(
      buildWhatsappMessage({
        ...baseMessage,
        paymentStatus: 'rejected',
        rejectReason: 'monto incorrecto',
      }),
    ).toContain('Motivo: monto incorrecto')
    expect(
      buildWhatsappMessage({ ...baseMessage, fulfillmentStatus: 'ready_for_pickup' }),
    ).toContain('listo para retiro')
    expect(
      buildWhatsappMessage({
        ...baseMessage,
        paymentStatus: 'cancelled',
        fulfillmentStatus: 'cancelled',
      }),
    ).toContain('fue cancelado')
  })

  it('normalizes Bolivian phone numbers and builds the wa.me link', () => {
    expect(normalizeWhatsappPhone('700-111-222')).toBe('591700111222')
    expect(normalizeWhatsappPhone('591 700 111 222')).toBe('591700111222')
    expect(normalizeWhatsappPhone('')).toBeNull()
    expect(normalizeWhatsappPhone('123')).toBe('123')

    expect(buildWhatsappUrl('700-111-222', 'Hola Ana')).toBe(
      'https://wa.me/591700111222?text=Hola%20Ana',
    )
    expect(buildWhatsappUrl('', 'Hola')).toBeNull()
  })
})
