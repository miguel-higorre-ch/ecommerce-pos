import type { Database } from '@storeops/shared'

type Tables = Database['public']['Tables']

export type InventoryMovement = Tables['inventory_movements']['Row']
export type InventoryMovementType = Database['public']['Enums']['inventory_movement_type']
export type StockCount = Tables['stock_counts']['Row']
export type StockCountItem = Tables['stock_count_items']['Row']
export type StockCountStatus = Database['public']['Enums']['stock_count_status']

export interface InventoryBalance {
  product_id: string
  quantity_on_hand: number
  average_cost: number
  updated_at: string
}
