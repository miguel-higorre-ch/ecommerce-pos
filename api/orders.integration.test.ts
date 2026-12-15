import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { APIGatewayProxyEventV2 } from 'aws-lambda'
import {
  createSupabaseOrdersStore,
  handleOrdersRequest,
  readOrdersConfig,
  type OrdersConfig,
} from './orders'
import type { Database } from '../packages/shared/src/database.types'

const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const ANON_KEY = process.env.SUPABASE_ANON_KEY
const LOCAL_STACK_READY = Boolean(SUPABASE_URL && SERVICE_ROLE_KEY)

const TEST_SKU = 'PLO-001'

const integration = LOCAL_STACK_READY ? describe : describe.skip

interface TestProduct {
  id: string
  available_qty: number
}

function event(body: unknown, clientIp: string): APIGatewayProxyEventV2 {
  return {
    version: '2.0',
    routeKey: 'POST /orders',
    rawPath: '/orders',
    rawQueryString: '',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': clientIp,
    },
    requestContext: {
      accountId: 'local',
      apiId: 'local',
      domainName: 'localhost',
      domainPrefix: 'local',
      http: {
        method: 'POST',
        path: '/orders',
        protocol: 'HTTP/1.1',
        sourceIp: clientIp,
        userAgent: 'vitest-integration',
      },
      requestId: crypto.randomUUID(),
      routeKey: 'POST /orders',
      stage: '$default',
      time: new Date().toISOString(),
      timeEpoch: Date.now(),
    },
    body: JSON.stringify(body),
    isBase64Encoded: false,
  } as APIGatewayProxyEventV2
}

function readBody(result: unknown): Record<string, unknown> {
  if (typeof result !== 'object' || result === null) {
    throw new Error('Expected a structured response')
  }
  const record = result as { body?: unknown }
  if (typeof record.body !== 'string') {
    throw new Error('Expected a JSON response body')
  }
  return JSON.parse(record.body) as Record<string, unknown>
}

function uniquePhone(): string {
  return `7${String(Date.now()).slice(-8)}`
}

function uniqueIp(): string {
  const last = Math.floor(Math.random() * 200) + 1
  return `198.51.100.${last}`
}

function orderBody(productId: string, phone: string) {
  const idempotencyKey = `it-${crypto.randomUUID()}`
  return {
    idempotencyKey,
    captchaToken: 'integration-captcha-token',
    payload: {
      customer_name: 'Cliente Integración',
      customer_phone: phone,
      delivery_method: 'pickup',
      payment_method: 'manual_transfer',
      items: [{ product_id: productId, quantity: 1 }],
    },
  }
}

integration('orders endpoint against local Supabase', () => {
  let admin: SupabaseClient<Database>
  let product: TestProduct
  let baseConfig: OrdersConfig

  beforeAll(async () => {
    admin = createClient<Database>(SUPABASE_URL as string, SERVICE_ROLE_KEY as string, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data, error } = await admin
      .from('storefront_products')
      .select('id,available_qty')
      .eq('sku', TEST_SKU)
      .maybeSingle()

    if (error) throw error
    if (!data) throw new Error(`Missing seeded product ${TEST_SKU}; run supabase db reset`)
    product = data as TestProduct

    baseConfig = {
      ...readOrdersConfig({
        ...process.env,
        SUPABASE_URL: SUPABASE_URL as string,
        SUPABASE_SERVICE_ROLE_KEY: SERVICE_ROLE_KEY as string,
        CAPTCHA_SECRET: 'integration-captcha-secret',
      }),
      ipLimit: 100,
      phoneLimit: 100,
      windowSeconds: 60,
    }
  })

  afterAll(async () => {
    if (!admin) return
    await admin.from('orders').delete().like('idempotency_key', 'it-%')
  })

  async function handlerFor(config: OrdersConfig) {
    return (body: unknown, clientIp: string) =>
      handleOrdersRequest(event(body, clientIp), {
        config,
        store: createSupabaseOrdersStore(config),
        captchaVerifier: {
          async verify() {
            return { ok: true }
          },
        },
      })
  }

  it('creates a real order through create_order with the service role', async () => {
    const handler = await handlerFor(baseConfig)
    const request = orderBody(product.id, uniquePhone())
    const result = await handler(request, uniqueIp())

    expect(result).toMatchObject({ statusCode: 201 })
    const created = readBody(result) as {
      order_number: number
      public_token: string
      total: number
    }
    expect(created.order_number).toBeGreaterThan(0)
    expect(created.public_token).toMatch(/^[0-9a-f-]{36}$/)
    expect(created.total).toBeGreaterThan(0)

    const { data: orders, error } = await admin
      .from('orders')
      .select('id,order_number,total')
      .eq('idempotency_key', request.idempotencyKey)
    expect(error).toBeNull()
    expect(orders).toHaveLength(1)
    expect(orders?.[0]).toMatchObject({
      order_number: created.order_number,
      total: created.total,
    })

    await admin.from('orders').delete().eq('idempotency_key', request.idempotencyKey)
  }, 20000)

  it('returns the same order when the idempotency key is retried', async () => {
    const handler = await handlerFor(baseConfig)
    const request = orderBody(product.id, uniquePhone())
    const clientIp = uniqueIp()

    const first = await handler(request, clientIp)
    const second = await handler(request, clientIp)

    expect(first).toMatchObject({ statusCode: 201 })
    expect(second).toMatchObject({ statusCode: 201 })

    const firstOrder = readBody(first) as { order_number: number }
    const secondOrder = readBody(second) as { order_number: number }
    expect(secondOrder.order_number).toBe(firstOrder.order_number)

    const { data: orders } = await admin
      .from('orders')
      .select('id')
      .eq('idempotency_key', request.idempotencyKey)
    expect(orders).toHaveLength(1)

    await admin.from('orders').delete().eq('idempotency_key', request.idempotencyKey)
  }, 20000)

  it('enforces the IP limit in Postgres and returns 429', async () => {
    const config: OrdersConfig = { ...baseConfig, ipLimit: 1, phoneLimit: 100 }
    const handler = await handlerFor(config)
    const request = orderBody(product.id, uniquePhone())
    const clientIp = uniqueIp()

    const first = await handler(request, clientIp)
    const second = await handler(
      { ...orderBody(product.id, uniquePhone()), captchaToken: 'second-token' },
      clientIp,
    )

    expect(first).toMatchObject({ statusCode: 201 })
    expect(second).toMatchObject({ statusCode: 429 })
    expect(readBody(second)).toMatchObject({ code: 'rate_limited' })

    await admin.from('orders').delete().eq('idempotency_key', request.idempotencyKey)
  }, 20000)

  it('enforces the phone limit in Postgres and returns 429', async () => {
    const config: OrdersConfig = { ...baseConfig, ipLimit: 100, phoneLimit: 1 }
    const handler = await handlerFor(config)
    const phone = uniquePhone()
    const firstRequest = orderBody(product.id, phone)
    const secondRequest = orderBody(product.id, phone)

    const first = await handler(firstRequest, uniqueIp())
    const second = await handler(secondRequest, uniqueIp())

    expect(first).toMatchObject({ statusCode: 201 })
    expect(second).toMatchObject({ statusCode: 429 })

    await admin.from('orders').delete().eq('idempotency_key', firstRequest.idempotencyKey)
  }, 20000)

  it('denies create_order to the public anon key', async () => {
    if (!ANON_KEY) return

    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/create_order`, {
      method: 'POST',
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_idempotency_key: `it-anon-${crypto.randomUUID()}`,
        p_payload: {
          customer_name: 'Anon Attempt',
          customer_phone: uniquePhone(),
          delivery_method: 'pickup',
          items: [{ product_id: product.id, quantity: 1 }],
        },
      }),
    })

    expect(response.status).toBeGreaterThanOrEqual(400)
    expect(response.status).toBeLessThan(500)
  }, 20000)
})
