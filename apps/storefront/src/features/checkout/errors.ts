import { formatQuantity } from '@storeops/shared'

export type CheckoutErrorCode =
  | 'out_of_stock'
  | 'price_changed'
  | 'product_unavailable'
  | 'payment_method'
  | 'validation'
  | 'captcha'
  | 'rate_limited'
  | 'network'
  | 'unknown'

export interface CheckoutIssue {
  type: Extract<CheckoutErrorCode, 'out_of_stock' | 'price_changed' | 'product_unavailable'>
  message: string
  sku?: string
  productId?: string
  availableQuantity?: number
  requestedQuantity?: number
  previousPrice?: number
  currentPrice?: number
}

export class CheckoutError extends Error {
  readonly code: CheckoutErrorCode
  readonly issues: CheckoutIssue[]

  constructor(code: CheckoutErrorCode, message: string, issues: CheckoutIssue[] = []) {
    super(message)
    this.name = 'CheckoutError'
    this.code = code
    this.issues = issues
  }
}

interface ErrorLike {
  message?: unknown
  details?: unknown
  hint?: unknown
}

function readMessage(error: unknown): string | null {
  if (typeof error === 'string') return error
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null) {
    const message = (error as ErrorLike).message
    if (typeof message === 'string') return message
  }
  return null
}

export function toCheckoutError(error: unknown): CheckoutError {
  if (error instanceof CheckoutError) return error

  const message = readMessage(error)
  if (!message) {
    return new CheckoutError(
      'unknown',
      'No pudimos crear el pedido. Revisa tu conexión e inténtalo de nuevo.',
    )
  }

  const stockMatch = message.match(
    /sin_stock:\s*disponible\s+([\d.]+),\s*solicitado\s+([\d.]+)\s*\(sku:\s*([^)]+)\)/i,
  )
  if (stockMatch) {
    const availableQuantity = Number(stockMatch[1])
    const requestedQuantity = Number(stockMatch[2])
    const sku = stockMatch[3].trim()
    return new CheckoutError('out_of_stock', 'No hay stock suficiente para completar el pedido.', [
      {
        type: 'out_of_stock',
        sku,
        availableQuantity,
        requestedQuantity,
        message: `Solo hay ${formatQuantity(availableQuantity)} unidades disponibles de este producto.`,
      },
    ])
  }

  if (/producto_no_disponible:/i.test(message)) {
    const sku = message.match(/\(sku:\s*([^)]+)\)/i)?.[1]?.trim()
    const productId = message.match(/\(id:\s*([^)]+)\)/i)?.[1]?.trim()
    return new CheckoutError(
      'product_unavailable',
      'Uno de los productos ya no está disponible en la tienda.',
      [
        {
          type: 'product_unavailable',
          sku,
          productId,
          message: 'Este producto ya no está disponible. Quítalo del carrito para continuar.',
        },
      ],
    )
  }

  if (/payment_method no habilitado/i.test(message)) {
    return new CheckoutError(
      'payment_method',
      'El método de pago seleccionado ya no está habilitado. Elige otro e inténtalo de nuevo.',
    )
  }

  if (/precio|price_changed|price/i.test(message)) {
    return new CheckoutError('price_changed', 'El precio de un producto cambió.', [
      {
        type: 'price_changed',
        message: 'El precio cambió. Revisa el carrito antes de confirmar.',
      },
    ])
  }

  if (/payload|obligatori|inválid|invalid/i.test(message)) {
    return new CheckoutError('validation', 'Revisa los datos del formulario e inténtalo de nuevo.')
  }

  if (/fetch|network|load failed|timeout|conexión/i.test(message)) {
    return new CheckoutError(
      'network',
      'No pudimos conectar con la tienda. Revisa tu conexión e inténtalo de nuevo.',
    )
  }

  return new CheckoutError('unknown', message)
}
