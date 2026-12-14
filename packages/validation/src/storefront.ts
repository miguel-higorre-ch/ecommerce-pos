import { z } from 'zod'

export const DELIVERY_METHODS = ['pickup', 'delivery'] as const
export type DeliveryMethod = (typeof DELIVERY_METHODS)[number]

export const CHECKOUT_DOC_TYPES = ['CI', 'NIT', 'PASSPORT', 'FOREIGN_ID', 'OTHER'] as const
export type CheckoutDocType = (typeof CHECKOUT_DOC_TYPES)[number]

export const CHECKOUT_DOC_TYPE_VALUES = ['', ...CHECKOUT_DOC_TYPES] as const

export const CHECKOUT_PAYMENT_METHODS = ['manual_qr', 'manual_transfer', 'pay_at_store'] as const
export type CheckoutPaymentMethod = (typeof CHECKOUT_PAYMENT_METHODS)[number]

const optionalEmail = z.union([
  z.string().trim().email('Ingresa un correo válido').max(200, 'El correo es demasiado largo'),
  z.literal(''),
])

const optionalText = (max: number, message: string) => z.string().trim().max(max, message)

function digitCount(value: string): number {
  return value.replace(/\D/g, '').length
}

export const checkoutFormSchema = z
  .object({
    customer_name: z
      .string()
      .trim()
      .min(2, 'Ingresa tu nombre completo')
      .max(120, 'El nombre es demasiado largo'),
    customer_phone: z
      .string()
      .trim()
      .min(7, 'Ingresa un teléfono válido')
      .max(25, 'El teléfono es demasiado largo')
      .refine(
        (value) => digitCount(value) >= 7 && digitCount(value) <= 15,
        'Ingresa un teléfono válido (entre 7 y 15 dígitos)',
      ),
    customer_email: optionalEmail,
    delivery_method: z.enum(DELIVERY_METHODS),
    delivery_address: optionalText(500, 'La dirección es demasiado larga'),
    doc_type: z.enum(CHECKOUT_DOC_TYPE_VALUES),
    doc_number: optionalText(50, 'El número de documento es demasiado largo'),
    legal_name: optionalText(200, 'La razón social es demasiado larga'),
    payment_method: z.string().trim().min(1, 'Selecciona un método de pago'),
    captcha_token: z.string().min(1, 'Completa la verificación de seguridad'),
  })
  .superRefine((value, context) => {
    if (value.delivery_method === 'delivery' && value.delivery_address.length === 0) {
      context.addIssue({
        code: 'custom',
        path: ['delivery_address'],
        message: 'Ingresa la dirección de entrega',
      })
    }

    const hasDocType = value.doc_type !== ''
    const hasDocNumber = value.doc_number.length > 0

    if (hasDocType !== hasDocNumber) {
      context.addIssue({
        code: 'custom',
        path: hasDocType ? ['doc_number'] : ['doc_type'],
        message: 'Completa tipo y número de documento, o deja ambos vacíos',
      })
    }
  })

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>

export const createOrderResultSchema = z.object({
  order_number: z
    .union([z.number(), z.string().regex(/^\d+$/, 'Número de pedido inválido')])
    .transform((value) => (typeof value === 'number' ? value : Number(value))),
  public_token: z.string().uuid('Token público inválido'),
  total: z.coerce.number().nonnegative(),
  expires_at: z
    .string()
    .nullable()
    .optional()
    .transform((value) => value ?? null),
})

export type CreateOrderResult = z.infer<typeof createOrderResultSchema>
