import type { Database } from '@storeops/shared'

type Tables = Database['public']['Tables']

export type Supplier = Tables['suppliers']['Row']
export type Customer = Tables['customers']['Row']
export type PurchaseOrder = Tables['purchase_orders']['Row']
export type PurchaseOrderItem = Tables['purchase_order_items']['Row'] & {
  product_name?: string | null
  product_sku?: string | null
}
export type GoodsReceipt = Tables['goods_receipts']['Row']
export type GoodsReceiptItem = Tables['goods_receipt_items']['Row'] & {
  product_name?: string | null
  product_sku?: string | null
}
export type PurchaseStatus = Database['public']['Enums']['po_status']

export interface PurchaseOrderWithSupplier extends PurchaseOrder {
  supplier_name: string | null
}

export interface PurchaseOrderFilters {
  from: string
  to: string
  status: PurchaseStatus | 'ALL'
  supplierId: string
  reference: string
}
