import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CheckoutError } from './errors'
import type { CreateOrderPayload } from './models'

vi.mock('../../lib/supabaseClient', () => ({
  supabase: { from: vi.fn() },
}))

import { createOrderRequest, ORDERS_ENDPOINT } from './api'

const payload: CreateOrderPayload = {
  customer_name: 'Ana Pérez',
  customer_phone: '71234567',
  delivery_method: 'pickup',
  payment_method: 'manual_qr',
  captcha_token: 'turnstile-token',
  items: [{ product_id: '11111111-1111-4111-8111-111111111111', quantity: 2 }],
}

const successResult = {
  order_number: 1001,
  public_token: '22222222-2222-4222-8222-222222222222',
  total: 91,
  expires_at: null,
}

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('createOrderRequest', () => {
  it('posts to the orders endpoint and separates the captcha token from the order payload', async () => {
    fetchMock.mockResolvedValue(jsonResponse(successResult, 201))

    const result = await createOrderRequest(payload, 'idem-key-1')

    expect(result).toEqual(successResult)
    expect(ORDERS_ENDPOINT).toBe('/api/orders')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/orders')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' })

    const sent = JSON.parse(String(init.body)) as {
      idempotencyKey: string
      captchaToken: string
      payload: Record<string, unknown>
    }
    expect(sent.idempotencyKey).toBe('idem-key-1')
    expect(sent.captchaToken).toBe('turnstile-token')
    expect(sent.payload.captcha_token).toBeUndefined()
    expect(sent.payload).toMatchObject({
      customer_name: 'Ana Pérez',
      items: [{ product_id: '11111111-1111-4111-8111-111111111111', quantity: 2 }],
    })
  })

  it('maps 429 responses to a rate_limited error with the retry delay', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { error: 'Demasiados intentos', code: 'rate_limited', retryAfterSeconds: 15 },
        429,
      ),
    )

    const error = await createOrderRequest(payload, 'idem-key-1').catch((reason) => reason)

    expect(error).toBeInstanceOf(CheckoutError)
    expect(error).toMatchObject({ code: 'rate_limited' })
    expect(error.message).toContain('15')
  })

  it('maps 403 responses to a captcha error', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: 'Verificación inválida', code: 'captcha_failed' }, 403),
    )

    const error = await createOrderRequest(payload, 'idem-key-1').catch((reason) => reason)

    expect(error).toMatchObject({ code: 'captcha' })
  })

  it('keeps the stock error mapping from create_order', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: 'sin_stock: disponible 1.000, solicitado 2.000 (sku: HER-001)' }, 400),
    )

    const error = await createOrderRequest(payload, 'idem-key-1').catch((reason) => reason)

    expect(error).toMatchObject({ code: 'out_of_stock' })
    expect(error.issues).toHaveLength(1)
    expect(error.issues[0]).toMatchObject({ sku: 'HER-001' })
  })

  it('maps 5xx responses to a network error', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'down' }, 503))

    const error = await createOrderRequest(payload, 'idem-key-1').catch((reason) => reason)

    expect(error).toMatchObject({ code: 'network' })
  })

  it('rejects an unexpected success body', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ order_number: 'not-a-number' }, 201))

    const error = await createOrderRequest(payload, 'idem-key-1').catch((reason) => reason)

    expect(error).toMatchObject({ code: 'unknown' })
  })

  it('maps fetch failures to a network error', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    const error = await createOrderRequest(payload, 'idem-key-1').catch((reason) => reason)

    expect(error).toMatchObject({ code: 'network' })
  })
})
