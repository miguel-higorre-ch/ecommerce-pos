import { createOrderResultSchema, type CreateOrderResult } from '@storeops/validation'
import { supabase } from '../../lib/supabaseClient'
import type { StorefrontProduct } from '../../lib/types'
import { CheckoutError, toCheckoutError } from './errors'
import type { CreateOrderPayload } from './models'

const REQUEST_TIMEOUT_MS = 15000

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

/**
 * Same-origin in production: Amplify rewrites `/api/*` to the Lambda stage.
 * `VITE_API_BASE_URL` is only for local/preview stacks without that rewrite;
 * it must point to the API stage root, not to a secret-bearing URL.
 */
export const ORDERS_ENDPOINT = API_BASE_URL ? `${API_BASE_URL}/orders` : '/api/orders'

interface ApiErrorBody {
  error?: unknown
  code?: unknown
  retryAfterSeconds?: unknown
}

async function readApiError(
  response: Response,
): Promise<{ message: string | null; retryAfterSeconds: number | null }> {
  let body: ApiErrorBody | null = null
  try {
    body = (await response.json()) as ApiErrorBody
  } catch {
    body = null
  }

  return {
    message: typeof body?.error === 'string' ? body.error : null,
    retryAfterSeconds: typeof body?.retryAfterSeconds === 'number' ? body.retryAfterSeconds : null,
  }
}

function endpointError(status: number, apiError: Awaited<ReturnType<typeof readApiError>>): never {
  const message = apiError.message

  if (status === 429) {
    const seconds =
      apiError.retryAfterSeconds && apiError.retryAfterSeconds > 0
        ? Math.ceil(apiError.retryAfterSeconds)
        : null
    throw new CheckoutError(
      'rate_limited',
      seconds
        ? `Demasiados intentos. Inténtalo de nuevo en ${seconds} s.`
        : (message ?? 'Demasiados intentos. Espera un momento e inténtalo de nuevo.'),
    )
  }

  if (status === 403) {
    throw new CheckoutError(
      'captcha',
      message ?? 'La verificación de seguridad falló. Recarga la página e inténtalo de nuevo.',
    )
  }

  if (status >= 500) {
    throw new CheckoutError(
      'network',
      'La tienda no está disponible en este momento. Inténtalo de nuevo en unos minutos.',
    )
  }

  if (message) {
    throw toCheckoutError({ message })
  }

  throw new CheckoutError(
    'unknown',
    'No pudimos crear el pedido. Revisa tus datos e inténtalo de nuevo.',
  )
}

export async function createOrderRequest(
  payload: CreateOrderPayload,
  idempotencyKey: string,
): Promise<CreateOrderResult> {
  const { captcha_token: captchaToken, ...orderPayload } = payload

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  let response: Response
  try {
    response = await fetch(ORDERS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey,
        captchaToken,
        payload: orderPayload,
      }),
      signal: controller.signal,
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new CheckoutError(
        'network',
        'La tienda tardó demasiado en responder. Revisa tu conexión e inténtalo de nuevo.',
      )
    }
    throw toCheckoutError(error)
  } finally {
    clearTimeout(timeoutId)
  }

  if (!response.ok) {
    endpointError(response.status, await readApiError(response))
  }

  let data: unknown
  try {
    data = await response.json()
  } catch {
    throw new CheckoutError(
      'unknown',
      'La tienda devolvió una respuesta inesperada. Revisa tu pedido antes de reintentar.',
    )
  }

  const parsed = createOrderResultSchema.safeParse(data)
  if (!parsed.success) {
    throw new CheckoutError(
      'unknown',
      'La tienda devolvió una respuesta inesperada. Revisa tu pedido antes de reintentar.',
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
