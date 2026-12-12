import { describe, expect, it } from 'vitest'
import { cashBreakdown, expectedCash, sumMovements, varianceFor } from './utils'

const movements = [
  { movement_type: 'SALE' as const, amount: 277 },
  { movement_type: 'SALE' as const, amount: 100 },
  { movement_type: 'IN' as const, amount: 50 },
  { movement_type: 'OUT' as const, amount: -20 },
  { movement_type: 'REFUND' as const, amount: -8 },
]

describe('cash utils', () => {
  it('sums signed movement amounts', () => {
    expect(sumMovements(movements)).toBe(399)
  })

  it('computes expected cash from the opening float', () => {
    expect(expectedCash(200, movements)).toBe(599)
  })

  it('computes positive and negative variance', () => {
    expect(varianceFor(600, 599)).toBe(1)
    expect(varianceFor(590, 599)).toBe(-9)
  })

  it('breaks down movements by type', () => {
    expect(cashBreakdown(movements)).toEqual({
      sales: 377,
      refunds: -8,
      cashIn: 50,
      cashOut: -20,
      net: 399,
    })
  })
})
