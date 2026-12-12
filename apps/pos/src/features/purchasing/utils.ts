function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000
}

export function purchaseLineTotal(quantity: number, unitCost: number): number {
  return round2(quantity * unitCost)
}

export function purchaseOrderTotal(
  items: { quantityOrdered: number; unitCost: number }[],
): number {
  return round2(items.reduce((total, item) => total + purchaseLineTotal(item.quantityOrdered, item.unitCost), 0))
}

export function remainingQuantity(quantityOrdered: number, quantityReceived: number): number {
  return round3(Math.max(0, quantityOrdered - quantityReceived))
}

export function isFullyReceived(quantityOrdered: number, quantityReceived: number): boolean {
  return remainingQuantity(quantityOrdered, quantityReceived) === 0
}
