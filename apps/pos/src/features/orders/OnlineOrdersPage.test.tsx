import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { OnlineOrder } from './types'
import { OnlineOrdersPage } from './OnlineOrdersPage'

const mockUseOnlineOrders = vi.fn()

vi.mock('./queries', () => ({
  useOnlineOrders: () => mockUseOnlineOrders(),
  useOnlineOrdersRealtime: () => undefined,
}))

function order(overrides: Partial<OnlineOrder>): OnlineOrder {
  return {
    id: 'order-1',
    order_number: 1001,
    public_token: '00000000-0000-0000-0000-000000000001',
    customer_id: null,
    customer_name: 'Ana Pérez',
    customer_phone: '700-111-222',
    customer_email: null,
    delivery_method: 'pickup',
    delivery_address: null,
    doc_type: null,
    doc_number: null,
    legal_name: null,
    subtotal: 100,
    discount_total: 0,
    tax_total: 0,
    total: 100,
    promotion_code: null,
    payment_status: 'proof_submitted',
    fulfillment_status: 'new',
    expires_at: null,
    sale_id: null,
    idempotency_key: null,
    created_at: '2026-12-13T12:00:00.000Z',
    updated_at: '2026-12-13T12:00:00.000Z',
    order_payments: [{ status: 'proof_submitted' }],
    ...overrides,
  }
}

function renderPage() {
  return render(
    <MemoryRouter>
      <OnlineOrdersPage />
    </MemoryRouter>,
  )
}

describe('OnlineOrdersPage', () => {
  afterEach(() => {
    cleanup()
    mockUseOnlineOrders.mockReset()
  })

  it('filters by payment status and searches by number, customer or phone', () => {
    mockUseOnlineOrders.mockReturnValue({
      data: [
        order({}),
        order({
          id: 'order-2',
          order_number: 1002,
          customer_name: 'Beto Rojas',
          customer_phone: '701-333-444',
          payment_status: 'paid',
          order_payments: [{ status: 'paid' }],
        }),
      ],
      isLoading: false,
      error: null,
    })

    renderPage()

    expect(screen.getByRole('heading', { name: 'Pedidos online' })).toBeInTheDocument()
    expect(screen.getByText('Comprobante pendiente')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Buscar por número, cliente o teléfono'), {
      target: { value: '701-333' },
    })
    expect(screen.queryByText('#1001')).not.toBeInTheDocument()
    expect(screen.getByText('#1002')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Buscar por número, cliente o teléfono'), {
      target: { value: '' },
    })
    fireEvent.change(screen.getAllByRole('combobox')[0], {
      target: { value: 'proof_submitted' },
    })
    expect(screen.getByText('#1001')).toBeInTheDocument()
    expect(screen.queryByText('#1002')).not.toBeInTheDocument()
  })

  it('links each order to its detail page', () => {
    mockUseOnlineOrders.mockReturnValue({
      data: [order({})],
      isLoading: false,
      error: null,
    })

    renderPage()

    expect(screen.getByRole('link', { name: '#1001' })).toHaveAttribute('href', '/orders/order-1')
    expect(screen.getByRole('link', { name: 'Ana Pérez' })).toHaveAttribute(
      'href',
      '/orders/order-1',
    )
  })
})
