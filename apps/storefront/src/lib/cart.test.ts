import { describe, expect, it } from 'vitest'
import {
  CART_STORAGE_KEY,
  addItemToCart,
  calculateCartTotals,
  clearCartState,
  collectCartIssues,
  createEmptyCart,
  parseStoredCart,
  readCartFromStorage,
  removeCartItem,
  syncCartWithProducts,
  updateCartItemQuantity,
  updatePriceSnapshots,
  writeCartToStorage,
  type CartItem,
  type CartProductSnapshot,
  type CartState,
} from './cart'

function makeItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    productId: 'prod-1',
    quantity: 2,
    priceSnapshot: 10,
    nameSnapshot: 'Producto 1',
    skuSnapshot: 'PRO-1',
    unitAbbreviation: 'PZA',
    allowsFraction: false,
    availableQty: 10,
    ...overrides,
  }
}

function makeCart(items: CartItem[]): CartState {
  return {
    version: 1,
    items,
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

function makeProduct(
  overrides: Partial<CartProductSnapshot> = {},
): CartProductSnapshot {
  return {
    id: 'prod-1',
    name: 'Producto 1',
    sku: 'PRO-1',
    sale_price: 10,
    unit_abbreviation: 'PZA',
    allows_fraction: false,
    available_qty: 10,
    ...overrides,
  }
}

function makeStorage() {
  const store = new Map<string, string>()

  return {
    store,
    storage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
      removeItem: (key: string) => {
        store.delete(key)
      },
    },
  }
}

describe('calculateCartTotals', () => {
  it('sums integer quantities', () => {
    const cart = makeCart([
      makeItem({ productId: 'a', quantity: 2, priceSnapshot: 10 }),
      makeItem({ productId: 'b', quantity: 3, priceSnapshot: 20 }),
    ])

    expect(calculateCartTotals(cart.items)).toEqual({
      subtotal: 80,
      itemCount: 5,
    })
  })

  it('supports fractional quantities and rounds money to two decimals', () => {
    const cart = makeCart([
      makeItem({
        productId: 'a',
        quantity: 2.5,
        priceSnapshot: 10,
        allowsFraction: true,
        unitAbbreviation: 'Litro',
      }),
      makeItem({ productId: 'b', quantity: 3, priceSnapshot: 0.1 }),
    ])

    expect(calculateCartTotals(cart.items)).toEqual({
      subtotal: 25.3,
      itemCount: 5.5,
    })
  })

  it('returns zero for an empty cart', () => {
    expect(calculateCartTotals([])).toEqual({ subtotal: 0, itemCount: 0 })
  })
})

describe('addItemToCart', () => {
  it('adds a new item and snapshots the product data', () => {
    const result = addItemToCart(createEmptyCart(), makeProduct(), 2)

    expect(result.error).toBeUndefined()
    expect(result.cart.items).toEqual([
      {
        productId: 'prod-1',
        quantity: 2,
        priceSnapshot: 10,
        nameSnapshot: 'Producto 1',
        skuSnapshot: 'PRO-1',
        unitAbbreviation: 'PZA',
        allowsFraction: false,
        availableQty: 10,
      },
    ])
  })

  it('accumulates quantity for an existing product but keeps the price snapshot', () => {
    const cart = makeCart([makeItem({ quantity: 2, priceSnapshot: 8 })])

    const result = addItemToCart(cart, makeProduct({ sale_price: 12 }), 3)

    expect(result.error).toBeUndefined()
    expect(result.cart.items).toHaveLength(1)
    expect(result.cart.items[0].quantity).toBe(5)
    expect(result.cart.items[0].priceSnapshot).toBe(8)
  })

  it('rejects fractional quantities for products without fractions', () => {
    const result = addItemToCart(createEmptyCart(), makeProduct(), 1.5)

    expect(result.error).toMatch(/fraccionarias/i)
    expect(result.cart.items).toHaveLength(0)
  })

  it('allows fractional quantities when the product allows them', () => {
    const result = addItemToCart(
      createEmptyCart(),
      makeProduct({ allows_fraction: true, unit_abbreviation: 'm' }),
      2.5,
    )

    expect(result.error).toBeUndefined()
    expect(result.cart.items[0].quantity).toBe(2.5)
  })

  it('rejects quantities above available stock, including existing quantity', () => {
    const cart = makeCart([makeItem({ quantity: 8, availableQty: 10 })])

    const result = addItemToCart(cart, makeProduct(), 3)

    expect(result.error).toMatch(/Solo hay 10 PZA disponibles/)
    expect(result.cart.items[0].quantity).toBe(8)
  })

  it('rejects quantities with more than three decimals', () => {
    const result = addItemToCart(
      createEmptyCart(),
      makeProduct({ allows_fraction: true }),
      1.2345,
    )

    expect(result.error).toMatch(/3 decimales/)
  })

  it('rejects zero and negative quantities', () => {
    expect(addItemToCart(createEmptyCart(), makeProduct(), 0).error).toMatch(
      /mayor que cero/,
    )
    expect(addItemToCart(createEmptyCart(), makeProduct(), -1).error).toMatch(
      /mayor que cero/,
    )
  })
})

describe('updateCartItemQuantity', () => {
  it('updates an existing item', () => {
    const cart = makeCart([makeItem({ quantity: 2 })])

    const result = updateCartItemQuantity(cart, 'prod-1', 4)

    expect(result.error).toBeUndefined()
    expect(result.cart.items[0].quantity).toBe(4)
  })

  it('rejects quantities above the cached stock', () => {
    const cart = makeCart([makeItem({ quantity: 2, availableQty: 3 })])

    const result = updateCartItemQuantity(cart, 'prod-1', 5)

    expect(result.error).toMatch(/Solo hay 3 PZA disponibles/)
    expect(result.cart.items[0].quantity).toBe(2)
  })

  it('rejects fractional quantities for products without fractions', () => {
    const cart = makeCart([makeItem({ allowsFraction: false })])

    const result = updateCartItemQuantity(cart, 'prod-1', 2.5)

    expect(result.error).toMatch(/fraccionarias/i)
  })

  it('reports unknown products', () => {
    const result = updateCartItemQuantity(createEmptyCart(), 'missing', 1)

    expect(result.error).toMatch(/no encontrado/)
  })
})

describe('removeCartItem and clearCartState', () => {
  it('removes only the requested product', () => {
    const cart = makeCart([
      makeItem({ productId: 'a' }),
      makeItem({ productId: 'b' }),
    ])

    const result = removeCartItem(cart, 'a')

    expect(result.items.map((item) => item.productId)).toEqual(['b'])
  })

  it('clears every item', () => {
    const cart = makeCart([makeItem(), makeItem({ productId: 'b' })])
    expect(clearCartState().items).toEqual([])
    expect(cart.items).toHaveLength(2)
  })
})

describe('parseStoredCart', () => {
  it('returns an empty cart for empty or corrupt payloads', () => {
    expect(parseStoredCart(null).items).toEqual([])
    expect(parseStoredCart('not-json').items).toEqual([])
    expect(parseStoredCart('null').items).toEqual([])
    expect(parseStoredCart('[]').items).toEqual([])
  })

  it('resets the cart when the schema version does not match', () => {
    const raw = JSON.stringify({
      version: 0,
      items: [makeItem()],
      updatedAt: '2026-01-01T00:00:00.000Z',
    })

    expect(parseStoredCart(raw).items).toEqual([])
  })

  it('keeps valid items and drops invalid ones', () => {
    const raw = JSON.stringify({
      version: 1,
      items: [
        makeItem({ productId: 'valid' }),
        { productId: 'invalid', quantity: 'two' },
        { ...makeItem({ productId: 'valid-2' }), quantity: 2.5001 },
      ],
      updatedAt: '2026-01-02T00:00:00.000Z',
    })

    const parsed = parseStoredCart(raw)

    expect(parsed.items.map((item) => item.productId)).toEqual([
      'valid',
      'valid-2',
    ])
    expect(parsed.items[1].quantity).toBe(2.5)
    expect(parsed.updatedAt).toBe('2026-01-02T00:00:00.000Z')
  })
})

describe('storage helpers', () => {
  it('writes and reads a cart roundtrip', () => {
    const { storage } = makeStorage()
    const cart = makeCart([makeItem()])

    expect(writeCartToStorage(storage, cart)).toBe(true)
    expect(readCartFromStorage(storage)).toEqual(cart)
  })

  it('returns an empty cart when reading fails', () => {
    const storage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    }

    expect(readCartFromStorage(storage).items).toEqual([])
  })

  it('reports a failed write without throwing', () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota exceeded')
      },
      removeItem: () => undefined,
    }

    expect(writeCartToStorage(storage, createEmptyCart())).toBe(false)
  })
})

describe('collectCartIssues', () => {
  it('returns no issues when stock and prices match', () => {
    const cart = makeCart([makeItem()])
    expect(collectCartIssues(cart, [makeProduct()])).toEqual([])
  })

  it('reports out_of_stock when quantity exceeds availability', () => {
    const cart = makeCart([
      makeItem({ quantity: 5, availableQty: 3, priceSnapshot: 10 }),
    ])

    const issues = collectCartIssues(cart, [makeProduct({ available_qty: 3 })])

    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({
      type: 'out_of_stock',
      productId: 'prod-1',
      originalQuantity: 5,
      availableQuantity: 3,
    })
  })

  it('reports price changes', () => {
    const cart = makeCart([makeItem({ priceSnapshot: 10 })])

    const issues = collectCartIssues(cart, [makeProduct({ sale_price: 15 })])

    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({
      type: 'price_changed',
      originalPrice: 10,
      currentPrice: 15,
    })
  })

  it('reports products that disappeared from the catalog', () => {
    const cart = makeCart([makeItem({ productId: 'gone' })])

    const issues = collectCartIssues(cart, [])

    expect(issues).toHaveLength(1)
    expect(issues[0].type).toBe('product_unavailable')
  })
})

describe('syncCartWithProducts', () => {
  it('refreshes availability and keeps every item, including unavailable ones', () => {
    const cart = makeCart([
      makeItem({ productId: 'a', quantity: 2, availableQty: 10 }),
      makeItem({ productId: 'gone', quantity: 1 }),
    ])

    const result = syncCartWithProducts(cart, [
      makeProduct({ id: 'a', available_qty: 4 }),
    ])

    expect(result.cart.items).toHaveLength(2)
    expect(result.cart.items[0].availableQty).toBe(4)
    expect(result.issues.map((issue) => issue.type)).toEqual([
      'product_unavailable',
    ])
  })
})

describe('updatePriceSnapshots', () => {
  it('accepts current catalog prices without touching unknown products', () => {
    const cart = makeCart([
      makeItem({ productId: 'a', priceSnapshot: 10 }),
      makeItem({ productId: 'gone', priceSnapshot: 7 }),
    ])

    const updated = updatePriceSnapshots(cart, [
      makeProduct({ id: 'a', sale_price: 15 }),
    ])

    expect(updated.items[0].priceSnapshot).toBe(15)
    expect(updated.items[1].priceSnapshot).toBe(7)
  })
})

describe('writeCartToStorage keys', () => {
  it('uses the documented storage key', () => {
    const { store, storage } = makeStorage()
    writeCartToStorage(storage, createEmptyCart())
    expect(store.has(CART_STORAGE_KEY)).toBe(true)
  })
})
