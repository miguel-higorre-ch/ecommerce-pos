import type { Role } from '@storeops/shared'

export function lineTotal(unitPrice: number, quantity: number): number {
  return Math.round(unitPrice * quantity * 100) / 100
}

export function cartSubtotal(lines: { unitPrice: number; quantity: number }[]): number {
  return (
    Math.round(
      lines.reduce((total, line) => total + lineTotal(line.unitPrice, line.quantity), 0) * 100,
    ) / 100
  )
}

export function cartTotal(subtotal: number, discount: number): number {
  return Math.max(0, Math.round((subtotal - discount) * 100) / 100)
}

export function changeFor(paid: number, total: number): number {
  return Math.max(0, Math.round((paid - total) * 100) / 100)
}

/** Mirrors the server-side discount ceilings in post_sale. */
export function maxDiscountForRole(role: Role | null | undefined, subtotal: number): number {
  if (role === 'ADMIN') return subtotal
  if (role === 'MANAGER') return Math.round(subtotal * 0.1 * 100) / 100
  return 0
}
