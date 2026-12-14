import type { Json } from '@storeops/shared'
import { createOrderResultSchema, type CreateOrderResult } from '@storeops/validation'
import { supabase } from '../../lib/supabaseClient'
import type { StorefrontProduct } from '../../lib/types'
import { CheckoutError, toCheckoutError } from './errors'
import type { CreateOrderPayload } from './models'

export async function createOrderRequest(
  payload: CreateOrderPayload,
  idempotencyKey: string,
): Promise<CreateOrderResult> {
  const { data, error } = await supabase.rpc('create_order', {
    p_idempotency_key: idempotencyKey,
    p_payload: payload as unknown as Json,
  })

  if (error) {
    throw toCheckoutError(error)
  }

  const parsed = createOrderResultSchema.safeParse(data)
  if (!parsed.success) {
    throw new CheckoutError(
      'unknown',
      'La tienda devolvió una respuesta inesperada. Revisa tu pedido en unos minutos antes de volver a intentarlo.',
    )
  }

  return parsed.data
}

export async function fetchCurrentProducts(
  productIds: string[],
): Promise<Map<string, StorefrontProduct>> {
  if (productIds.length === 0) return new Map()

  const { data, error } = await supabase
    .from('storefront_products')
    .select('*')
    .in('id', productIds)

  if (error) {
    throw new CheckoutError(
      'network',
      'No pudimos verificar el stock actual. Revisa tu conexión e inténtalo de nuevo.',
    )
  }

  return new Map((data ?? []).map((product) => [product.id, product]))
}
