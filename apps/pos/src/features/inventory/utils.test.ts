import { describe, expect, it } from 'vitest'
import { formatDelta, isLowStock } from './utils'

describe('inventory utils', () => {
  it('flags quantities at or below the reorder level', () => {
    expect(isLowStock(0, 0)).toBe(true)
    expect(isLowStock(3, 3)).toBe(true)
    expect(isLowStock(4, 3)).toBe(false)
  })

  it('formats signed deltas', () => {
    expect(formatDelta(12)).toBe('+12')
    expect(formatDelta(-2.5)).toBe('-2,5')
  })
})
