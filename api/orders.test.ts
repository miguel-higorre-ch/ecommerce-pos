import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { APIGatewayProxyEventV2 } from 'aws-lambda'
import {
  createCaptchaVerifier,
  createOrdersHandler,
  getClientIp,
  OrdersStoreError,
  readOrdersConfig,
  type CaptchaVerifier,
  type OrdersConfig,
  type OrdersStore,
  type RateLimitDecision,
} from './orders'

const PRODUCT_ID = '11111111-1111-4111-8111-111111111111'
const PUBLIC_TOKEN = '22222222-2222-4222-8222-222222222222'
const IDEMPOTENCY_KEY = 'idem-key-00000001'

const config: OrdersConfig = {
  supabaseUrl: 'http://127.0.0.1:54321',
  serviceRoleKey: 'service-role-secret',
  captchaProvider: 'turnstile',
  captchaSecret: 'captcha-secret',
  hashSecret: 'hash-secret',
  ipLimit: 5,
  phoneLimit: 3,
  windowSeconds: 600,
}

const validPayload = {
  customer_name: 'Ana Pérez',
  customer_phone: '71234567',
  customer_email: 'ana@example.com',
  delivery_method: 'pickup',
  delivery_address: '',
  doc_type: '',
  doc_number: '',
  legal_name: '',
  payment_method: 'manual_qr',
  items: [{ product_id: PRODUCT_ID, quantity: 2 }],
}

const validBody = {
  idempotencyKey: IDEMPOTENCY_KEY,
  captchaToken: 'turnstile-token',
  payload: validPayload,
}

interface StoreCalls {
  rateLimits: Array<{ bucket: string; limit: number; windowSeconds: number }>
  orders: Array<{ payload: unknown; idempotencyKey: string }>
}

function fakeStore(overrides: Partial<OrdersStore> = {}): {
  store: OrdersStore
  calls: StoreCalls
} {
  const calls: StoreCalls = { rateLimits: [], orders: [] }

  const store: OrdersStore = {
    async consumeRateLimit(bucket, limit, windowSeconds) {
      calls.rateLimits.push({ bucket, limit, windowSeconds })
      return { allowed: true, retryAfterSeconds: 0 }
    },
    async createOrder(payload, idempotencyKey) {
      calls.orders.push({ payload, idempotencyKey })
      return {
        order_number: 1001,
        public_token: PUBLIC_TOKEN,
        total: 91,
        expires_at: null,
      }
    },
    ...overrides,
  }

  return { store, calls }
}

function fakeCaptcha(ok = true): { verifier: CaptchaVerifier; calls: unknown[] } {
  const calls: unknown[] = []
  return {
    calls,
    verifier: {
      async verify(input) {
        calls.push(input)
        return { ok }
      },
    },
  }
}

function makeEvent(body: unknown = validBody, overrides: Record<string, unknown> = {}) {
  return {
    version: '2.0',
    routeKey: 'POST /orders',
    rawPath: '/orders',
    rawQueryString: '',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': '203.0.113.10, 10.0.0.1',
    },
    requestContext: {
      accountId: 'account',
      apiId: 'api',
      domainName: 'api.example.com',
      domainPrefix: 'api',
      http: {
        method: 'POST',
        path: '/orders',
        protocol: 'HTTP/1.1',
        sourceIp: '10.0.0.1',
        userAgent: 'vitest',
      },
      requestId: 'request-1',
      routeKey: 'POST /orders',
      stage: '$default',
      time: '15/Dec/2026:00:00:00 +0000',
      timeEpoch: 0,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
    isBase64Encoded: false,
    ...overrides,
  } as APIGatewayProxyEventV2
}

interface StructuredResult {
  statusCode: number
  headers?: Record<string, boolean | number | string>
  body: string
}

async function callHandler(
  options: {
    config?: OrdersConfig
    store?: OrdersStore
    captcha?: CaptchaVerifier
    event?: APIGatewayProxyEventV2
  } = {},
): Promise<StructuredResult> {
  const handler = createOrdersHandler({
    config: options.config ?? config,
    store: options.store ?? fakeStore().store,
    captchaVerifier: options.captcha ?? fakeCaptcha().verifier,
  })

  const result = await handler(options.event ?? makeEvent())
  if (typeof result === 'string' || typeof result.statusCode !== 'number' || !result.body) {
    throw new Error('Expected a structured API Gateway response')
  }

  return {
    statusCode: result.statusCode,
    headers: result.headers,
    body: result.body,
  }
}

function body(result: StructuredResult): Record<string, unknown> {
  return JSON.parse(result.body) as Record<string, unknown>
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('POST /orders', () => {
  it('rejects methods other than POST', async () => {
    const event = makeEvent(validBody, {
      requestContext: {
        ...(makeEvent().requestContext as object),
        http: {
          method: 'GET',
          path: '/orders',
          protocol: 'HTTP/1.1',
          sourceIp: '10.0.0.1',
          userAgent: 'vitest',
        },
      },
    })

    const result = await callHandler({ event })

    expect(result.statusCode).toBe(405)
    expect(body(result).code).toBe('method_not_allowed')
  })

  it('rejects malformed JSON', async () => {
    const result = await callHandler({ event: makeEvent('{not-json') })

    expect(result.statusCode).toBe(400)
    expect(body(result).code).toBe('invalid_json')
  })

  it('rejects an oversized body', async () => {
    const result = await callHandler({
      event: makeEvent('x'.repeat(64 * 1024 + 1)),
    })

    expect(result.statusCode).toBe(413)
    expect(body(result).code).toBe('payload_too_large')
  })

  it('validates the payload before touching captcha or the database', async () => {
    const store = fakeStore()
    const captcha = fakeCaptcha()
    const result = await callHandler({
      store: store.store,
      captcha: captcha.verifier,
      event: makeEvent({
        idempotencyKey: IDEMPOTENCY_KEY,
        captchaToken: '',
        payload: validPayload,
      }),
    })

    expect(result.statusCode).toBe(400)
    expect(body(result).code).toBe('validation_error')
    expect(captcha.calls).toHaveLength(0)
    expect(store.calls.rateLimits).toHaveLength(0)
    expect(store.calls.orders).toHaveLength(0)
  })

  it('rejects a payload with no items', async () => {
    const result = await callHandler({
      event: makeEvent({
        ...validBody,
        payload: { ...validPayload, items: [] },
      }),
    })

    expect(result.statusCode).toBe(400)
    expect(body(result).code).toBe('validation_error')
  })

  it('returns 4xx when the captcha token is invalid', async () => {
    const store = fakeStore()
    const captcha = fakeCaptcha(false)
    const result = await callHandler({
      store: store.store,
      captcha: captcha.verifier,
    })

    expect(result.statusCode).toBe(403)
    expect(body(result).code).toBe('captcha_failed')
    expect(captcha.calls).toEqual([{ token: 'turnstile-token', remoteIp: '203.0.113.10' }])
    expect(store.calls.orders).toHaveLength(0)
  })

  it('fails closed when the captcha provider is unavailable', async () => {
    const store = fakeStore()
    const result = await callHandler({
      store: store.store,
      captcha: {
        async verify() {
          throw new Error('provider timeout')
        },
      },
    })

    expect(result.statusCode).toBe(503)
    expect(body(result).code).toBe('captcha_unavailable')
    expect(store.calls.orders).toHaveLength(0)
  })

  it('returns 429 with Retry-After when the IP limit is exceeded', async () => {
    const store = fakeStore({
      async consumeRateLimit() {
        return { allowed: false, retryAfterSeconds: 42 }
      },
    })
    const captcha = fakeCaptcha()
    const result = await callHandler({ store: store.store, captcha: captcha.verifier })

    expect(result.statusCode).toBe(429)
    expect(body(result)).toMatchObject({ code: 'rate_limited', retryAfterSeconds: 42 })
    expect(result.headers?.['Retry-After']).toBe('42')
    expect(captcha.calls).toHaveLength(0)
    expect(store.calls.orders).toHaveLength(0)
  })

  it('returns 429 when the phone limit is exceeded and does not create the order', async () => {
    let calls = 0
    const store = fakeStore({
      async consumeRateLimit() {
        calls += 1
        const decision: RateLimitDecision =
          calls === 1
            ? { allowed: true, retryAfterSeconds: 0 }
            : { allowed: false, retryAfterSeconds: 7 }
        return decision
      },
    })
    const captcha = fakeCaptcha()
    const result = await callHandler({ store: store.store, captcha: captcha.verifier })

    expect(result.statusCode).toBe(429)
    expect(result.headers?.['Retry-After']).toBe('7')
    expect(captcha.calls).toHaveLength(1)
    expect(store.calls.orders).toHaveLength(0)
  })

  it('creates the order after captcha and both rate limits pass', async () => {
    const store = fakeStore()
    const captcha = fakeCaptcha()
    const result = await callHandler({ store: store.store, captcha: captcha.verifier })

    expect(result.statusCode).toBe(201)
    expect(body(result)).toEqual({
      order_number: 1001,
      public_token: PUBLIC_TOKEN,
      total: 91,
      expires_at: null,
    })
    expect(store.calls.orders).toEqual([{ payload: validPayload, idempotencyKey: IDEMPOTENCY_KEY }])
    expect(captcha.calls).toHaveLength(1)
  })

  it('normalizes the minimal storefront payload before calling create_order', async () => {
    const store = fakeStore()
    const minimalPayload = {
      customer_name: 'Ana Pérez',
      customer_phone: '71234567',
      delivery_method: 'pickup',
      payment_method: 'manual_qr',
      items: [{ product_id: PRODUCT_ID, quantity: 1 }],
    }

    const result = await callHandler({
      store: store.store,
      event: makeEvent({ ...validBody, payload: minimalPayload }),
    })

    expect(result.statusCode).toBe(201)
    expect(store.calls.orders[0]?.payload).toMatchObject({
      ...minimalPayload,
      customer_email: '',
      delivery_address: '',
      doc_type: '',
      doc_number: '',
      legal_name: '',
    })
  })

  it('never includes the service-role key or captcha secret in the response', async () => {
    const result = await callHandler()
    const serialized = JSON.stringify(result)

    expect(serialized).not.toContain(config.serviceRoleKey)
    expect(serialized).not.toContain(config.captchaSecret)
  })

  it('hashes the IP and phone into rate-limit buckets', async () => {
    const store = fakeStore()
    await callHandler({ store: store.store })

    const buckets = store.calls.rateLimits.map((call) => call.bucket)
    expect(buckets).toHaveLength(2)
    expect(buckets[0]).toMatch(/^ip:[a-f0-9]{64}$/)
    expect(buckets[1]).toMatch(/^phone:[a-f0-9]{64}$/)
    expect(buckets.join(' ')).not.toContain('203.0.113.10')
    expect(buckets.join(' ')).not.toContain('71234567')
  })

  it('maps create_order validation errors to 400 with the server message', async () => {
    const store = fakeStore({
      async createOrder() {
        throw new OrdersStoreError('sin_stock: disponible 1.000, solicitado 2.000 (sku: HER-001)', {
          code: '22023',
        })
      },
    })

    const result = await callHandler({ store: store.store })

    expect(result.statusCode).toBe(400)
    expect(body(result)).toMatchObject({
      code: 'order_rejected',
      error: 'sin_stock: disponible 1.000, solicitado 2.000 (sku: HER-001)',
    })
  })

  it('fails closed when the rate limiter is unavailable', async () => {
    const store = fakeStore({
      async consumeRateLimit() {
        throw new OrdersStoreError('connection refused', { unavailable: true })
      },
    })

    const result = await callHandler({ store: store.store })

    expect(result.statusCode).toBe(503)
    expect(body(result).code).toBe('service_unavailable')
  })

  it('returns 502 when create_order returns an unexpected shape', async () => {
    const store = fakeStore({
      async createOrder() {
        return null
      },
    })

    const result = await callHandler({ store: store.store })

    expect(result.statusCode).toBe(502)
    expect(body(result).code).toBe('invalid_response')
  })
})

describe('getClientIp', () => {
  it('uses the first forwarded address behind the Amplify rewrite', () => {
    expect(getClientIp(makeEvent())).toBe('203.0.113.10')
  })

  it('falls back to the API Gateway source IP', () => {
    const event = makeEvent(validBody, { headers: {} })
    expect(getClientIp(event)).toBe('10.0.0.1')
  })
})

describe('readOrdersConfig', () => {
  const baseEnv = {
    SUPABASE_URL: 'http://127.0.0.1:54321',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role',
    CAPTCHA_SECRET: 'captcha-secret',
  }

  it('never falls back to the anon key for server writes', () => {
    expect(() =>
      readOrdersConfig({
        SUPABASE_URL: baseEnv.SUPABASE_URL,
        SUPABASE_ANON_KEY: 'anon-key',
        CAPTCHA_SECRET: baseEnv.CAPTCHA_SECRET,
      }),
    ).toThrow(/SUPABASE_SERVICE_ROLE_KEY/)
  })

  it('requires a captcha secret', () => {
    expect(() =>
      readOrdersConfig({
        SUPABASE_URL: baseEnv.SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY: baseEnv.SUPABASE_SERVICE_ROLE_KEY,
      }),
    ).toThrow(/CAPTCHA_SECRET/)
  })

  it('uses safe defaults and accepts overrides', () => {
    const defaults = readOrdersConfig(baseEnv)
    expect(defaults).toMatchObject({
      captchaProvider: 'turnstile',
      ipLimit: 20,
      phoneLimit: 3,
      windowSeconds: 600,
    })

    const custom = readOrdersConfig({
      ...baseEnv,
      CAPTCHA_PROVIDER: 'hcaptcha',
      ORDER_RATE_LIMIT_IP: '7',
      ORDER_RATE_LIMIT_PHONE: '2',
      ORDER_RATE_LIMIT_WINDOW_SECONDS: '120',
    })
    expect(custom).toMatchObject({
      captchaProvider: 'hcaptcha',
      ipLimit: 7,
      phoneLimit: 2,
      windowSeconds: 120,
    })
  })
})

describe('createCaptchaVerifier', () => {
  it('verifies a Turnstile token with the secret and remote IP', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true })))
    const verifier = createCaptchaVerifier(config, fetchMock as unknown as typeof fetch)

    const result = await verifier.verify({ token: 'token-1', remoteIp: '203.0.113.10' })

    expect(result).toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify')
    expect(init.method).toBe('POST')
    const form = new URLSearchParams(String(init.body))
    expect(form.get('secret')).toBe('captcha-secret')
    expect(form.get('response')).toBe('token-1')
    expect(form.get('remoteip')).toBe('203.0.113.10')
  })

  it('uses the hCaptcha endpoint when configured', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: false })))
    const verifier = createCaptchaVerifier(
      { ...config, captchaProvider: 'hcaptcha' },
      fetchMock as unknown as typeof fetch,
    )

    const result = await verifier.verify({ token: 'token-2', remoteIp: 'unknown' })

    expect(result).toEqual({ ok: false })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.hcaptcha.com/siteverify')
    expect(new URLSearchParams(String(init.body)).has('remoteip')).toBe(false)
  })

  it('throws when the provider returns a non-2xx response', async () => {
    const fetchMock = vi.fn(async () => new Response('bad gateway', { status: 502 }))
    const verifier = createCaptchaVerifier(config, fetchMock as unknown as typeof fetch)

    await expect(verifier.verify({ token: 'token', remoteIp: 'unknown' })).rejects.toThrow(/502/)
  })

  it('throws when the provider returns an unexpected shape', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true })))
    const verifier = createCaptchaVerifier(config, fetchMock as unknown as typeof fetch)

    await expect(verifier.verify({ token: 'token', remoteIp: 'unknown' })).rejects.toThrow(
      /inválida/,
    )
  })
})
