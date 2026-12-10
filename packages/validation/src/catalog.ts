import { z } from 'zod'

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
})

export type CategoryInput = z.infer<typeof categorySchema>

export const brandSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
})

export type BrandInput = z.infer<typeof brandSchema>

export const unitSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(60),
  abbreviation: z.string().trim().min(1, 'La abreviatura es obligatoria').max(10),
  allows_fraction: z.boolean(),
})

export type UnitInput = z.infer<typeof unitSchema>

const optionalText = (max: number) => z.string().trim().max(max).optional()

const optionalUuid = z
  .union([z.string().uuid('Identificador inválido'), z.literal(''), z.null()])
  .optional()

export const productSchema = z.object({
  sku: z.string().trim().min(1, 'El SKU es obligatorio').max(64),
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(200),
  barcode: optionalText(64),
  description: optionalText(2000),
  category_id: optionalUuid,
  brand_id: optionalUuid,
  unit_id: z.string().uuid('Selecciona una unidad'),
  cost_price: z.number().min(0, 'El costo no puede ser negativo'),
  sale_price: z.number().min(0, 'El precio no puede ser negativo'),
  minimum_stock: z.number().min(0, 'El stock mínimo no puede ser negativo'),
  is_active: z.boolean(),
})

export type ProductFormInput = z.infer<typeof productSchema>
