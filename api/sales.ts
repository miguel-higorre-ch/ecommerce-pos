import { createClient } from '@supabase/supabase-js'
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'

interface CheckoutBody {
  idempotencyKey?: unknown
  items?: unknown
  payments?: unknown
  discountTotal?: unknown
  notes?: unknown
}

function json(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body),
  }
}

/**
 * Transactional sale endpoint for AWS Lambda behind an API Gateway HTTP API
 * (payload format 2.0). Amplify Hosting rewrites `/api/*` to this API, so the
 * browser calls `/api/sales` same-origin and never sees server secrets.
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  if (event.requestContext.http.method !== 'POST') {
    return json(405, { error: 'Método no permitido' })
  }

  const authorization = event.headers.authorization
  if (!authorization?.startsWith('Bearer ')) {
    return json(401, { error: 'Sesión requerida' })
  }

  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) {
    return json(500, { error: 'Servidor sin configurar' })
  }

  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body ?? '', 'base64').toString('utf8')
    : event.body

  let body: CheckoutBody
  try {
    body = JSON.parse(rawBody ?? '') as CheckoutBody
  } catch {
    return json(400, { error: 'Cuerpo inválido' })
  }

  if (!body || typeof body !== 'object') {
    return json(400, { error: 'Cuerpo inválido' })
  }

  if (typeof body.idempotencyKey !== 'string' || body.idempotencyKey.trim() === '') {
    return json(400, { error: 'Falta la clave de idempotencia' })
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return json(400, { error: 'La venta debe tener al menos un producto' })
  }

  if (!Array.isArray(body.payments) || body.payments.length === 0) {
    return json(400, { error: 'La venta debe tener al menos un pago' })
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: authorization } },
  })

  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError || !userData.user) {
    return json(401, { error: 'Sesión inválida' })
  }

  const { data, error } = await supabase.rpc('post_sale', {
    p_idempotency_key: body.idempotencyKey.trim(),
    p_items: body.items,
    p_payments: body.payments,
    p_discount_total: typeof body.discountTotal === 'number' ? body.discountTotal : 0,
    p_notes: typeof body.notes === 'string' ? body.notes : null,
  })

  if (error) {
    const status = error.code === '42501' ? 403 : 400
    return json(status, { error: error.message })
  }

  return json(200, { saleId: data })
}
