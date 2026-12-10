import { z } from 'zod'

export const paymentMethodSchema = z.enum(['CASH', 'CARD', 'QR', 'TRANSFER'])

export type PaymentMethodInput = z.infer<typeof paymentMethodSchema>

export const checkoutItemSchema = z.object({
  product_id: z.string().uuid(),
  quantity: z.number().positive('La cantidad debe ser mayor que cero'),
})

export const checkoutPaymentSchema = z.object({
  method: paymentMethodSchema,
  amount: z.number().positive('El monto debe ser mayor que cero'),
  reference: z.string().trim().max(120).optional(),
})

export const checkoutSchema = z.object({
  idempotencyKey: z.string().trim().min(1, 'Falta la clave de idempotencia'),
  items: z.array(checkoutItemSchema).min(1, 'Agrega al menos un producto'),
  payments: z.array(checkoutPaymentSchema).min(1, 'Agrega al menos un pago'),
  discountTotal: z.number().min(0, 'El descuento no puede ser negativo'),
  notes: z.string().trim().max(500).optional(),
})

export type CheckoutInput = z.infer<typeof checkoutSchema>
export type CheckoutItemInput = z.infer<typeof checkoutItemSchema>
export type CheckoutPaymentInput = z.infer<typeof checkoutPaymentSchema>
