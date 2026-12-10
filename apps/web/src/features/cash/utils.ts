import type { CashMovement, CashMovementType } from './types'

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

export function sumMovements(movements: Pick<CashMovement, 'amount'>[]): number {
  return round2(movements.reduce((total, movement) => total + Number(movement.amount), 0))
}

export function expectedCash(
  openingFloat: number,
  movements: Pick<CashMovement, 'amount'>[],
): number {
  return round2(Number(openingFloat) + sumMovements(movements))
}

export function varianceFor(countedCash: number, expected: number): number {
  return round2(countedCash - expected)
}

export interface CashBreakdown {
  sales: number
  refunds: number
  cashIn: number
  cashOut: number
  net: number
}

export function cashBreakdown(
  movements: Pick<CashMovement, 'movement_type' | 'amount'>[],
): CashBreakdown {
  const totals: Record<CashMovementType, number> = { IN: 0, OUT: 0, SALE: 0, REFUND: 0 }
  for (const movement of movements) {
    totals[movement.movement_type] += Number(movement.amount)
  }

  return {
    sales: round2(totals.SALE),
    refunds: round2(totals.REFUND),
    cashIn: round2(totals.IN),
    cashOut: round2(totals.OUT),
    net: round2(totals.IN + totals.OUT + totals.SALE + totals.REFUND),
  }
}
