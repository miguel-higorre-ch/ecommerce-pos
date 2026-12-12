import { z } from 'zod'

const optionalText = (max: number) => z.string().trim().max(max).optional()

const optionalEmail = z
  .union([z.string().trim().email('Correo inválido').max(200), z.literal('')])
  .optional()

export const supplierSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(200),
  contactName: optionalText(120),
  phone: optionalText(40),
  email: optionalEmail,
  address: optionalText(300),
  taxId: optionalText(60),
  notes: optionalText(1000),
  isActive: z.boolean(),
})

export const customerSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(200),
  docType: optionalText(20),
  docNumber: optionalText(40),
  email: optionalEmail,
  phone: optionalText(40),
  address: optionalText(300),
  notes: optionalText(1000),
  isActive: z.boolean(),
})

export type SupplierInput = z.infer<typeof supplierSchema>

export type CustomerInput = z.infer<typeof customerSchema>

export const purchaseOrderItemSchema = z.object({
  productId: z.string().uuid('Selecciona un producto'),
  quantityOrdered: z.number().positive('La cantidad debe ser mayor que cero'),
  unitCost: z.number().min(0, 'El costo no puede ser negativo'),
})

export type PurchaseOrderItemInput = z.infer<typeof purchaseOrderItemSchema>

export const purchaseOrderSchema = z
  .object({
    supplierId: z.string().uuid('Selecciona un proveedor'),
    supplierReference: optionalText(120),
    notes: optionalText(1000),
    items: z.array(purchaseOrderItemSchema).min(1, 'Agrega al menos un producto'),
  })
  .superRefine((value, context) => {
    const seen = new Set<string>()
    value.items.forEach((item, index) => {
      if (seen.has(item.productId)) {
        context.addIssue({
          code: 'custom',
          path: ['items', index, 'productId'],
          message: 'No repitas el mismo producto',
        })
      }
      seen.add(item.productId)
    })
  })

export type PurchaseOrderInput = z.infer<typeof purchaseOrderSchema>

export const receivingItemSchema = z.object({
  purchaseOrderItemId: z.string().uuid(),
  quantity: z.number().positive('La cantidad debe ser mayor que cero'),
  unitCost: z.number().min(0, 'El costo no puede ser negativo'),
})

export type ReceivingItemInput = z.infer<typeof receivingItemSchema>

export const receivingSchema = z
  .object({
    idempotencyKey: z.string().trim().min(1, 'Falta la clave de idempotencia'),
    supplierReference: optionalText(120),
    notes: optionalText(1000),
    items: z.array(receivingItemSchema).min(1, 'Ingresa al menos una cantidad recibida'),
  })
  .superRefine((value, context) => {
    const seen = new Set<string>()
    value.items.forEach((item, index) => {
      if (seen.has(item.purchaseOrderItemId)) {
        context.addIssue({
          code: 'custom',
          path: ['items', index, 'purchaseOrderItemId'],
          message: 'No repitas la misma línea',
        })
      }
      seen.add(item.purchaseOrderItemId)
    })
  })

export type ReceivingInput = z.infer<typeof receivingSchema>
