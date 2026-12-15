import { createHmac } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { createOrderRequestSchema, createOrderResultSchema } from '@storeops/validation'
import type { Database, Json } from '../packages/shared/src/database.types'

const MAX_BODY_BYTES = 64 * 1024
const CAPTCHA_TIMEOUT_MS = 5000

const CAPTCHA_ENDPOINTS = {
  turnstile: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
  hcaptcha: 'https://api.hcaptcha.com/siteverify',
} as const

export type CaptchaProvider = keyof typeof CAPTCHA_ENDPOINTS

export interface OrdersConfig {
  supabaseUrl: string
  serviceRoleKey: string
  captchaProvider: CaptchaProvider
  captchaSecret: string
  hashSecret: string
  ipLimit: number
  phoneLimit: number
  windowSeconds: number
}

export interface RateLimitDecision {
  allowed: boolean
  retryAfterSeconds: number
}

export interface OrdersStore {
  consumeRateLimit(bucket: string, limit: number, windowSeconds: number): Promise<RateLimitDecision>
  createOrder(payload: Json, idempotencyKey: string): Promise<Json>
}

export interface CaptchaVerifier {
  verify(input: { token: string; remoteIp: string }): Promise<{ ok: boolean }>
}

export interface OrdersHandlerDeps {
  config: OrdersConfig
  store: OrdersStore
  captchaVerifier: CaptchaVerifier
}

class ConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigError'
  }
}

export class OrdersStoreError extends Error {
  readonly code: string | null
  readonly unavailable: boolean

  constructor(message: string, options: { code?: string | null; unavailable?: boolean } = {}) {
    super(message)
    this.name = 'OrdersStoreError'
    this.code = options.code ?? null
    this.unavailable = options.unavailable ?? false
  }
}

function json(
  statusCode: number,
  body: unknown,
  headers: Record<string, string> = {},
): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
    body: JSON.stringify(body),
  }
}

function readInteger(
  env: Record<string, string | undefined>,
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = env[name]?.trim()
  if (!raw) return fallback

  const value = Number(raw)
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new ConfigError(`${name} debe ser un entero entre ${min} y ${max}`)
  }

  return value
}

function isCaptchaProvider(value: string): value is CaptchaProvider {
  return value === 'turnstile' || value === 'hcaptcha'
}

export function readOrdersConfig(env: Record<string, string | undefined>): OrdersConfig {
  const supabaseUrl = env.SUPABASE_URL?.trim()
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const captchaSecret = env.CAPTCHA_SECRET?.trim()

  if (!supabaseUrl) throw new ConfigError('SUPABASE_URL no está configurada')
  if (!serviceRoleKey) throw new ConfigError('SUPABASE_SERVICE_ROLE_KEY no está configurada')
  if (!captchaSecret) throw new ConfigError('CAPTCHA_SECRET no está configurado')

  const provider = env.CAPTCHA_PROVIDER?.trim().toLowerCase() || 'turnstile'
  if (!isCaptchaProvider(provider)) {
    throw new ConfigError('CAPTCHA_PROVIDER debe ser turnstile o hcaptcha')
  }

  return {
    supabaseUrl,
    serviceRoleKey,
    captchaProvider: provider,
    captchaSecret,
    hashSecret: env.ORDER_RATE_LIMIT_HASH_SECRET?.trim() || captchaSecret,
    ipLimit: readInteger(env, 'ORDER_RATE_LIMIT_IP', 20, 1, 100000),
    phoneLimit: readInteger(env, 'ORDER_RATE_LIMIT_PHONE', 3, 1, 100000),
    windowSeconds: readInteger(env, 'ORDER_RATE_LIMIT_WINDOW_SECONDS', 600, 60, 86400),
  }
}

function hashBucket(secret: string, scope: 'ip' | 'phone', value: string): string {
  return `${scope}:${createHmac('sha256', secret).update(value).digest('hex')}`
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '')
}

/**
 * API Gateway HTTP API puts the immediate TCP peer in requestContext. When the
 * request arrives through the Amplify `/api/*` rewrite, that peer is Amplify,
 * so the client address is taken from the first X-Forwarded-For entry instead.
 * Keep the API stage non-public; a forged header only changes which bucket the
 * caller consumes, it does not bypass the captcha or the per-phone limit.
 */
export function getClientIp(event: APIGatewayProxyEventV2): string {
  const forwarded =
    event.headers['x-forwarded-for'] ??
    event.headers['X-Forwarded-For'] ??
    event.headers['X-Forwarded-for']

  const candidate = forwarded?.split(',')[0]?.trim()
  if (candidate) return candidate

  return event.requestContext?.http?.sourceIp ?? 'unknown'
}

function parseRateLimitDecision(data: unknown): RateLimitDecision | null {
  if (typeof data !== 'object' || data === null) return null

  const record = data as Record<string, unknown>
  if (typeof record.allowed !== 'boolean') return null
  if (typeof record.retry_after_seconds !== 'number') return null
  if (!Number.isFinite(record.retry_after_seconds)) return null

  return {
    allowed: record.allowed,
    retryAfterSeconds: Math.max(1, Math.ceil(record.retry_after_seconds)),
  }
}

export function createSupabaseOrdersStore(
  config: Pick<OrdersConfig, 'supabaseUrl' | 'serviceRoleKey'>,
): OrdersStore {
  const client = createClient<Database>(config.supabaseUrl, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  return {
    async consumeRateLimit(bucket, limit, windowSeconds) {
      const { data, error } = await client.rpc('consume_order_rate_limit', {
        p_bucket: bucket,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      })

      if (error) {
        throw new OrdersStoreError(error.message, { code: error.code, unavailable: true })
      }

      const decision = parseRateLimitDecision(data)
      if (!decision) {
        throw new OrdersStoreError('Respuesta inválida del limitador de tasa', {
          unavailable: true,
        })
      }

      return decision
    },

    async createOrder(payload, idempotencyKey) {
      const { data, error } = await client.rpc('create_order', {
        p_idempotency_key: idempotencyKey,
        p_payload: payload,
      })

      if (error) {
        throw new OrdersStoreError(error.message, { code: error.code })
      }

      return data
    },
  }
}

function isCaptchaResponse(value: unknown): value is {
  success: boolean
  'error-codes'?: string[]
} {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  if (typeof record.success !== 'boolean') return false
  if (record['error-codes'] === undefined) return true
  return (
    Array.isArray(record['error-codes']) &&
    record['error-codes'].every((code) => typeof code === 'string')
  )
}

export function createCaptchaVerifier(
  config: Pick<OrdersConfig, 'captchaProvider' | 'captchaSecret'>,
  fetchImpl: typeof fetch = fetch,
): CaptchaVerifier {
  return {
    async verify({ token, remoteIp }) {
      const form = new URLSearchParams({
        secret: config.captchaSecret,
        response: token,
      })
      if (remoteIp && remoteIp !== 'unknown') form.set('remoteip', remoteIp)

      const response = await fetchImpl(CAPTCHA_ENDPOINTS[config.captchaProvider], {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
        signal: AbortSignal.timeout(CAPTCHA_TIMEOUT_MS),
      })

      if (!response.ok) {
        throw new Error(`El proveedor de captcha respondió ${response.status}`)
      }

      const payload: unknown = await response.json()
      if (!isCaptchaResponse(payload)) {
        throw new Error('El proveedor de captcha devolvió una respuesta inválida')
      }

      return { ok: payload.success }
    },
  }
}

function logFailure(scope: string, event: APIGatewayProxyEventV2, error: unknown): void {
  const requestId = event.requestContext?.requestId ?? 'unknown'
  const message = error instanceof Error ? error.message : 'error desconocido'
  console.error(`[orders] ${scope} requestId=${requestId}: ${message}`)
}

function rateLimited(retryAfterSeconds: number): APIGatewayProxyResultV2 {
  const retryAfter = Math.max(1, Math.ceil(retryAfterSeconds))
  return json(
    429,
    {
      error: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
      code: 'rate_limited',
      retryAfterSeconds: retryAfter,
    },
    { 'Retry-After': String(retryAfter) },
  )
}

function readRawBody(event: APIGatewayProxyEventV2): string {
  return event.isBase64Encoded
    ? Buffer.from(event.body ?? '', 'base64').toString('utf8')
    : (event.body ?? '')
}

export async function handleOrdersRequest(
  event: APIGatewayProxyEventV2,
  deps: OrdersHandlerDeps,
): Promise<APIGatewayProxyResultV2> {
  if (event.requestContext?.http?.method !== 'POST') {
    return json(405, { error: 'Método no permitido', code: 'method_not_allowed' })
  }

  const rawBody = readRawBody(event)
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return json(413, { error: 'El pedido es demasiado grande', code: 'payload_too_large' })
  }

  let body: unknown
  try {
    body = JSON.parse(rawBody)
  } catch {
    return json(400, { error: 'Cuerpo inválido', code: 'invalid_json' })
  }

  const request = createOrderRequestSchema.safeParse(body)
  if (!request.success) {
    const issue = request.error.issues[0]
    return json(400, {
      error: issue?.message ?? 'Datos del pedido inválidos',
      code: 'validation_error',
      field: issue?.path.join('.') || undefined,
    })
  }

  const { idempotencyKey, captchaToken, payload } = request.data
  const clientIp = getClientIp(event)
  const ipBucket = hashBucket(deps.config.hashSecret, 'ip', clientIp)
  const phoneBucket = hashBucket(
    deps.config.hashSecret,
    'phone',
    normalizePhone(payload.customer_phone),
  )

  let decision: RateLimitDecision
  try {
    decision = await deps.store.consumeRateLimit(
      ipBucket,
      deps.config.ipLimit,
      deps.config.windowSeconds,
    )
  } catch (error) {
    logFailure('ip_rate_limit', event, error)
    return json(503, {
      error: 'La tienda no está disponible en este momento. Inténtalo de nuevo.',
      code: 'service_unavailable',
    })
  }

  if (!decision.allowed) return rateLimited(decision.retryAfterSeconds)

  let captcha: { ok: boolean }
  try {
    captcha = await deps.captchaVerifier.verify({ token: captchaToken, remoteIp: clientIp })
  } catch (error) {
    logFailure('captcha', event, error)
    return json(503, {
      error: 'No pudimos verificar la seguridad. Inténtalo de nuevo.',
      code: 'captcha_unavailable',
    })
  }

  if (!captcha.ok) {
    return json(403, {
      error: 'Verificación de seguridad inválida. Recarga la página e inténtalo de nuevo.',
      code: 'captcha_failed',
    })
  }

  try {
    decision = await deps.store.consumeRateLimit(
      phoneBucket,
      deps.config.phoneLimit,
      deps.config.windowSeconds,
    )
  } catch (error) {
    logFailure('phone_rate_limit', event, error)
    return json(503, {
      error: 'La tienda no está disponible en este momento. Inténtalo de nuevo.',
      code: 'service_unavailable',
    })
  }

  if (!decision.allowed) return rateLimited(decision.retryAfterSeconds)

  let created: Json
  try {
    created = await deps.store.createOrder(payload as unknown as Json, idempotencyKey)
  } catch (error) {
    logFailure('create_order', event, error)

    if (error instanceof OrdersStoreError && !error.unavailable && error.code) {
      const isClientError =
        error.code.startsWith('22') || error.code.startsWith('23') || error.code === 'P0001'

      if (isClientError) {
        return json(400, { error: error.message, code: 'order_rejected' })
      }
    }

    return json(503, {
      error: 'No pudimos crear el pedido. Inténtalo de nuevo en unos minutos.',
      code: 'service_unavailable',
    })
  }

  const result = createOrderResultSchema.safeParse(created)
  if (!result.success) {
    logFailure('create_order_response', event, new Error('Respuesta inesperada'))
    return json(502, {
      error: 'La tienda devolvió una respuesta inesperada. Revisa tu pedido antes de reintentar.',
      code: 'invalid_response',
    })
  }

  return json(201, result.data)
}

export function createOrdersHandler(
  deps: OrdersHandlerDeps,
): (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyResultV2> {
  return (event) => handleOrdersRequest(event, deps)
}

/**
 * Lambda entry point for `POST /orders` (Amplify exposes it as `/api/orders`).
 * The service-role key and captcha secret are read only from the Lambda
 * environment; neither is ever sent to the browser.
 */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  let config: OrdersConfig
  try {
    config = readOrdersConfig(process.env)
  } catch (error) {
    logFailure('config', event, error)
    return json(500, { error: 'Servidor sin configurar', code: 'server_not_configured' })
  }

  return handleOrdersRequest(event, {
    config,
    store: createSupabaseOrdersStore(config),
    captchaVerifier: createCaptchaVerifier(config),
  })
}
