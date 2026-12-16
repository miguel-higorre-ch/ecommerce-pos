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

const checkoutFormBaseSchema = z.object({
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

interface CheckoutRuleIssue {
  path: (string | number)[]
  message: string
}

function checkoutRuleIssues(value: {
  delivery_method: DeliveryMethod
  delivery_address: string
  doc_type: CheckoutDocType | ''
  doc_number: string
}): CheckoutRuleIssue[] {
  const issues: CheckoutRuleIssue[] = []

  if (value.delivery_method === 'delivery' && value.delivery_address.length === 0) {
    issues.push({
      path: ['delivery_address'],
      message: 'Ingresa la dirección de entrega',
    })
  }

  const hasDocType = value.doc_type !== ''
  const hasDocNumber = value.doc_number.length > 0

  if (hasDocType !== hasDocNumber) {
    issues.push({
      path: hasDocType ? ['doc_number'] : ['doc_type'],
      message: 'Completa tipo y número de documento, o deja ambos vacíos',
    })
  }

  return issues
}

function applyCheckoutRules(
  value: Parameters<typeof checkoutRuleIssues>[0],
  context: {
    addIssue: (issue: { code: 'custom'; path: (string | number)[]; message: string }) => void
  },
): void {
  for (const issue of checkoutRuleIssues(value)) {
    context.addIssue({ code: 'custom', ...issue })
  }
}

export const checkoutFormSchema = checkoutFormBaseSchema.superRefine(applyCheckoutRules)

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>

export const MAX_ORDER_ITEMS = 50
export const MAX_ORDER_ITEM_QUANTITY = 100000

export const createOrderPayloadSchema = checkoutFormBaseSchema
  .omit({ captcha_token: true })
  .extend({
    // The storefront omits empty optional fields; the endpoint normalizes them
    // to empty strings so the same rules apply to direct API callers.
    customer_email: optionalEmail.optional().default(''),
    delivery_address: optionalText(500, 'La dirección es demasiado larga').optional().default(''),
    doc_type: z.enum(CHECKOUT_DOC_TYPE_VALUES).optional().default(''),
    doc_number: optionalText(50, 'El número de documento es demasiado largo')
      .optional()
      .default(''),
    legal_name: optionalText(200, 'La razón social es demasiado larga').optional().default(''),
    items: z
      .array(
        z.object({
          product_id: z.string().uuid('Producto inválido'),
          quantity: z
            .number()
            .positive('La cantidad debe ser mayor a 0')
            .max(MAX_ORDER_ITEM_QUANTITY, 'La cantidad es demasiado grande'),
        }),
      )
      .min(1, 'El pedido debe tener al menos un producto')
      .max(MAX_ORDER_ITEMS, 'El pedido tiene demasiados productos'),
  })
  .superRefine(applyCheckoutRules)

export type CreateOrderPayloadValues = z.infer<typeof createOrderPayloadSchema>

export const createOrderRequestSchema = z.object({
  idempotencyKey: z
    .string()
    .trim()
    .min(8, 'La clave de idempotencia es demasiado corta')
    .max(200, 'La clave de idempotencia es demasiado larga'),
  captchaToken: z
    .string()
    .trim()
    .min(1, 'Completa la verificación de seguridad')
    .max(4096, 'El token de seguridad es demasiado largo'),
  payload: createOrderPayloadSchema,
})

export type CreateOrderRequestValues = z.infer<typeof createOrderRequestSchema>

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

export const BANK_ACCOUNT_TYPES = ['checking', 'savings'] as const
export type BankAccountType = (typeof BANK_ACCOUNT_TYPES)[number]

const qrImageUrlSchema = z.union([
  z.literal(''),
  z
    .string()
    .trim()
    .max(1000, 'La URL del QR es demasiado larga')
    .url('La URL del QR no es válida')
    .refine((value) => /^https?:\/\//i.test(value), 'La URL del QR debe usar http o https'),
])

export const bankAccountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'El banco es obligatorio')
    .max(120, 'El nombre del banco es demasiado largo'),
  accountType: z.enum(BANK_ACCOUNT_TYPES),
  accountNumber: z
    .string()
    .trim()
    .min(1, 'El número de cuenta es obligatorio')
    .max(60, 'El número de cuenta es demasiado largo'),
  holderName: z
    .string()
    .trim()
    .min(1, 'El titular es obligatorio')
    .max(160, 'El nombre del titular es demasiado largo'),
  holderCi: z
    .string()
    .trim()
    .min(1, 'El CI/NIT del titular es obligatorio')
    .max(40, 'El CI/NIT del titular es demasiado largo'),
})

export const storefrontPaymentSettingsSchema = z
  .object({
    paymentMethodsEnabled: z
      .array(z.enum(CHECKOUT_PAYMENT_METHODS))
      .min(1, 'Selecciona al menos un método de pago')
      .refine(
        (methods) => new Set(methods).size === methods.length,
        'No repitas métodos de pago',
      ),
    bankAccounts: z
      .array(bankAccountSchema)
      .max(20, 'No puedes agregar más de 20 cuentas bancarias'),
    qrImagePath: qrImageUrlSchema,
    pickupAddress: z
      .string()
      .trim()
      .min(1, 'La dirección de retiro es obligatoria')
      .max(300, 'La dirección de retiro es demasiado larga'),
    whatsappNumber: z
      .string()
      .trim()
      .max(30, 'El número de WhatsApp es demasiado largo')
      .refine(
        (value) => value === '' || (digitCount(value) >= 7 && digitCount(value) <= 15),
        'Ingresa un WhatsApp válido (entre 7 y 15 dígitos)',
      ),
  })
  .superRefine((value, context) => {
    if (value.paymentMethodsEnabled.includes('manual_qr') && value.qrImagePath === '') {
      context.addIssue({
        code: 'custom',
        path: ['qrImagePath'],
        message: 'Sube una imagen QR para habilitar el pago con QR',
      })
    }

    if (value.paymentMethodsEnabled.includes('manual_transfer') && value.bankAccounts.length === 0) {
      context.addIssue({
        code: 'custom',
        path: ['bankAccounts'],
        message: 'Agrega al menos una cuenta bancaria para habilitar transferencias',
      })
    }
  })

export type BankAccountInput = z.infer<typeof bankAccountSchema>
export type StorefrontPaymentSettingsInput = z.infer<typeof storefrontPaymentSettingsSchema>
