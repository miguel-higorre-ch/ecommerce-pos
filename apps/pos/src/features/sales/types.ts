import type { Database } from '@storeops/shared'

type Tables = Database['public']['Tables']

export type Sale = Tables['sales']['Row']
export type SaleItem = Tables['sale_items']['Row']
export type SalePayment = Tables['sale_payments']['Row']
export type PaymentMethod = Database['public']['Enums']['payment_method']
export type SaleStatus = Database['public']['Enums']['sale_status']
export type SaleChannel = Database['public']['Enums']['sale_channel']

export interface SalesFilters {
  from: string
  to: string
  status: SaleStatus | 'ALL'
  receipt: string
}
