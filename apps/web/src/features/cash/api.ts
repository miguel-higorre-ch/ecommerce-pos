import { supabase } from '@/lib/supabase'
import type { Sale } from '@/features/sales/types'
import type { CashMovement, CashSession, CashSessionFilters } from './types'

export async function getMyOpenCashSession(): Promise<CashSession | null> {
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return null

  const { data, error } = await supabase
    .from('cash_sessions')
    .select('*')
    .eq('opened_by', userData.user.id)
    .eq('status', 'OPEN')
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function listCashSessions(filters: CashSessionFilters): Promise<CashSession[]> {
  let query = supabase
    .from('cash_sessions')
    .select('*')
    .order('opened_at', { ascending: false })
    .limit(100)

  if (filters.from) query = query.gte('opened_at', `${filters.from}T00:00:00`)
  if (filters.to) query = query.lte('opened_at', `${filters.to}T23:59:59.999`)
  if (filters.status !== 'ALL') query = query.eq('status', filters.status)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export async function getCashSession(id: string): Promise<CashSession | null> {
  const { data, error } = await supabase
    .from('cash_sessions')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function listCashMovements(sessionId: string): Promise<CashMovement[]> {
  const { data, error } = await supabase
    .from('cash_movements')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data
}

export async function listSessionSales(sessionId: string): Promise<Sale[]> {
  const { data, error } = await supabase
    .from('sales')
    .select('*')
    .eq('cash_session_id', sessionId)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data
}

export async function getProfileLabel(profileId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('full_name, email')
    .eq('id', profileId)
    .maybeSingle()
  if (error || !data) return null
  return data.full_name ?? data.email
}

export async function openCashSession(openingFloat: number, notes: string): Promise<CashSession> {
  const { data, error } = await supabase.rpc('open_cash_session', {
    p_opening_float: openingFloat,
    p_notes: notes.trim() === '' ? null : notes.trim(),
  })
  if (error) throw new Error(error.message)
  return data
}

export async function closeCashSession(
  sessionId: string,
  countedCash: number,
  notes: string,
): Promise<CashSession> {
  const { data, error } = await supabase.rpc('close_cash_session', {
    p_session_id: sessionId,
    p_counted_cash: countedCash,
    p_notes: notes.trim() === '' ? null : notes.trim(),
  })
  if (error) throw new Error(error.message)
  return data
}

export async function recordCashMovement(
  sessionId: string,
  movementType: 'IN' | 'OUT',
  amount: number,
  reason: string,
): Promise<CashMovement> {
  const { data, error } = await supabase.rpc('record_cash_movement', {
    p_session_id: sessionId,
    p_movement_type: movementType,
    p_amount: amount,
    p_reason: reason.trim(),
  })
  if (error) throw new Error(error.message)
  return data
}
