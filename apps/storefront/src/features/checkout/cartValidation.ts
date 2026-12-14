import { formatCurrency, formatQuantity } from '@storeops/shared'
import type { CartItem } from '../../lib/cart'
import type { StorefrontProduct } from '../../lib/types'
import { CheckoutError, type CheckoutIssue } from './errors'

export function validateCartItems(
  items: CartItem[],
  products: Map<string, StorefrontProduct>,
): CheckoutIssue[] {
  const issues: CheckoutIssue[] = []

  for (const item of items) {
    const product = products.get(item.productId)

    if (!product) {
      issues.push({
        type: 'product_unavailable',
        productId: item.productId,
        sku: item.skuSnapshot,
        message: `${item.nameSnapshot} ya no está disponible. Quítalo del carrito para continuar.`,
      })
      continue
    }

    if (product.available_qty !== null && item.quantity > product.available_qty) {
      issues.push({
        type: 'out_of_stock',
        productId: item.productId,
        sku: item.skuSnapshot,
        availableQuantity: product.available_qty,
        requestedQuantity: item.quantity,
        message: `Solo quedan ${formatQuantity(product.available_qty)} ${product.unit_abbreviation} de ${item.nameSnapshot}.`,
      })
    }

    if (item.priceSnapshot !== product.sale_price) {
      issues.push({
        type: 'price_changed',
        productId: item.productId,
        sku: item.skuSnapshot,
        previousPrice: item.priceSnapshot,
        currentPrice: product.sale_price,
        message: `El precio de ${item.nameSnapshot} cambió de ${formatCurrency(item.priceSnapshot)} a ${formatCurrency(product.sale_price)}. Revisa el carrito antes de confirmar.`,
      })
    }
  }

  return issues
}

export function cartIssuesToCheckoutError(issues: CheckoutIssue[]): CheckoutError {
  if (issues.some((issue) => issue.type === 'out_of_stock')) {
    return new CheckoutError(
      'out_of_stock',
      'Algunos productos ya no tienen stock suficiente. Revisa el carrito antes de confirmar.',
      issues,
    )
  }

  if (issues.some((issue) => issue.type === 'price_changed')) {
    return new CheckoutError(
      'price_changed',
      'Algunos precios cambiaron. Revisa el carrito antes de confirmar.',
      issues,
    )
  }

  return new CheckoutError(
    'product_unavailable',
    'Algunos productos ya no están disponibles. Revisa el carrito antes de confirmar.',
    issues,
  )
}
