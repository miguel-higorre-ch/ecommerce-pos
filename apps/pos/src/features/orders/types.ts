import type { Database } from '@storeops/shared'

type OrderRow = Database['public']['Tables']['orders']['Row']
type OrderItemRow = Database['public']['Tables']['order_items']['Row']
type OrderPaymentRow = Database['public']['Tables']['order_payments']['Row']
export type StoreCollectionMethod = Extract<Database['public']['Enums']['payment_method'], 'CASH' | 'QR' | 'CARD'>

export type PaymentStatus =
  'pending' | 'proof_submitted' | 'paid' | 'rejected' | 'cancelled' | 'expired'

export type FulfillmentStatus =
  'new' | 'preparing' | 'ready_for_pickup' | 'shipped' | 'completed' | 'cancelled'

export interface OnlineOrder extends OrderRow {
  order_payments: Array<{ status: string }>
}

export interface OnlineOrderDetail extends OrderRow {
  order_items: OrderItemRow[]
  order_payments: OrderPaymentRow[]
}

export interface OnlineOrdersFilters {
  paymentStatus: PaymentStatus | 'ALL'
  fulfillmentStatus: FulfillmentStatus | 'ALL'
  search: string
}
