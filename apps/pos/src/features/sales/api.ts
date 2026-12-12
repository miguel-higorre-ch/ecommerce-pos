import type { CheckoutInput } from '@storeops/validation'
import { supabase } from '@/lib/supabase'
import type { Sale, SaleItem, SalePayment, SalesFilters } from './types'

export async function listSales(filters: SalesFilters): Promise<Sale[]> {
  let query = supabase
    .from('sales')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200)

  if (filters.from) query = query.gte('created_at', `${filters.from}T00:00:00`)
  if (filters.to) query = query.lte('created_at', `${filters.to}T23:59:59.999`)
  if (filters.status !== 'ALL') query = query.eq('status', filters.status)
  if (filters.receipt.trim()) query = query.ilike('receipt_number', `%${filters.receipt.trim()}%`)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export async function getSale(id: string): Promise<Sale | null> {
  const { data, error } = await supabase.from('sales').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function listSaleItems(saleId: string): Promise<SaleItem[]> {
  const { data, error } = await supabase
    .from('sale_items')
    .select('*')
    .eq('sale_id', saleId)
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data
}

export async function listSalePayments(saleId: string): Promise<SalePayment[]> {
  const { data, error } = await supabase
    .from('sale_payments')
    .select('*')
    .eq('sale_id', saleId)
    .order('created_at', { ascending: true })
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

export async function postSale(input: CheckoutInput): Promise<string> {
  if (import.meta.env.DEV) {
    const { data, error } = await supabase.rpc('post_sale', {
      p_idempotency_key: input.idempotencyKey,
      p_items: input.items,
      p_payments: input.payments,
      p_discount_total: input.discountTotal,
      p_notes: input.notes ?? null,
    })
    if (error) throw new Error(error.message)
    return data
  }

  const { data: sessionData } = await supabase.auth.getSession()
  const token = sessionData.session?.access_token
  if (!token) throw new Error('Sesión requerida')

  const response = await fetch('/api/sales', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  })

  const payload = (await response.json().catch(() => null)) as {
    saleId?: string
    error?: string
  } | null

  if (!response.ok || !payload?.saleId) {
    throw new Error(payload?.error ?? 'No se pudo registrar la venta')
  }

  return payload.saleId
}
