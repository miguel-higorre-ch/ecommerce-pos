import type { Database } from '@storeops/shared'

type Tables = Database['public']['Tables']

export type CashRegister = Tables['cash_registers']['Row']
export type CashSession = Tables['cash_sessions']['Row']
export type CashMovement = Tables['cash_movements']['Row']
export type CashSessionStatus = Database['public']['Enums']['cash_session_status']
export type CashMovementType = Database['public']['Enums']['cash_movement_type']

export interface CashSessionFilters {
  from: string
  to: string
  status: CashSessionStatus | 'ALL'
}
