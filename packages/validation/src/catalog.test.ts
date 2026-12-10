import { describe, expect, it } from 'vitest'
import { productSchema } from './catalog'

const validProduct = {
  sku: 'SKU-1',
  name: 'Martillo',
  barcode: '123',
  description: '',
  category_id: null,
  brand_id: null,
  unit_id: '00000000-0000-0000-0000-000000000000',
  cost_price: 10,
  sale_price: 15,
  minimum_stock: 1,
  is_active: true,
}

describe('productSchema', () => {
  it('accepts a valid product', () => {
    expect(productSchema.safeParse(validProduct).success).toBe(true)
  })

  it('rejects an empty SKU', () => {
    expect(productSchema.safeParse({ ...validProduct, sku: '  ' }).success).toBe(false)
  })

  it('rejects negative prices', () => {
    expect(productSchema.safeParse({ ...validProduct, sale_price: -1 }).success).toBe(false)
  })

  it('requires a valid unit id', () => {
    expect(productSchema.safeParse({ ...validProduct, unit_id: '' }).success).toBe(false)
  })
})
