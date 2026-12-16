import { describe, expect, it } from 'vitest'
import { storeSettingsSchema } from './admin'

const baseSettings = {
  storeName: 'Ferro Norte',
  legalName: 'Ferro Norte S.R.L.',
  taxId: '1020304050',
  address: 'Av. Blanco Galindo',
  phone: '44001122',
  email: 'info@ferronorte.bo',
  currency: 'BOB',
  timezone: 'America/La_Paz',
  receiptFooter: 'Gracias por su compra',
  managerDiscountPercent: 10,
  ivaPercent: 13,
  allowNegativeStock: false,
  billingMode: 'INTERNAL_ONLY' as const,
  tipoComprobanteDefault: 'NOTA_VENTA_INTERNA' as const,
  siatEnvironment: 'TEST' as const,
}

describe('storeSettingsSchema', () => {
  it('accepts valid internal-only store settings', () => {
    expect(storeSettingsSchema.safeParse(baseSettings).success).toBe(true)
  })

  it('rejects FACTURA_SIAT default when billingMode is INTERNAL_ONLY', () => {
    const res = storeSettingsSchema.safeParse({
      ...baseSettings,
      billingMode: 'INTERNAL_ONLY',
      tipoComprobanteDefault: 'FACTURA_SIAT',
    })
    expect(res.success).toBe(false)
  })

  it('accepts FACTURA_SIAT when billingMode is SIAT', () => {
    const res = storeSettingsSchema.safeParse({
      ...baseSettings,
      billingMode: 'SIAT',
      tipoComprobanteDefault: 'FACTURA_SIAT',
    })
    expect(res.success).toBe(true)
  })

  it('accepts valid http/https or empty storefrontUrl and rejects invalid protocols', () => {
    expect(
      storeSettingsSchema.safeParse({
        ...baseSettings,
        storefrontUrl: 'https://tienda.ferronorte.bo',
      }).success,
    ).toBe(true)

    expect(
      storeSettingsSchema.safeParse({
        ...baseSettings,
        storefrontUrl: '',
      }).success,
    ).toBe(true)

    expect(
      storeSettingsSchema.safeParse({
        ...baseSettings,
        storefrontUrl: 'javascript:alert(1)',
      }).success,
    ).toBe(false)
  })
})
