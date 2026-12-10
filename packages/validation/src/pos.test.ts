import { describe, expect, it } from 'vitest'
import { checkoutSchema } from './pos'

const valid = {
  idempotencyKey: 'abc',
  items: [{ product_id: '00000000-0000-0000-0000-000000000000', quantity: 2 }],
  payments: [{ method: 'CASH', amount: 10 }],
  discountTotal: 0,
}

describe('checkoutSchema', () => {
  it('accepts a valid checkout', () => {
    expect(checkoutSchema.safeParse(valid).success).toBe(true)
  })

  it('requires at least one item', () => {
    expect(checkoutSchema.safeParse({ ...valid, items: [] }).success).toBe(false)
  })

  it('rejects non-positive quantities', () => {
    expect(
      checkoutSchema.safeParse({
        ...valid,
        items: [{ product_id: valid.items[0].product_id, quantity: 0 }],
      }).success,
    ).toBe(false)
  })

  it('rejects unknown payment methods', () => {
    expect(
      checkoutSchema.safeParse({ ...valid, payments: [{ method: 'BITCOIN', amount: 10 }] }).success,
    ).toBe(false)
  })
})
