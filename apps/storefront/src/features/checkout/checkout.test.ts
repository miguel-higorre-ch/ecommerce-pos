import { describe, expect, it } from 'vitest'
import type { CartItem } from '../../lib/cart'
import type { StorefrontProduct } from '../../lib/types'
import { validateCartItems, cartIssuesToCheckoutError } from './cartValidation'
import { toCheckoutError } from './errors'
import { buildCreateOrderPayload } from './models'

const cartItem: CartItem = {
  productId: 'prod-1',
  quantity: 3,
  priceSnapshot: 45.5,
  nameSnapshot: 'Martillo',
  skuSnapshot: 'MART-001',
  unitAbbreviation: 'PZA',
  allowsFraction: false,
  availableQty: 10,
}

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

const baseForm = {
  customer_name: 'Ana Pérez',
  customer_phone: '71234567',
  customer_email: '',
  delivery_method: 'pickup' as const,
  delivery_address: '',
  doc_type: '' as const,
  doc_number: '',
  legal_name: '',
  payment_method: 'manual_qr',
  captcha_token: 'captcha-token',
}

describe('toCheckoutError', () => {
  it('maps a server stock error to a typed issue with sku and quantities', () => {
    const error = toCheckoutError({
      message: 'sin_stock: disponible 1.000, solicitado 3.000 (sku: MART-001)',
    })

    expect(error.code).toBe('out_of_stock')
    expect(error.issues).toHaveLength(1)
    expect(error.issues[0]).toMatchObject({
      type: 'out_of_stock',
      sku: 'MART-001',
      availableQuantity: 1,
      requestedQuantity: 3,
    })
  })

  it('maps a disabled payment method error', () => {
    const error = toCheckoutError({ message: 'payment_method no habilitado: manual_qr' })

    expect(error.code).toBe('payment_method')
  })

  it('maps a price change error', () => {
    const error = toCheckoutError({ message: 'El precio de un producto cambió' })

    expect(error.code).toBe('price_changed')
  })

  it('maps unavailable products with the sku exposed by the server', () => {
    const error = toCheckoutError({
      message: 'producto_no_disponible: producto no publicado en la tienda (sku: MART-001)',
    })

    expect(error.code).toBe('product_unavailable')
    expect(error.issues[0]).toMatchObject({
      type: 'product_unavailable',
      sku: 'MART-001',
    })
  })

  it('maps payload validation errors', () => {
    const error = toCheckoutError({ message: 'delivery_address es obligatorio para delivery' })

    expect(error.code).toBe('validation')
  })

  it('maps network failures', () => {
    const error = toCheckoutError(new Error('network timeout'))

    expect(error.code).toBe('network')
  })

  it('keeps a CheckoutError unchanged', () => {
    const original = toCheckoutError('payload inválido')
    const mapped = toCheckoutError(original)

    expect(mapped).toBe(original)
  })
})

describe('validateCartItems', () => {
  it('reports out-of-stock items with the current product quantity', () => {
    const issues = validateCartItems(
      [cartItem],
      new Map([[product.id, { ...product, available_qty: 1 }]]),
    )

    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({
      type: 'out_of_stock',
      productId: 'prod-1',
      sku: 'MART-001',
      availableQuantity: 1,
      requestedQuantity: 3,
    })
    expect(issues[0].message).toContain('Solo quedan 1 PZA')
  })

  it('reports price changes without dropping the rest of the cart', () => {
    const issues = validateCartItems(
      [cartItem],
      new Map([[product.id, { ...product, sale_price: 50 }]]),
    )

    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({
      type: 'price_changed',
      previousPrice: 45.5,
      currentPrice: 50,
    })
  })

  it('reports products that are no longer available', () => {
    const issues = validateCartItems([cartItem], new Map())

    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({
      type: 'product_unavailable',
      productId: 'prod-1',
    })
  })

  it('returns no issues when stock and prices match', () => {
    const issues = validateCartItems([cartItem], new Map([[product.id, product]]))

    expect(issues).toEqual([])
  })
})

describe('cartIssuesToCheckoutError', () => {
  it('prioritizes stock issues over price issues', () => {
    const error = cartIssuesToCheckoutError([
      { type: 'price_changed', message: 'cambió' },
      { type: 'out_of_stock', message: 'sin stock' },
    ])

    expect(error.code).toBe('out_of_stock')
  })
})

describe('buildCreateOrderPayload', () => {
  it('omits empty optional fields and keeps pickup without an address', () => {
    const payload = buildCreateOrderPayload(baseForm, [cartItem])

    expect(payload).toMatchObject({
      customer_name: 'Ana Pérez',
      customer_phone: '71234567',
      delivery_method: 'pickup',
      payment_method: 'manual_qr',
      captcha_token: 'captcha-token',
      items: [{ product_id: 'prod-1', quantity: 3 }],
    })
    expect(payload.customer_email).toBeUndefined()
    expect(payload.delivery_address).toBeUndefined()
    expect(payload.doc_type).toBeUndefined()
    expect(payload.doc_number).toBeUndefined()
    expect(payload.legal_name).toBeUndefined()
  })

  it('includes the delivery address and optional fiscal data when provided', () => {
    const payload = buildCreateOrderPayload(
      {
        ...baseForm,
        customer_email: 'ana@example.com',
        delivery_method: 'delivery',
        delivery_address: 'Av. Siempre Viva 123',
        doc_type: 'NIT',
        doc_number: '123456789',
        legal_name: 'Ferretería de Prueba',
      },
      [cartItem],
    )

    expect(payload).toMatchObject({
      customer_email: 'ana@example.com',
      delivery_method: 'delivery',
      delivery_address: 'Av. Siempre Viva 123',
      doc_type: 'NIT',
      doc_number: '123456789',
      legal_name: 'Ferretería de Prueba',
    })
  })
})
