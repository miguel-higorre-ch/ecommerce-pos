import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { CartProvider, useCart } from './useCart'
import {
  CART_STORAGE_KEY,
  type CartProductSnapshot,
  type CartState,
} from '../lib/cart'

function makeProduct(
  overrides: Partial<CartProductSnapshot> = {},
): CartProductSnapshot {
  return {
    id: 'prod-1',
    name: 'Martillo',
    sku: 'MART-001',
    sale_price: 45.5,
    unit_abbreviation: 'PZA',
    allows_fraction: false,
    available_qty: 10,
    ...overrides,
  }
}

function wrapper({ children }: { children: ReactNode }) {
  return <CartProvider>{children}</CartProvider>
}

function renderCart() {
  return renderHook(() => useCart(), { wrapper })
}

function readPersistedCart(): CartState {
  const raw = window.localStorage.getItem(CART_STORAGE_KEY)
  if (!raw) throw new Error('Cart was not persisted')
  return JSON.parse(raw) as CartState
}

describe('useCart', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('starts empty when there is nothing persisted', () => {
    const { result } = renderCart()

    expect(result.current.cart.items).toEqual([])
    expect(result.current.totals).toEqual({ subtotal: 0, itemCount: 0 })
    expect(result.current.isEmpty).toBe(true)
  })

  it('adds a product, computes totals and persists the cart', () => {
    const { result } = renderCart()

    act(() => {
      const outcome = result.current.addItem(makeProduct(), 2)
      expect(outcome.error).toBeUndefined()
    })

    expect(result.current.cart.items).toHaveLength(1)
    expect(result.current.cart.items[0].quantity).toBe(2)
    expect(result.current.totals).toEqual({ subtotal: 91, itemCount: 2 })
    expect(result.current.isEmpty).toBe(false)

    const persisted = readPersistedCart()
    expect(persisted.version).toBe(1)
    expect(persisted.items).toHaveLength(1)
    expect(persisted.items[0]).toMatchObject({
      productId: 'prod-1',
      quantity: 2,
      priceSnapshot: 45.5,
    })
  })

  it('accumulates quantity when the same product is added twice', () => {
    const { result } = renderCart()

    act(() => {
      result.current.addItem(makeProduct(), 1)
    })
    act(() => {
      result.current.addItem(makeProduct(), 3)
    })

    expect(result.current.cart.items).toHaveLength(1)
    expect(result.current.cart.items[0].quantity).toBe(4)
  })

  it('returns an error and keeps the cart untouched when stock is insufficient', () => {
    const { result } = renderCart()

    act(() => {
      result.current.addItem(makeProduct({ available_qty: 2 }), 2)
    })

    let error: string | undefined
    act(() => {
      error = result.current.addItem(makeProduct({ available_qty: 2 }), 1).error
    })

    expect(error).toMatch(/Solo hay 2 PZA disponibles/)
    expect(result.current.cart.items[0].quantity).toBe(2)
  })

  it('enforces fraction rules', () => {
    const { result } = renderCart()

    let rejected: string | undefined
    act(() => {
      rejected = result.current.addItem(makeProduct(), 1.5).error
    })
    expect(rejected).toMatch(/fraccionarias/i)

    act(() => {
      const outcome = result.current.addItem(
        makeProduct({
          id: 'cable',
          allows_fraction: true,
          unit_abbreviation: 'm',
        }),
        2.5,
      )
      expect(outcome.error).toBeUndefined()
    })

    expect(result.current.cart.items[0].quantity).toBe(2.5)
    expect(result.current.totals.subtotal).toBe(113.75)
  })

  it('loads a persisted cart and calculates its totals', () => {
    const stored: CartState = {
      version: 1,
      items: [
        {
          productId: 'prod-1',
          quantity: 3,
          priceSnapshot: 15,
          nameSnapshot: 'Producto 1',
          skuSnapshot: 'PRO-1',
          unitAbbreviation: 'PZA',
          allowsFraction: false,
          availableQty: 10,
        },
      ],
      updatedAt: '2026-01-01T00:00:00.000Z',
    }
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(stored))

    const { result } = renderCart()

    expect(result.current.cart.items).toHaveLength(1)
    expect(result.current.cart.items[0].quantity).toBe(3)
    expect(result.current.totals).toEqual({ subtotal: 45, itemCount: 3 })
  })

  it('resets a cart persisted with an old schema version', () => {
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        version: 0,
        items: [{ productId: 'legacy' }],
        updatedAt: '2025-01-01T00:00:00.000Z',
      }),
    )

    const { result } = renderCart()

    expect(result.current.cart.version).toBe(1)
    expect(result.current.cart.items).toEqual([])
  })

  it('recovers from corrupt persisted JSON', () => {
    window.localStorage.setItem(CART_STORAGE_KEY, '{not valid json')

    const { result } = renderCart()

    expect(result.current.cart.items).toEqual([])
    expect(result.current.isEmpty).toBe(true)
  })

  it('updates quantities and rejects values above stock', () => {
    const { result } = renderCart()

    act(() => {
      result.current.addItem(makeProduct({ available_qty: 5 }), 1)
    })

    act(() => {
      const outcome = result.current.updateQuantity('prod-1', 4)
      expect(outcome.error).toBeUndefined()
    })
    expect(result.current.cart.items[0].quantity).toBe(4)

    let error: string | undefined
    act(() => {
      error = result.current.updateQuantity('prod-1', 6).error
    })
    expect(error).toMatch(/Solo hay 5 PZA disponibles/)
    expect(result.current.cart.items[0].quantity).toBe(4)

    expect(readPersistedCart().items[0].quantity).toBe(4)
  })

  it('removes items and clears the cart, persisting every change', () => {
    const { result } = renderCart()

    act(() => {
      result.current.addItem(makeProduct(), 1)
      result.current.addItem(makeProduct({ id: 'prod-2', name: 'Clavo' }), 1)
    })
    expect(result.current.cart.items).toHaveLength(2)

    act(() => {
      result.current.removeItem('prod-1')
    })
    expect(result.current.cart.items.map((item) => item.productId)).toEqual([
      'prod-2',
    ])
    expect(readPersistedCart().items).toHaveLength(1)

    act(() => {
      result.current.clearCart()
    })
    expect(result.current.cart.items).toEqual([])
    expect(readPersistedCart().items).toEqual([])
  })

  it('reports issues without losing the rest of the cart and refreshes availability', () => {
    const { result } = renderCart()

    act(() => {
      result.current.addItem(makeProduct({ id: 'prod-1', available_qty: 10 }), 2)
      result.current.addItem(makeProduct({ id: 'prod-2', name: 'Clavo', available_qty: 10 }), 1)
    })

    let issues: ReturnType<typeof result.current.syncWithProducts>['issues'] = []
    act(() => {
      const outcome = result.current.syncWithProducts([
        makeProduct({ id: 'prod-1', available_qty: 1, sale_price: 50 }),
        makeProduct({ id: 'prod-2', name: 'Clavo', available_qty: 10 }),
      ])
      issues = outcome.issues
    })

    expect(result.current.cart.items).toHaveLength(2)
    expect(issues.map((issue) => issue.type)).toEqual([
      'out_of_stock',
      'price_changed',
    ])

    // Availability was refreshed, so quantity edits validate against it.
    let error: string | undefined
    act(() => {
      error = result.current.updateQuantity('prod-1', 2).error
    })
    expect(error).toMatch(/Solo hay 1 PZA disponibles/)
  })

  it('accepts current prices and clears price issues', () => {
    const { result } = renderCart()

    act(() => {
      result.current.addItem(makeProduct({ sale_price: 40 }), 1)
    })

    const currentProduct = makeProduct({ sale_price: 50 })

    act(() => {
      result.current.syncWithProducts([currentProduct])
    })
    expect(result.current.validateAgainstProducts([currentProduct])).toHaveLength(1)

    act(() => {
      result.current.acceptCurrentPrices([currentProduct])
    })

    expect(result.current.cart.items[0].priceSnapshot).toBe(50)
    expect(result.current.validateAgainstProducts([currentProduct])).toEqual([])
  })

  it('flags unavailable products during validation', () => {
    const { result } = renderCart()

    act(() => {
      result.current.addItem(makeProduct(), 1)
    })

    const issues = result.current.validateAgainstProducts([])

    expect(issues).toHaveLength(1)
    expect(issues[0].type).toBe('product_unavailable')
  })
})
