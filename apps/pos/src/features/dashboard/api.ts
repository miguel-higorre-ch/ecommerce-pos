import { supabase } from '@/lib/supabase'
import type { CashMovementRow, CashSessionRow, PoStatus } from '@/features/reports/types'

export interface OpenCashSessionWithRegister extends CashSessionRow {
  registerName: string
}

export interface PendingPurchaseOrderRow {
  id: string
  order_number: string
  status: PoStatus
  total: number
  created_at: string
  supplierName: string
}

export async function fetchOpenCashState(): Promise<{
  sessions: OpenCashSessionWithRegister[]
  movements: CashMovementRow[]
}> {
  const { data: sessionsData, error: sessionsError } = await supabase
    .from('cash_sessions')
    .select('*, cash_registers(name)')
    .eq('status', 'OPEN')
    .order('opened_at', { ascending: false })

  if (sessionsError) throw new Error(sessionsError.message)

  const sessions: OpenCashSessionWithRegister[] = sessionsData.map(
    ({ cash_registers, ...session }) => ({
      ...session,
      registerName: cash_registers?.name ?? 'Caja',
    }),
  )

  if (sessions.length === 0) {
    return { sessions, movements: [] }
  }

  const { data: movementsData, error: movementsError } = await supabase
    .from('cash_movements')
    .select('*')
    .in(
      'session_id',
      sessions.map((s) => s.id),
    )

  if (movementsError) throw new Error(movementsError.message)

  return { sessions, movements: movementsData }
}

export async function fetchPendingPurchaseOrders(): Promise<PendingPurchaseOrderRow[]> {
  const { data, error } = await supabase
    .from('purchase_orders')
    .select('*, suppliers(name)')
    .in('status', ['SUBMITTED', 'PARTIAL'])
    .order('created_at', { ascending: false })
    .limit(8)

  if (error) throw new Error(error.message)

  return data.map(({ suppliers, ...order }) => ({
    id: order.id,
    order_number: order.order_number,
    status: order.status,
    total: Number(order.total),
    created_at: order.created_at,
    supplierName: suppliers?.name ?? 'Proveedor',
  }))
}
