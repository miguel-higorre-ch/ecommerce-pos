export const DEFAULT_CURRENCY = 'BOB'
export const DEFAULT_LOCALE = 'es-BO'

/**
 * Presentation helpers only. Authoritative money and quantity calculations are
 * performed server-side with PostgreSQL numeric types, never with JS floats.
 */
export function formatCurrency(
  amount: number,
  currency: string = DEFAULT_CURRENCY,
  locale: string = DEFAULT_LOCALE,
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function formatQuantity(quantity: number, locale: string = DEFAULT_LOCALE): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(quantity)
}
