import { z } from 'zod'

export const roleSchema = z.enum(['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_CLERK'])

export const nonNegativeNumber = z.number().min(0, 'El valor no puede ser negativo')

export const positiveQuantity = z.number().positive('La cantidad debe ser mayor que cero')
