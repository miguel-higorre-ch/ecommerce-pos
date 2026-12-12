import { describe, expect, it } from 'vitest'
import { cartSubtotal, cartTotal, changeFor, lineTotal, maxDiscountForRole } from './utils'

describe('sales utils', () => {
  it('rounds line totals to cents', () => {
    expect(lineTotal(19.99, 3)).toBe(59.97)
  })

  it('sums subtotal and applies discount', () => {
    const subtotal = cartSubtotal([
      { unitPrice: 10, quantity: 2 },
      { unitPrice: 5.5, quantity: 1 },
    ])
    expect(subtotal).toBe(25.5)
    expect(cartTotal(subtotal, 5.5)).toBe(20)
  })

  it('computes change without negatives', () => {
    expect(changeFor(100, 80)).toBe(20)
    expect(changeFor(50, 80)).toBe(0)
  })

  it('applies role discount ceilings', () => {
    expect(maxDiscountForRole('ADMIN', 100)).toBe(100)
    expect(maxDiscountForRole('MANAGER', 100)).toBe(10)
    expect(maxDiscountForRole('CASHIER', 100)).toBe(0)
    expect(maxDiscountForRole(null, 100)).toBe(0)
  })
})
