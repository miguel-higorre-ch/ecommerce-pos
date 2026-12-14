import { describe, expect, it } from 'vitest'
import { checkoutFormSchema } from './storefront'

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
