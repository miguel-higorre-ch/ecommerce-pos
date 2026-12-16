import { describe, expect, it } from 'vitest'
import {
  checkoutFormSchema,
  createOrderPayloadSchema,
  createOrderRequestSchema,
  MAX_ORDER_ITEMS,
  storefrontPaymentSettingsSchema,
} from './storefront'

const validPickup = {
  customer_name: 'Ana Pérez',
  customer_phone: '71234567',
  customer_email: '',
  delivery_method: 'pickup' as const,
  delivery_address: '',
  doc_type: '' as const,
  doc_number: '',
  legal_name: '',
  payment_method: 'manual_qr',
  captcha_token: 'captcha-token',
}

describe('checkoutFormSchema', () => {
  it('accepts a pickup order with optional fields empty', () => {
    const result = checkoutFormSchema.safeParse(validPickup)

    expect(result.success).toBe(true)
  })

  it('accepts an optional email when it is valid', () => {
    const result = checkoutFormSchema.safeParse({
      ...validPickup,
      customer_email: 'ana@example.com',
    })

    expect(result.success).toBe(true)
  })

  it('rejects an invalid optional email', () => {
    const result = checkoutFormSchema.safeParse({
      ...validPickup,
      customer_email: 'no-es-correo',
    })

    expect(result.success).toBe(false)
  })

  it('requires a delivery address only for delivery', () => {
    const pickup = checkoutFormSchema.safeParse(validPickup)
    const deliveryWithoutAddress = checkoutFormSchema.safeParse({
      ...validPickup,
      delivery_method: 'delivery',
    })
    const deliveryWithAddress = checkoutFormSchema.safeParse({
      ...validPickup,
      delivery_method: 'delivery',
      delivery_address: 'Av. Siempre Viva 123',
    })

    expect(pickup.success).toBe(true)
    expect(deliveryWithoutAddress.success).toBe(false)
    if (!deliveryWithoutAddress.success) {
      expect(deliveryWithoutAddress.error.issues[0]?.path).toEqual(['delivery_address'])
    }
    expect(deliveryWithAddress.success).toBe(true)
  })

  it('does not require fiscal data', () => {
    const result = checkoutFormSchema.safeParse({
      ...validPickup,
      doc_type: '',
      doc_number: '',
      legal_name: '',
    })

    expect(result.success).toBe(true)
  })

  it('accepts fiscal data when both document fields are present', () => {
    const result = checkoutFormSchema.safeParse({
      ...validPickup,
      doc_type: 'NIT',
      doc_number: '123456789',
      legal_name: 'Ferretería de Prueba',
    })

    expect(result.success).toBe(true)
  })

  it('rejects a lone fiscal document type or number', () => {
    const onlyType = checkoutFormSchema.safeParse({
      ...validPickup,
      doc_type: 'CI',
    })
    const onlyNumber = checkoutFormSchema.safeParse({
      ...validPickup,
      doc_number: '1234567',
    })

    expect(onlyType.success).toBe(false)
    expect(onlyNumber.success).toBe(false)
  })

  it('requires a name, a phone, a payment method and captcha', () => {
    const result = checkoutFormSchema.safeParse({
      ...validPickup,
      customer_name: '',
      customer_phone: '',
      payment_method: '',
      captcha_token: '',
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path[0])
      expect(paths).toEqual(
        expect.arrayContaining([
          'customer_name',
          'customer_phone',
          'payment_method',
          'captcha_token',
        ]),
      )
    }
  })

  it('rejects a phone with too few digits', () => {
    const result = checkoutFormSchema.safeParse({
      ...validPickup,
      customer_phone: '123',
    })

    expect(result.success).toBe(false)
  })
})

const validOrderPayload = {
  customer_name: 'Ana Pérez',
  customer_phone: '71234567',
  customer_email: '',
  delivery_method: 'pickup' as const,
  delivery_address: '',
  doc_type: '' as const,
  doc_number: '',
  legal_name: '',
  payment_method: 'manual_qr',
  items: [{ product_id: '11111111-1111-4111-8111-111111111111', quantity: 1 }],
}

describe('createOrderPayloadSchema', () => {
  it('accepts a valid order payload for the orders endpoint', () => {
    expect(createOrderPayloadSchema.safeParse(validOrderPayload).success).toBe(true)
  })

  it('accepts the minimal payload the storefront sends and normalizes empty optionals', () => {
    const parsed = createOrderPayloadSchema.safeParse({
      customer_name: 'Ana Pérez',
      customer_phone: '71234567',
      delivery_method: 'pickup',
      payment_method: 'manual_qr',
      items: [{ product_id: '11111111-1111-4111-8111-111111111111', quantity: 1 }],
    })

    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    expect(parsed.data).toMatchObject({
      customer_email: '',
      delivery_address: '',
      doc_type: '',
      doc_number: '',
      legal_name: '',
    })
  })

  it('requires at least one item', () => {
    const result = createOrderPayloadSchema.safeParse({ ...validOrderPayload, items: [] })

    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.issues[0]?.path).toEqual(['items'])
  })

  it('rejects invalid product ids and non-positive quantities', () => {
    const badProduct = createOrderPayloadSchema.safeParse({
      ...validOrderPayload,
      items: [{ product_id: 'not-a-uuid', quantity: 1 }],
    })
    const badQuantity = createOrderPayloadSchema.safeParse({
      ...validOrderPayload,
      items: [{ product_id: '11111111-1111-4111-8111-111111111111', quantity: 0 }],
    })

    expect(badProduct.success).toBe(false)
    expect(badQuantity.success).toBe(false)
  })

  it('caps the number of items per order', () => {
    const result = createOrderPayloadSchema.safeParse({
      ...validOrderPayload,
      items: Array.from({ length: MAX_ORDER_ITEMS + 1 }, (_, index) => ({
        product_id: `11111111-1111-4111-8111-${String(index).padStart(12, '0')}`,
        quantity: 1,
      })),
    })

    expect(result.success).toBe(false)
  })

  it('keeps the delivery and fiscal consistency rules', () => {
    const deliveryWithoutAddress = createOrderPayloadSchema.safeParse({
      ...validOrderPayload,
      delivery_method: 'delivery',
    })
    const loneDocumentType = createOrderPayloadSchema.safeParse({
      ...validOrderPayload,
      doc_type: 'CI',
    })

    expect(deliveryWithoutAddress.success).toBe(false)
    expect(loneDocumentType.success).toBe(false)
  })
})

describe('createOrderRequestSchema', () => {
  const request = {
    idempotencyKey: 'idem-key-00000001',
    captchaToken: 'captcha-token',
    payload: validOrderPayload,
  }

  it('accepts the endpoint request envelope', () => {
    expect(createOrderRequestSchema.safeParse(request).success).toBe(true)
  })

  it('requires a captcha token and an idempotency key', () => {
    const noCaptcha = createOrderRequestSchema.safeParse({ ...request, captchaToken: '' })
    const noKey = createOrderRequestSchema.safeParse({ ...request, idempotencyKey: '' })

    expect(noCaptcha.success).toBe(false)
    expect(noKey.success).toBe(false)
  })

  it('rejects unexpected item shapes', () => {
    const result = createOrderRequestSchema.safeParse({
      ...request,
      payload: { ...validOrderPayload, items: [{ product_id: 123, quantity: '1' }] },
    })

    expect(result.success).toBe(false)
  })
})

describe('storefrontPaymentSettingsSchema', () => {
  const validSettings = {
    paymentMethodsEnabled: ['manual_qr', 'manual_transfer', 'pay_at_store'],
    bankAccounts: [
      {
        name: 'Banco Nacional de Bolivia',
        accountType: 'checking' as const,
        accountNumber: '1234567890',
        holderName: 'Ferretería El Tornillo S.R.L.',
        holderCi: '1234567 LP',
      },
    ],
    qrImagePath:
      'http://127.0.0.1:54321/storage/v1/object/public/storefront-assets/payment-qr/qr-1.png',
    pickupAddress: 'Av. Principal #123, Zona Central, La Paz',
    whatsappNumber: '+59171234567',
  }

  it('accepts a complete payment settings configuration', () => {
    expect(storefrontPaymentSettingsSchema.safeParse(validSettings).success).toBe(true)
  })

  it('allows pay at store without QR or bank accounts', () => {
    const result = storefrontPaymentSettingsSchema.safeParse({
      ...validSettings,
      paymentMethodsEnabled: ['pay_at_store'],
      bankAccounts: [],
      qrImagePath: '',
      whatsappNumber: '',
    })

    expect(result.success).toBe(true)
  })

  it('requires at least one enabled payment method', () => {
    const result = storefrontPaymentSettingsSchema.safeParse({
      ...validSettings,
      paymentMethodsEnabled: [],
    })

    expect(result.success).toBe(false)
  })

  it('requires a valid QR URL when QR payment is enabled', () => {
    const missing = storefrontPaymentSettingsSchema.safeParse({
      ...validSettings,
      qrImagePath: '',
    })
    const invalid = storefrontPaymentSettingsSchema.safeParse({
      ...validSettings,
      qrImagePath: 'no-es-una-url',
    })
    const ftp = storefrontPaymentSettingsSchema.safeParse({
      ...validSettings,
      qrImagePath: 'ftp://example.com/qr.png',
    })

    expect(missing.success).toBe(false)
    if (!missing.success) {
      expect(missing.error.issues[0]?.path).toEqual(['qrImagePath'])
    }
    expect(invalid.success).toBe(false)
    expect(ftp.success).toBe(false)
  })

  it('requires a bank account when bank transfer is enabled', () => {
    const result = storefrontPaymentSettingsSchema.safeParse({
      ...validSettings,
      bankAccounts: [],
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['bankAccounts'])
    }
  })

  it('validates bank account fields', () => {
    const missingField = storefrontPaymentSettingsSchema.safeParse({
      ...validSettings,
      bankAccounts: [{ ...validSettings.bankAccounts[0], accountNumber: '   ' }],
    })
    const invalidType = storefrontPaymentSettingsSchema.safeParse({
      ...validSettings,
      bankAccounts: [{ ...validSettings.bankAccounts[0], accountType: 'crypto' }],
    })

    expect(missingField.success).toBe(false)
    expect(invalidType.success).toBe(false)
  })

  it('requires a pickup address', () => {
    const result = storefrontPaymentSettingsSchema.safeParse({
      ...validSettings,
      pickupAddress: '  ',
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['pickupAddress'])
    }
  })

  it('rejects an invalid WhatsApp number', () => {
    const result = storefrontPaymentSettingsSchema.safeParse({
      ...validSettings,
      whatsappNumber: '12-34',
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['whatsappNumber'])
    }
  })
})
