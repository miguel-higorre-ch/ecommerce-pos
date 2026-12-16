import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { OnlineOrderDetail } from './types'
import { OrderDetailPage } from './OrderDetailPage'

const mocks = vi.hoisted(() => ({
  useOnlineOrder: vi.fn(),
  usePaymentProofUrl: vi.fn(),
  review: { mutateAsync: vi.fn() },
  markPaid: { mutateAsync: vi.fn() },
  updateFulfillment: { mutateAsync: vi.fn() },
  cancel: { mutateAsync: vi.fn() },
}))

vi.mock('./queries', () => ({
  useOnlineOrder: mocks.useOnlineOrder,
  useOnlineOrdersRealtime: () => undefined,
  usePaymentProofUrl: mocks.usePaymentProofUrl,
  useReviewOrderPayment: () => mocks.review,
  useMarkOrderPaidAtStore: () => mocks.markPaid,
  useUpdateOrderFulfillment: () => mocks.updateFulfillment,
  useCancelOrder: () => mocks.cancel,
}))

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve
    reject = promiseReject
  })
  return { promise, resolve, reject }
}

type PaymentRow = OnlineOrderDetail['order_payments'][number]

function payment(overrides: Partial<PaymentRow> = {}): PaymentRow {
  return {
    id: 'payment-1',
    order_id: 'order-1',
    provider: 'manual_transfer',
    collection_method: null,
    amount: 219,
    status: 'proof_submitted',
    proof_path: null,
    provider_ref: null,
    reject_reason: null,
    reviewed_by: null,
    reviewed_at: null,
    created_at: '2026-12-13T12:00:00.000Z',
    ...overrides,
  }
}

function order(overrides: Partial<OnlineOrderDetail> = {}): OnlineOrderDetail {
  return {
    id: 'order-1',
    order_number: 1001,
    public_token: '00000000-0000-0000-0000-000000000001',
    customer_id: null,
    customer_name: 'Ana Pérez',
    customer_phone: '700-111-222',
    customer_email: 'ana@example.com',
    delivery_method: 'pickup',
    delivery_address: null,
    doc_type: 'CI',
    doc_number: '1234567',
    legal_name: null,
    subtotal: 219,
    discount_total: 0,
    tax_total: 0,
    total: 219,
    promotion_code: null,
    payment_status: 'proof_submitted',
    fulfillment_status: 'new',
    expires_at: null,
    sale_id: null,
    idempotency_key: 'e2e-order-1',
    created_at: '2026-12-13T12:00:00.000Z',
    updated_at: '2026-12-13T12:00:00.000Z',
    order_items: [
      {
        id: 'item-1',
        order_id: 'order-1',
        product_id: 'product-1',
        sku_snapshot: 'HER-001',
        name_snapshot: 'Martillo de uña 16 oz',
        quantity: 1,
        unit_price: 219,
        line_total: 219,
      },
    ],
    order_payments: [payment()],
    ...overrides,
  }
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/orders/order-1']}>
      <Routes>
        <Route path="/orders/:orderId" element={<OrderDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('OrderDetailPage', () => {
  beforeEach(() => {
    mocks.useOnlineOrder.mockReturnValue({ data: order(), isLoading: false, error: null })
    mocks.usePaymentProofUrl.mockReturnValue({
      data: null,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    })
    mocks.review.mutateAsync.mockResolvedValue('sale-1')
    mocks.markPaid.mutateAsync.mockResolvedValue('sale-1')
    mocks.updateFulfillment.mutateAsync.mockResolvedValue(undefined)
    mocks.cancel.mutateAsync.mockResolvedValue(undefined)
  })

  afterEach(() => {
    cleanup()
    mocks.useOnlineOrder.mockReset()
    mocks.usePaymentProofUrl.mockReset()
    mocks.review.mutateAsync.mockReset()
    mocks.markPaid.mutateAsync.mockReset()
    mocks.updateFulfillment.mutateAsync.mockReset()
    mocks.cancel.mutateAsync.mockReset()
  })

  it('shows customer data, items, the highlighted amount and the proof review actions', () => {
    renderPage()

    expect(screen.getByRole('heading', { name: 'Pedido #1001' })).toBeInTheDocument()
    expect(screen.getAllByText('Ana Pérez').length).toBeGreaterThan(0)
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()
    expect(screen.getByText('CI · 1234567')).toBeInTheDocument()
    expect(screen.getByText('Martillo de uña 16 oz')).toBeInTheDocument()
    expect(screen.getByText('HER-001')).toBeInTheDocument()
    expect(screen.getAllByText('Bs 219,00').length).toBeGreaterThan(0)
    expect(screen.getByText('Monto esperado')).toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Aprobar pago' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rechazar comprobante' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cobrado en tienda' })).not.toBeInTheDocument()

    const prepare = screen.getByRole('button', { name: 'Marcar preparando' })
    expect(prepare).toBeDisabled()
    expect(screen.getByText(/Confirma el pago o registra el cobro/)).toBeInTheDocument()
  })

  it('confirms approval once even when the button is clicked twice, then calls the RPC once', async () => {
    const pending = deferred<string | null>()
    mocks.review.mutateAsync.mockReturnValue(pending.promise)

    renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Aprobar pago' }))
    expect(
      screen.getByText(/Al aprobar se genera la venta y se descuenta el stock real/),
    ).toBeInTheDocument()
    expect(mocks.review.mutateAsync).not.toHaveBeenCalled()

    const confirm = screen.getByRole('button', { name: 'Confirmar aprobación' })
    fireEvent.click(confirm)
    fireEvent.click(confirm)

    expect(mocks.review.mutateAsync).toHaveBeenCalledTimes(1)
    expect(mocks.review.mutateAsync).toHaveBeenCalledWith({ approve: true })

    await act(async () => {
      pending.resolve('sale-1')
    })

    expect(screen.queryByRole('button', { name: 'Confirmar aprobación' })).not.toBeInTheDocument()
  })

  it('requires a reason before rejecting a proof', () => {
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Rechazar comprobante' }))
    const confirm = screen.getByRole('button', { name: 'Confirmar rechazo' })
    expect(confirm).toBeDisabled()

    fireEvent.change(screen.getByLabelText('Motivo del rechazo (obligatorio)'), {
      target: { value: 'El monto no coincide con el abono.' },
    })
    expect(confirm).toBeEnabled()

    fireEvent.click(confirm)
    expect(mocks.review.mutateAsync).toHaveBeenCalledWith({
      approve: false,
      reason: 'El monto no coincide con el abono.',
    })
  })

  it('surfaces RPC errors without losing the order view', async () => {
    mocks.review.mutateAsync.mockRejectedValue(
      new Error('pago_no_coincide: el pago no coincide con el total del pedido'),
    )

    renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Aprobar pago' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar aprobación' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('pago_no_coincide: el pago no coincide con el total del pedido')
    expect(screen.getByRole('heading', { name: 'Pedido #1001' })).toBeInTheDocument()
  })

  it('lets staff choose the collection method for pay-at-store orders', async () => {
    mocks.useOnlineOrder.mockReturnValue({
      data: order({
        payment_status: 'pending',
        order_payments: [payment({ id: 'pay-store', provider: 'pay_at_store', status: 'pending' })],
      }),
      isLoading: false,
      error: null,
    })

    renderPage()

    expect(screen.queryByRole('button', { name: 'Aprobar pago' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rechazar comprobante' })).not.toBeInTheDocument()
    expect(screen.getByText('Pago en tienda: no requiere comprobante.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Marcar preparando' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Cobrado en tienda' }))
    fireEvent.change(screen.getByLabelText('Método de cobro'), { target: { value: 'CARD' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar cobro' }))

    expect(mocks.markPaid.mutateAsync).toHaveBeenCalledWith('CARD')
  })

  it('hides payment actions and cancellation once a sale exists', () => {
    mocks.useOnlineOrder.mockReturnValue({
      data: order({
        payment_status: 'paid',
        sale_id: 'sale-1',
        order_payments: [payment({ status: 'paid' })],
      }),
      isLoading: false,
      error: null,
    })

    renderPage()

    expect(screen.getByText('Pago confirmado.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Aprobar pago' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rechazar comprobante' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cobrado en tienda' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar pedido' })).toBeDisabled()
    expect(screen.getByText(/Una venta pagada no se puede cancelar/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver venta' })).toHaveAttribute('href', '/sales/sale-1')
    expect(screen.getByRole('button', { name: 'Marcar preparando' })).toBeEnabled()
  })

  it('renders the temporary signed proof URL', () => {
    mocks.useOnlineOrder.mockReturnValue({
      data: order({
        order_payments: [payment({ proof_path: 'orders/1001/proof.jpg' })],
      }),
      isLoading: false,
      error: null,
    })
    mocks.usePaymentProofUrl.mockReturnValue({
      data: 'https://local.example/storage/proof.jpg?token=abc',
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    })

    renderPage()

    expect(mocks.usePaymentProofUrl).toHaveBeenCalledWith('orders/1001/proof.jpg')
    expect(screen.getByRole('link', { name: 'Abrir comprobante' })).toHaveAttribute(
      'href',
      'https://local.example/storage/proof.jpg?token=abc',
    )
    expect(screen.getByText('El enlace firmado vence en 5 minutos.')).toBeInTheDocument()
  })

  it('builds a state-specific wa.me link', () => {
    renderPage()

    const whatsapp = screen.getByRole('link', { name: 'Avisar por WhatsApp' })
    const href = whatsapp.getAttribute('href') ?? ''
    expect(href).toMatch(/^https:\/\/wa\.me\/591700111222\?text=/)
    expect(decodeURIComponent(href)).toContain('Recibimos el comprobante de tu pedido #1001')
  })

  it('shows the rejection reason to staff', () => {
    mocks.useOnlineOrder.mockReturnValue({
      data: order({
        payment_status: 'rejected',
        order_payments: [
          payment({
            status: 'rejected',
            reject_reason: 'El comprobante está ilegible.',
            reviewed_at: '2026-12-13T13:00:00.000Z',
          }),
        ],
      }),
      isLoading: false,
      error: null,
    })

    renderPage()

    const history = screen.getByRole('heading', { name: 'Historial de pagos' }).closest('div')
    expect(history).not.toBeNull()
    expect(
      within(history as HTMLElement).getByText('El comprobante está ilegible.'),
    ).toBeInTheDocument()
    expect(screen.getAllByText('El comprobante está ilegible.').length).toBeGreaterThan(0)
  })
})
