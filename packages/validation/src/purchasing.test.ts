import { describe, expect, it } from 'vitest'
import {
  purchaseOrderSchema,
  receivingSchema,
  supplierSchema,
  type PurchaseOrderInput,
  type ReceivingInput,
} from './purchasing'

const productId = '00000000-0000-4000-8000-000000000001'
const supplierId = '00000000-0000-4000-8000-000000000002'
const orderItemId = '00000000-0000-4000-8000-000000000003'

const supplier = {
  name: 'Distribuidora Andina',
  contactName: '',
  phone: '',
  email: '',
  address: '',
  taxId: '',
  notes: '',
  isActive: true,
}

describe('supplierSchema', () => {
  it('accepts a supplier with optional empty fields', () => {
    expect(supplierSchema.safeParse(supplier).success).toBe(true)
  })

  it('rejects an invalid email', () => {
    expect(supplierSchema.safeParse({ ...supplier, email: 'no-es-correo' }).success).toBe(false)
  })

  it('requires a name', () => {
    expect(supplierSchema.safeParse({ ...supplier, name: '  ' }).success).toBe(false)
  })
})

const order: PurchaseOrderInput = {
  supplierId,
  supplierReference: 'FAC-001',
  notes: '',
  items: [{ productId, quantityOrdered: 2, unitCost: 10 }],
}

describe('purchaseOrderSchema', () => {
  it('accepts a valid draft', () => {
    expect(purchaseOrderSchema.safeParse(order).success).toBe(true)
  })

  it('requires at least one item', () => {
    expect(purchaseOrderSchema.safeParse({ ...order, items: [] }).success).toBe(false)
  })

  it('rejects duplicate products', () => {
    expect(
      purchaseOrderSchema.safeParse({
        ...order,
        items: [order.items[0], { ...order.items[0], quantityOrdered: 1 }],
      }).success,
    ).toBe(false)
  })

  it('rejects non-positive ordered quantities', () => {
    expect(
      purchaseOrderSchema.safeParse({
        ...order,
        items: [{ ...order.items[0], quantityOrdered: 0 }],
      }).success,
    ).toBe(false)
  })
})

const receiving: ReceivingInput = {
  idempotencyKey: 'receive-1',
  supplierReference: 'FAC-001',
  notes: '',
  items: [{ purchaseOrderItemId: orderItemId, quantity: 2, unitCost: 10 }],
}

describe('receivingSchema', () => {
  it('accepts a valid partial receipt', () => {
    expect(receivingSchema.safeParse(receiving).success).toBe(true)
  })

  it('requires at least one received line', () => {
    expect(receivingSchema.safeParse({ ...receiving, items: [] }).success).toBe(false)
  })

  it('rejects duplicate order lines', () => {
    expect(
      receivingSchema.safeParse({
        ...receiving,
        items: [receiving.items[0], { ...receiving.items[0], quantity: 1 }],
      }).success,
    ).toBe(false)
  })

  it('rejects non-positive received quantities', () => {
    expect(
      receivingSchema.safeParse({
        ...receiving,
        items: [{ ...receiving.items[0], quantity: 0 }],
      }).success,
    ).toBe(false)
  })
})
