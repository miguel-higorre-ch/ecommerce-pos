import { formatCurrency, formatQuantity } from '@storeops/shared'
import type { StorefrontProduct } from './types'

/**
 * Cart schema version. Increment when the persisted structure changes so old
 * carts are discarded instead of being interpreted with the wrong shape.
 */
export const CART_SCHEMA_VERSION = 1

export const CART_STORAGE_KEY = 'storefront_cart'

export const MAX_QUANTITY_DECIMALS = 3

export interface CartItem {
  productId: string
  quantity: number
  priceSnapshot: number
  nameSnapshot: string
  skuSnapshot: string
  unitAbbreviation: string
  allowsFraction: boolean
  availableQty: number | null
}

export interface CartState {
  version: number
  items: CartItem[]
  updatedAt: string
}

export type CartValidationIssueType =
  | 'out_of_stock'
  | 'price_changed'
  | 'product_unavailable'

export interface CartValidationIssue {
  productId: string
  productName: string
  type: CartValidationIssueType
  message: string
  originalQuantity?: number
  availableQuantity?: number
  originalPrice?: number
  currentPrice?: number
}

export interface CartTotals {
  subtotal: number
  itemCount: number
}

export interface CartMutationResult {
  cart: CartState
  error?: string
}

/** Minimal product shape the cart needs; StorefrontProduct satisfies it. */
export type CartProductSnapshot = Pick<
  StorefrontProduct,
  | 'id'
  | 'name'
  | 'sku'
  | 'sale_price'
  | 'unit_abbreviation'
  | 'allows_fraction'
  | 'available_qty'
>

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round((value + Number.EPSILON) * factor) / factor
}

export function roundQuantity(quantity: number): number {
  return round(quantity, MAX_QUANTITY_DECIMALS)
}

export function roundMoney(amount: number): number {
  return round(amount, 2)
}

export function createEmptyCart(): CartState {
  return {
    version: CART_SCHEMA_VERSION,
    items: [],
    updatedAt: new Date().toISOString(),
  }
}

function withItems(items: CartItem[]): CartState {
  return {
    version: CART_SCHEMA_VERSION,
    items,
    updatedAt: new Date().toISOString(),
  }
}

function hasMoreThanMaxDecimals(quantity: number): boolean {
  return Math.abs(roundQuantity(quantity) - quantity) > 1e-9
}

/**
 * Validates a single quantity against the product unit rules and the last
 * known available quantity. Returns a user-facing error or null when valid.
 * `availableQty === null` means the product has no tracked stock limit.
 */
export function validateCartQuantity(input: {
  quantity: number
  allowsFraction: boolean
  availableQty?: number | null
  unitAbbreviation?: string
}): string | null {
  const { quantity, allowsFraction, availableQty = null, unitAbbreviation } = input

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return 'La cantidad debe ser mayor que cero'
  }

  if (hasMoreThanMaxDecimals(quantity)) {
    return `La cantidad admite como máximo ${MAX_QUANTITY_DECIMALS} decimales`
  }

  if (!allowsFraction && !Number.isInteger(quantity)) {
    return 'Este producto no permite cantidades fraccionarias'
  }

  if (availableQty !== null && quantity > availableQty + 1e-9) {
    const unit = unitAbbreviation ? ` ${unitAbbreviation}` : ' unidades'
    return `Solo hay ${formatQuantity(availableQty)}${unit} disponibles`
  }

  return null
}

export function calculateCartTotals(items: CartItem[]): CartTotals {
  let subtotal = 0
  let itemCount = 0

  for (const item of items) {
    subtotal += item.priceSnapshot * item.quantity
    itemCount += item.quantity
  }

  return {
    subtotal: roundMoney(subtotal),
    itemCount: roundQuantity(itemCount),
  }
}

function isValidStoredItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>

  return (
    typeof item.productId === 'string' &&
    item.productId.length > 0 &&
    typeof item.quantity === 'number' &&
    Number.isFinite(item.quantity) &&
    item.quantity > 0 &&
    typeof item.priceSnapshot === 'number' &&
    Number.isFinite(item.priceSnapshot) &&
    item.priceSnapshot >= 0 &&
    typeof item.nameSnapshot === 'string' &&
    typeof item.skuSnapshot === 'string' &&
    typeof item.unitAbbreviation === 'string' &&
    typeof item.allowsFraction === 'boolean' &&
    (item.availableQty === null ||
      (typeof item.availableQty === 'number' &&
        Number.isFinite(item.availableQty) &&
        item.availableQty >= 0))
  )
}

/**
 * Parses a persisted cart. Version mismatches and corrupt payloads reset to an
 * empty cart; individual invalid items are dropped without losing the rest.
 */
export function parseStoredCart(raw: string | null): CartState {
  if (!raw) return createEmptyCart()

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return createEmptyCart()
  }

  if (typeof parsed !== 'object' || parsed === null) return createEmptyCart()

  const candidate = parsed as Record<string, unknown>

  if (candidate.version !== CART_SCHEMA_VERSION) {
    return createEmptyCart()
  }

  if (!Array.isArray(candidate.items)) return createEmptyCart()

  const items = candidate.items.filter(isValidStoredItem).map((item) => ({
    ...item,
    quantity: roundQuantity(item.quantity),
  }))

  return {
    version: CART_SCHEMA_VERSION,
    items,
    updatedAt:
      typeof candidate.updatedAt === 'string' ? candidate.updatedAt : new Date().toISOString(),
  }
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function readCartFromStorage(storage: StorageLike | null = getDefaultStorage()): CartState {
  if (!storage) return createEmptyCart()

  try {
    return parseStoredCart(storage.getItem(CART_STORAGE_KEY))
  } catch {
    return createEmptyCart()
  }
}

export function writeCartToStorage(
  storage: StorageLike | null,
  cart: CartState,
): boolean {
  if (!storage) return false

  try {
    storage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
    return true
  } catch {
    return false
  }
}

export function addItemToCart(
  cart: CartState,
  product: CartProductSnapshot,
  quantity = 1,
): CartMutationResult {
  const existing = cart.items.find((item) => item.productId === product.id)
  const requestedQuantity = (existing?.quantity ?? 0) + quantity

  const error = validateCartQuantity({
    quantity: requestedQuantity,
    allowsFraction: product.allows_fraction,
    availableQty: product.available_qty,
    unitAbbreviation: product.unit_abbreviation,
  })

  if (error) return { cart, error }

  const nextQuantity = roundQuantity(requestedQuantity)

  if (existing) {
    return {
      cart: withItems(
        cart.items.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                quantity: nextQuantity,
                availableQty: product.available_qty,
                nameSnapshot: product.name,
                skuSnapshot: product.sku,
                unitAbbreviation: product.unit_abbreviation,
                allowsFraction: product.allows_fraction,
                // priceSnapshot is intentionally preserved so price changes are
                // detected and the user explicitly accepts them.
              }
            : item,
        ),
      ),
    }
  }

  const newItem: CartItem = {
    productId: product.id,
    quantity: nextQuantity,
    priceSnapshot: product.sale_price,
    nameSnapshot: product.name,
    skuSnapshot: product.sku,
    unitAbbreviation: product.unit_abbreviation,
    allowsFraction: product.allows_fraction,
    availableQty: product.available_qty,
  }

  return { cart: withItems([...cart.items, newItem]) }
}

export function updateCartItemQuantity(
  cart: CartState,
  productId: string,
  quantity: number,
): CartMutationResult {
  const item = cart.items.find((candidate) => candidate.productId === productId)

  if (!item) {
    return { cart, error: 'Producto no encontrado en el carrito' }
  }

  const error = validateCartQuantity({
    quantity,
    allowsFraction: item.allowsFraction,
    availableQty: item.availableQty,
    unitAbbreviation: item.unitAbbreviation,
  })

  if (error) return { cart, error }

  const nextQuantity = roundQuantity(quantity)

  return {
    cart: withItems(
      cart.items.map((candidate) =>
        candidate.productId === productId
          ? { ...candidate, quantity: nextQuantity }
          : candidate,
      ),
    ),
  }
}

export function removeCartItem(cart: CartState, productId: string): CartState {
  return withItems(cart.items.filter((item) => item.productId !== productId))
}

export function clearCartState(): CartState {
  return createEmptyCart()
}

function buildIssue(
  item: CartItem,
  type: CartValidationIssueType,
  message: string,
  extra: Partial<CartValidationIssue> = {},
): CartValidationIssue {
  return {
    productId: item.productId,
    productName: item.nameSnapshot,
    type,
    message,
    ...extra,
  }
}

/**
 * Compares every cart item with fresh catalog data. Never mutates the cart;
 * issues are reported per product so the rest of the cart is preserved.
 */
export function collectCartIssues(
  cart: CartState,
  products: CartProductSnapshot[],
): CartValidationIssue[] {
  const productsById = new Map(products.map((product) => [product.id, product]))
  const issues: CartValidationIssue[] = []

  for (const item of cart.items) {
    const product = productsById.get(item.productId)

    if (!product) {
      issues.push(
        buildIssue(
          item,
          'product_unavailable',
          `${item.nameSnapshot} ya no está disponible en la tienda.`,
        ),
      )
      continue
    }

    if (product.available_qty !== null && item.quantity > product.available_qty + 1e-9) {
      issues.push(
        buildIssue(
          item,
          'out_of_stock',
          `Solo quedan ${formatQuantity(product.available_qty)} ${product.unit_abbreviation} de ${item.nameSnapshot}.`,
          {
            originalQuantity: item.quantity,
            availableQuantity: product.available_qty,
          },
        ),
      )
    }

    if (item.priceSnapshot !== product.sale_price) {
      issues.push(
        buildIssue(
          item,
          'price_changed',
          `El precio de ${item.nameSnapshot} cambió de ${formatCurrency(item.priceSnapshot)} a ${formatCurrency(product.sale_price)}.`,
          {
            originalPrice: item.priceSnapshot,
            currentPrice: product.sale_price,
          },
        ),
      )
    }
  }

  return issues
}

/**
 * Revalidates the whole cart against fresh product data and refreshes the
 * cached availability. Every cart item is kept: issues are reported so the
 * user can decide (adjust, remove, accept price) without losing the cart.
 */
export function syncCartWithProducts(
  cart: CartState,
  products: CartProductSnapshot[],
): { cart: CartState; issues: CartValidationIssue[] } {
  const productsById = new Map(products.map((product) => [product.id, product]))

  const items = cart.items.map((item) => {
    const product = productsById.get(item.productId)
    if (!product) return item

    return {
      ...item,
      availableQty: product.available_qty,
    }
  })

  return {
    cart: withItems(items),
    issues: collectCartIssues(cart, products),
  }
}

/** Accepts the current catalog prices after the user reviews the changes. */
export function updatePriceSnapshots(
  cart: CartState,
  products: CartProductSnapshot[],
): CartState {
  const productsById = new Map(products.map((product) => [product.id, product]))

  return withItems(
    cart.items.map((item) => {
      const product = productsById.get(item.productId)
      if (!product) return item
      return { ...item, priceSnapshot: product.sale_price }
    }),
  )
}
