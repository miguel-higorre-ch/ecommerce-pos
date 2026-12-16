import { supabase } from '@/lib/supabase'
import type {
  FulfillmentStatus,
  OnlineOrder,
  OnlineOrderDetail,
  OnlineOrdersFilters,
  StoreCollectionMethod,
} from './types'

export async function listOnlineOrders(filters: OnlineOrdersFilters): Promise<OnlineOrder[]> {
  let query = supabase
    .from('orders')
    .select('*, order_payments(status)')
    .order('created_at', { ascending: false })
    .limit(200)

  if (filters.paymentStatus !== 'ALL') {
    query = query.eq('payment_status', filters.paymentStatus)
  }
  if (filters.fulfillmentStatus !== 'ALL') {
    query = query.eq('fulfillment_status', filters.fulfillmentStatus)
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []) as OnlineOrder[]
}

export async function getOnlineOrder(orderId: string): Promise<OnlineOrderDetail | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*), order_payments(*)')
    .eq('id', orderId)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return (data as OnlineOrderDetail | null) ?? null
}

export async function reviewOrderPayment(
  orderId: string,
  approve: boolean,
  reason?: string,
): Promise<string | null> {
  const { data, error } = await supabase.rpc('review_payment', {
    p_order_id: orderId,
    p_approve: approve,
    p_reason: reason?.trim() || undefined,
  })

  if (error) throw new Error(error.message)
  return data
}

export async function markOrderPaidAtStore(
  orderId: string,
  paymentMethod: StoreCollectionMethod,
): Promise<string | null> {
  const { data, error } = await supabase.rpc('mark_paid_at_store', {
    p_order_id: orderId,
    p_payment_method: paymentMethod,
  })
  if (error) throw new Error(error.message)
  return data
}

export async function updateOrderFulfillment(
  orderId: string,
  status: FulfillmentStatus,
): Promise<void> {
  const { error } = await supabase.rpc('update_fulfillment', {
    p_order_id: orderId,
    p_new_status: status,
  })
  if (error) throw new Error(error.message)
}

export async function cancelOnlineOrder(orderId: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_order', {
    p_order_id: orderId,
    p_reason: reason.trim(),
  })
  if (error) throw new Error(error.message)
}

/** Staff-only signed URL; the payment-proofs bucket is private (F1-04). */
export async function createPaymentProofUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 300)

  if (error) throw new Error(error.message)
  if (!data?.signedUrl) throw new Error('No se pudo generar el enlace del comprobante.')
  return data.signedUrl
}
