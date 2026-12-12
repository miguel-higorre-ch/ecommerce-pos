export function isLowStock(quantity: number, minimumStock: number): boolean {
  return quantity <= minimumStock
}

export function formatDelta(delta: number): string {
  const formatted = new Intl.NumberFormat('es-BO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(Math.abs(delta))
  return delta >= 0 ? `+${formatted}` : `-${formatted}`
}
