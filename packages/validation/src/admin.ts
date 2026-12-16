import { z } from 'zod'
import { ROLES } from '@storeops/shared'

const optionalText = (max: number) => z.string().trim().max(max).optional()

const optionalEmail = z
  .union([z.string().trim().email('Correo inválido').max(200), z.literal('')])
  .optional()

const optionalHttpUrl = z
  .union([
    z.literal(''),
    z
      .string()
      .trim()
      .max(500, 'La URL de la tienda es demasiado larga')
      .url('La URL de la tienda no es válida')
      .refine(
        (value) => /^https?:\/\//i.test(value),
        'La URL de la tienda debe usar http o https',
      ),
  ])
  .optional()

export const profileUpdateSchema = z.object({
  role: z.enum(ROLES),
  isActive: z.boolean(),
})

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>

export const storeSettingsSchema = z
  .object({
    storeName: z.string().trim().min(1, 'El nombre de la tienda es obligatorio').max(200),
    legalName: optionalText(200),
    taxId: optionalText(60),
    address: optionalText(300),
    phone: optionalText(40),
    email: optionalEmail,
    currency: z.string().trim().min(1, 'La moneda es obligatoria').max(10),
    timezone: z.string().trim().min(1, 'La zona horaria es obligatoria').max(80),
    receiptFooter: optionalText(500),
    managerDiscountPercent: z
      .number()
      .min(0, 'El porcentaje no puede ser negativo')
      .max(100, 'El porcentaje no puede superar 100%'),
    ivaPercent: z
      .number()
      .min(0, 'El IVA no puede ser negativo')
      .max(99.99, 'El IVA debe ser menor a 100%'),
    allowNegativeStock: z.boolean(),
    billingMode: z.enum(['INTERNAL_ONLY', 'SIAT']),
    tipoComprobanteDefault: z.enum(['NOTA_VENTA_INTERNA', 'FACTURA_SIAT']),
    siatEnvironment: z.enum(['TEST', 'PRODUCTION']),
    storefrontUrl: optionalHttpUrl,
  })
  .superRefine((value, context) => {
    if (value.billingMode === 'INTERNAL_ONLY' && value.tipoComprobanteDefault !== 'NOTA_VENTA_INTERNA') {
      context.addIssue({
        code: 'custom',
        path: ['tipoComprobanteDefault'],
        message: 'En modo solo notas internas, el comprobante por defecto debe ser Nota de Venta Interna',
      })
    }
  })

export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>
