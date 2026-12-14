export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  manual_qr: 'QR bancario',
  manual_transfer: 'Transferencia bancaria',
  pay_at_store: 'Pago en tienda o al retirar',
}

export const PAYMENT_METHOD_DESCRIPTIONS: Record<string, string> = {
  manual_qr: 'Escanea el QR de la tienda y sube tu comprobante.',
  manual_transfer: 'Transfiere a una cuenta bancaria y sube tu comprobante.',
  pay_at_store: 'Paga en efectivo cuando retires o recibas el pedido.',
}

export function getPaymentMethodLabel(method: string): string {
  return PAYMENT_METHOD_LABELS[method] ?? method
}

export function getPaymentMethodDescription(method: string): string {
  return PAYMENT_METHOD_DESCRIPTIONS[method] ?? ''
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}
