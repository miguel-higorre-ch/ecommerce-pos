import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CartPage from '../CartPage'
import { CartProvider } from '../../hooks/useCart'
import { CART_STORAGE_KEY, type CartState } from '../../lib/cart'
import type { StorefrontProduct } from '../../lib/types'

const apiMock = vi.hoisted(() => ({
  fetchCurrentProducts: vi.fn(),
}))

vi.mock('../../features/checkout/api', () => apiMock)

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

function seedCart(quantity = 2) {
  const cart: CartState = {
    version: 1,
    items: [
      {
        productId: 'prod-1',
        quantity,
        priceSnapshot: 45.5,
        nameSnapshot: 'Martillo',
        skuSnapshot: 'MART-001',
        unitAbbreviation: 'PZA',
        allowsFraction: false,
        availableQty: 10,
      },
    ],
    updatedAt: '2026-01-01T00:00:00.000Z',
  }

  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
}

function renderCartPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <MemoryRouter initialEntries={['/carrito']}>
          <Routes>
            <Route path="/carrito" element={<CartPage />} />
            <Route path="/checkout" element={<div>Checkout page</div>} />
            <Route path="/" element={<div>Home page</div>} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    </QueryClientProvider>,
  )
}

describe('CartPage', () => {
  beforeEach(() => {
    window.localStorage.clear()
    apiMock.fetchCurrentProducts.mockReset()
    apiMock.fetchCurrentProducts.mockResolvedValue(new Map([[product.id, product]]))
  })

  it('renders the persisted cart, estimated subtotal and checkout link', async () => {
    seedCart(2)
    renderCartPage()

    expect(await screen.findByText('Martillo')).toBeInTheDocument()
    expect(screen.getAllByText(/91,00/)).toHaveLength(2)
    expect(
      screen.getByText(/El total final lo calcula el servidor/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /continuar al checkout/i }),
    ).toHaveAttribute('href', '/checkout')
  })

  it('updates the quantity, totals and persisted cart', async () => {
    const user = userEvent.setup()
    seedCart(2)
    renderCartPage()

    const input = await screen.findByLabelText('Cantidad de Martillo')
    await user.clear(input)
    await user.type(input, '3{Enter}')

    expect(await screen.findAllByText(/136,50/)).toHaveLength(2)

    const persisted = JSON.parse(
      window.localStorage.getItem(CART_STORAGE_KEY) ?? '{}',
    ) as CartState
    expect(persisted.items[0].quantity).toBe(3)
  })

  it('removes an item and shows the empty state', async () => {
    const user = userEvent.setup()
    seedCart(1)
    renderCartPage()

    await user.click(
      await screen.findByRole('button', {
        name: /eliminar martillo del carrito/i,
      }),
    )

    expect(screen.getByText('Tu carrito está vacío.')).toBeInTheDocument()

    const persisted = JSON.parse(
      window.localStorage.getItem(CART_STORAGE_KEY) ?? '{}',
    ) as CartState
    expect(persisted.items).toEqual([])
  })

  it('notifies price changes and lets the user accept the current prices', async () => {
    const user = userEvent.setup()
    seedCart(2)
    apiMock.fetchCurrentProducts.mockResolvedValue(
      new Map([[product.id, { ...product, sale_price: 50 }]]),
    )
    renderCartPage()

    expect(
      await screen.findByText(/El precio de Martillo cambió/),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /continuar al checkout/i }),
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /usar precios actuales/i }),
    )

    expect(
      screen.getByRole('link', { name: /continuar al checkout/i }),
    ).toHaveAttribute('href', '/checkout')
    expect(screen.getAllByText(/100,00/)).toHaveLength(2)
    expect(screen.queryByText(/El precio de Martillo cambió/)).not.toBeInTheDocument()
  })

  it('warns when the product is no longer available and blocks checkout', async () => {
    seedCart(1)
    apiMock.fetchCurrentProducts.mockResolvedValue(new Map())
    renderCartPage()

    expect(
      await screen.findByText(/ya no está disponible en la tienda/i),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /continuar al checkout/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText(/Continuar al checkout/),
    ).toBeInTheDocument()
  })
})
