import { describe, expect, it } from 'vitest'
import {
  isFullyReceived,
  purchaseLineTotal,
  purchaseOrderTotal,
  remainingQuantity,
} from './utils'

describe('purchasing utils', () => {
  it('computes line totals with currency rounding', () => {
    expect(purchaseLineTotal(3, 12.5)).toBe(37.5)
    expect(purchaseLineTotal(0.333, 10)).toBe(3.33)
  })

  it('sums order totals', () => {
    expect(
      purchaseOrderTotal([
        { quantityOrdered: 2, unitCost: 10 },
        { quantityOrdered: 1.5, unitCost: 4 },
      ]),
    ).toBe(26)
  })

  it('computes remaining quantity without going negative', () => {
    expect(remainingQuantity(10, 4)).toBe(6)
    expect(remainingQuantity(10, 12)).toBe(0)
  })

  it('detects fully received lines', () => {
    expect(isFullyReceived(10, 10)).toBe(true)
    expect(isFullyReceived(10, 9.999)).toBe(false)
  })
})
