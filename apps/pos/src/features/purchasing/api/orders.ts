import type { PurchaseOrderInput, ReceivingInput } from '@storeops/validation'
import { supabase } from '@/lib/supabase'
import type {
  PurchaseOrder,
  PurchaseOrderFilters,
  PurchaseOrderWithSupplier,
  PurchaseOrderItem,
  GoodsReceipt,
  GoodsReceiptItem,
} from '../types'

export async function listPurchaseOrders(
  filters: PurchaseOrderFilters,
): Promise<PurchaseOrderWithSupplier[]> {
  let query = supabase
    .from('purchase_orders')
    .select('*, suppliers(name)')
    .order('created_at', { ascending: false })
    .limit(200)

  if (filters.from) query = query.gte('created_at', `${filters.from}T00:00:00`)
  if (filters.to) query = query.lte('created_at', `${filters.to}T23:59:59.999`)
  if (filters.status !== 'ALL') query = query.eq('status', filters.status)
  if (filters.supplierId) query = query.eq('supplier_id', filters.supplierId)
  if (filters.reference.trim()) {
    query = query.ilike('supplier_reference', `%${filters.reference.trim()}%`)
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data.map(({ suppliers, ...order }) => ({
    ...order,
    supplier_name: (suppliers as any)?.name ?? null,
  }))
}

export async function getPurchaseOrder(id: string): Promise<PurchaseOrderWithSupplier | null> {
  const { data, error } = await supabase
    .from('purchase_orders')
    .select('*, suppliers(name)')
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  const { suppliers, ...order } = data
  return { ...order, supplier_name: (suppliers as any)?.name ?? null }
}

export async function listPurchaseOrderItems(orderId: string): Promise<PurchaseOrderItem[]> {
  const { data, error } = await supabase
    .from('purchase_order_items')
    .select('*, products(name, sku)')
    .eq('purchase_order_id', orderId)
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data.map(({ products, ...item }) => ({
    ...item,
    product_name: (products as any)?.name ?? null,
    product_sku: (products as any)?.sku ?? null,
  }))
}

export async function createPurchaseOrder(input: PurchaseOrderInput): Promise<string> {
  const { data, error } = await supabase.rpc('create_purchase_order', {
    p_supplier_id: input.supplierId,
    p_supplier_reference: input.supplierReference?.trim() || null,
    p_notes: input.notes?.trim() || null,
    p_items: input.items.map((item) => ({
      product_id: item.productId,
      quantity_ordered: item.quantityOrdered,
      unit_cost: item.unitCost,
    })),
  })
  if (error) throw new Error(error.message)
  return data
}

export async function updatePurchaseOrder(
  id: string,
  input: PurchaseOrderInput,
): Promise<string> {
  const { data, error } = await supabase.rpc('update_purchase_order', {
    p_order_id: id,
    p_supplier_id: input.supplierId,
    p_supplier_reference: input.supplierReference?.trim() || null,
    p_notes: input.notes?.trim() || null,
    p_items: input.items.map((item) => ({
      product_id: item.productId,
      quantity_ordered: item.quantityOrdered,
      unit_cost: item.unitCost,
    })),
  })
  if (error) throw new Error(error.message)
  return data
}

export async function submitPurchaseOrder(id: string): Promise<PurchaseOrder> {
  const { data, error } = await supabase.rpc('submit_purchase_order', { p_order_id: id })
  if (error) throw new Error(error.message)
  return data
}

export async function cancelPurchaseOrder(id: string, reason: string): Promise<PurchaseOrder> {
  const { data, error } = await supabase.rpc('cancel_purchase_order', {
    p_order_id: id,
    p_reason: reason,
  })
  if (error) throw new Error(error.message)
  return data
}

export async function receivePurchaseOrder(
  id: string,
  input: ReceivingInput,
): Promise<string> {
  const { data, error } = await supabase.rpc('receive_purchase_order', {
    p_order_id: id,
    p_idempotency_key: input.idempotencyKey,
    p_supplier_reference: input.supplierReference?.trim() || null,
    p_notes: input.notes?.trim() || null,
    p_items: input.items.map((item) => ({
      purchase_order_item_id: item.purchaseOrderItemId,
      quantity: item.quantity,
      unit_cost: item.unitCost,
    })),
  })
  if (error) throw new Error(error.message)
  return data
}

export async function listGoodsReceipts(orderId: string): Promise<GoodsReceipt[]> {
  const { data, error } = await supabase
    .from('goods_receipts')
    .select('*')
    .eq('purchase_order_id', orderId)
    .order('received_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data
}

export async function listGoodsReceiptItems(receiptIds: string[]): Promise<GoodsReceiptItem[]> {
  if (receiptIds.length === 0) return []
  const { data, error } = await supabase
    .from('goods_receipt_items')
    .select('*, products(name, sku)')
    .in('receipt_id', receiptIds)
  if (error) throw new Error(error.message)
  return data.map(({ products, ...item }) => ({
    ...item,
    product_name: (products as any)?.name ?? null,
    product_sku: (products as any)?.sku ?? null,
  }))
}
