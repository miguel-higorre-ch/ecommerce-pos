import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CheckoutPage from '../CheckoutPage'
import type { StorefrontProduct } from '../../lib/types'
import type { CreateOrderResult } from '@storeops/validation'
import { CheckoutError } from '../../features/checkout/errors'

const cartMock = vi.hoisted(() => ({
  clearCart: vi.fn(),
  isEmpty: false,
  items: [] as Array<{
    productId: string
    quantity: number
    priceSnapshot: number
    nameSnapshot: string
    skuSnapshot: string
    unitAbbreviation: string
    allowsFraction: boolean
    availableQty: number | null
  }>,
}))

vi.mock('../../hooks/useCart', () => ({
  useCart: () => ({
    cart: {
      version: 1,
      items: cartMock.items,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    totals: {
      subtotal: cartMock.items.reduce((sum, item) => sum + item.priceSnapshot * item.quantity, 0),
      itemCount: cartMock.items.reduce((sum, item) => sum + item.quantity, 0),
    },
    addItem: vi.fn(),
    updateQuantity: vi.fn(),
    removeItem: vi.fn(),
    clearCart: cartMock.clearCart,
    validateAgainstProducts: vi.fn(),
    syncWithProducts: vi.fn(),
    isEmpty: cartMock.isEmpty,
  }),
}))

const settingsMock = vi.hoisted(() => ({
  data: undefined as { paymentMethods: string[]; pickupAddress: string } | undefined,
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
}))

vi.mock('../../features/checkout/useCheckoutSettings', () => ({
  useCheckoutSettings: () => settingsMock,
}))

const apiMock = vi.hoisted(() => ({
  createOrderRequest: vi.fn(),
  fetchCurrentProducts: vi.fn(),
}))

vi.mock('../../features/checkout/api', () => apiMock)

vi.mock('../../features/checkout/CaptchaField', () => ({
  default: ({ error, onChange }: { error?: string; onChange: (token: string) => void }) => (
    <div>
      <label>
        <input
          type="checkbox"
          aria-label="No soy un robot"
          onChange={(event) => onChange(event.target.checked ? 'test-captcha-token' : '')}
        />
        No soy un robot
      </label>
      {error ? <p role="alert">{error}</p> : null}
    </div>
  ),
}))

const product: StorefrontProduct = {
  id: 'prod-1',
  name: 'Martillo',
  sku: 'MART-001',
  sale_price: 45.5,
  description: null,
  image_blob_url: null,
  category_name: null,
  brand_name: null,
  unit_abbreviation: 'PZA',
  allows_fraction: false,
  available_qty: 10,
}

const orderResult: CreateOrderResult = {
  order_number: 1001,
  public_token: '11111111-1111-4111-8111-111111111111',
  total: 45.5,
  expires_at: null,
}

function renderCheckout() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/carrito" element={<div>Cart page</div>} />
          <Route path="/pedido/:token" element={<div>Order page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

async function fillContactAndSecurity(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/nombre completo/i), 'Ana Pérez')
  await user.type(screen.getByLabelText(/teléfono/i), '71234567')
  await user.click(screen.getByRole('radio', { name: /QR bancario/i }))
  await user.click(screen.getByLabelText(/no soy un robot/i))
}

function orderItemRow(name: string): HTMLElement {
  const row = screen.getByText(name).closest('li')
  if (!row) throw new Error(`Order item row not found for ${name}`)
  return row
}

describe('CheckoutPage', () => {
  beforeEach(() => {
    cartMock.items = [
      {
        productId: 'prod-1',
        quantity: 1,
        priceSnapshot: 45.5,
        nameSnapshot: 'Martillo',
        skuSnapshot: 'MART-001',
        unitAbbreviation: 'PZA',
        allowsFraction: false,
        availableQty: 10,
      },
    ]
    cartMock.isEmpty = false
    cartMock.clearCart.mockReset()

    settingsMock.data = {
      paymentMethods: ['manual_qr', 'pay_at_store'],
      pickupAddress: 'Av. Tienda 123',
    }
    settingsMock.isLoading = false
    settingsMock.isError = false
    settingsMock.refetch.mockReset()

    apiMock.createOrderRequest.mockReset()
    apiMock.fetchCurrentProducts.mockReset()
    apiMock.fetchCurrentProducts.mockResolvedValue(new Map([[product.id, product]]))
  })

  it('renders contact, delivery, optional fiscal, payment and captcha fields', () => {
    renderCheckout()

    expect(screen.getByRole('heading', { name: /finalizar pedido/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/nombre completo/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/teléfono/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/correo electrónico/i)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /retiro en tienda/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /envío a domicilio/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/tipo de documento/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/número de documento/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/razón social/i)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /QR bancario/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /pago en tienda/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/no soy un robot/i)).toBeInTheDocument()
    expect(screen.getByText('Av. Tienda 123')).toBeInTheDocument()
  })

  it('creates the order without optional fiscal data and redirects to the order page', async () => {
    const user = userEvent.setup()
    apiMock.createOrderRequest.mockResolvedValue(orderResult)
    renderCheckout()

    await fillContactAndSecurity(user)
    await user.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    expect(await screen.findByText('Order page')).toBeInTheDocument()
    expect(cartMock.clearCart).toHaveBeenCalledTimes(1)
    expect(apiMock.createOrderRequest).toHaveBeenCalledTimes(1)

    const [payload, idempotencyKey] = apiMock.createOrderRequest.mock.calls[0]
    expect(payload).toMatchObject({
      customer_name: 'Ana Pérez',
      customer_phone: '71234567',
      delivery_method: 'pickup',
      payment_method: 'manual_qr',
      items: [{ product_id: 'prod-1', quantity: 1 }],
    })
    expect(payload.customer_email).toBeUndefined()
    expect(payload.delivery_address).toBeUndefined()
    expect(payload.doc_type).toBeUndefined()
    expect(payload.doc_number).toBeUndefined()
    expect(payload.legal_name).toBeUndefined()
    expect(payload.captcha_token).toEqual(expect.any(String))
    expect(payload.captcha_token.length).toBeGreaterThan(0)
    expect(idempotencyKey).toEqual(expect.any(String))
  })

  it('does not create two orders when the confirm button is clicked twice', async () => {
    const user = userEvent.setup()
    let resolveCreate: ((value: CreateOrderResult) => void) | undefined
    apiMock.createOrderRequest.mockReturnValue(
      new Promise<CreateOrderResult>((resolve) => {
        resolveCreate = resolve
      }),
    )
    renderCheckout()

    await fillContactAndSecurity(user)
    const confirm = screen.getByRole('button', { name: /confirmar pedido/i })
    await user.click(confirm)
    await user.click(confirm)

    expect(apiMock.createOrderRequest).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveCreate?.(orderResult)
    })

    expect(await screen.findByText('Order page')).toBeInTheDocument()
    expect(cartMock.clearCart).toHaveBeenCalledTimes(1)
  })

  it('shows server stock errors next to the affected product', async () => {
    const user = userEvent.setup()
    apiMock.createOrderRequest.mockRejectedValue(
      new CheckoutError('out_of_stock', 'No hay stock suficiente para completar el pedido.', [
        {
          type: 'out_of_stock',
          sku: 'MART-001',
          availableQuantity: 1,
          requestedQuantity: 3,
          message: 'Solo hay 1 unidades disponibles de este producto.',
        },
      ]),
    )
    renderCheckout()

    await fillContactAndSecurity(user)
    await user.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    const message = await screen.findByText('Solo hay 1 unidades disponibles de este producto.')
    expect(
      within(orderItemRow('Martillo')).getByText(message.textContent ?? ''),
    ).toBeInTheDocument()
    expect(screen.queryByText('Order page')).not.toBeInTheDocument()
    expect(cartMock.clearCart).not.toHaveBeenCalled()
  })

  it('revalidates stock before calling the RPC and shows the issue per product', async () => {
    const user = userEvent.setup()
    apiMock.fetchCurrentProducts.mockResolvedValue(
      new Map([[product.id, { ...product, available_qty: 1 }]]),
    )
    renderCheckout()
    cartMock.items[0].quantity = 3

    await fillContactAndSecurity(user)
    await user.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    const message = await screen.findByText(/Solo quedan 1 PZA de Martillo/)
    expect(
      within(orderItemRow('Martillo')).getByText(message.textContent ?? ''),
    ).toBeInTheDocument()
    expect(apiMock.createOrderRequest).not.toHaveBeenCalled()
  })

  it('requires an address for delivery and sends it with the order', async () => {
    const user = userEvent.setup()
    apiMock.createOrderRequest.mockResolvedValue(orderResult)
    renderCheckout()

    await fillContactAndSecurity(user)
    await user.click(screen.getByRole('radio', { name: /envío a domicilio/i }))
    await user.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    expect(await screen.findByText('Ingresa la dirección de entrega')).toBeInTheDocument()
    expect(apiMock.createOrderRequest).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/dirección de entrega/i), 'Av. Siempre Viva 123')
    await user.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    expect(await screen.findByText('Order page')).toBeInTheDocument()
    const [payload] = apiMock.createOrderRequest.mock.calls[0]
    expect(payload).toMatchObject({
      delivery_method: 'delivery',
      delivery_address: 'Av. Siempre Viva 123',
    })
  })

  it('reuses the same idempotency key when retrying after a failure', async () => {
    const user = userEvent.setup()
    apiMock.createOrderRequest
      .mockRejectedValueOnce(new Error('network timeout'))
      .mockResolvedValueOnce(orderResult)
    renderCheckout()

    await fillContactAndSecurity(user)
    await user.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    expect(await screen.findByText(/No pudimos conectar con la tienda/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    expect(await screen.findByText('Order page')).toBeInTheDocument()
    expect(apiMock.createOrderRequest).toHaveBeenCalledTimes(2)
    const firstKey = apiMock.createOrderRequest.mock.calls[0][1]
    const secondKey = apiMock.createOrderRequest.mock.calls[1][1]
    expect(secondKey).toBe(firstKey)
  })

  it('sends optional fiscal data when the customer fills it in', async () => {
    const user = userEvent.setup()
    apiMock.createOrderRequest.mockResolvedValue(orderResult)
    renderCheckout()

    await fillContactAndSecurity(user)
    await user.selectOptions(screen.getByLabelText(/tipo de documento/i), 'NIT')
    await user.type(screen.getByLabelText(/número de documento/i), '123456789')
    await user.type(screen.getByLabelText(/razón social/i), 'Ferretería de Prueba')
    await user.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    expect(await screen.findByText('Order page')).toBeInTheDocument()
    const [payload] = apiMock.createOrderRequest.mock.calls[0]
    expect(payload).toMatchObject({
      doc_type: 'NIT',
      doc_number: '123456789',
      legal_name: 'Ferretería de Prueba',
    })
  })

  it('shows an empty state when the cart has no items', () => {
    cartMock.isEmpty = true
    cartMock.items = []
    renderCheckout()

    expect(screen.getByText('Tu carrito está vacío')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /ver catálogo/i })).toHaveAttribute('href', '/')
  })
})
