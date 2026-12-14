import { expect, request, test, type APIRequestContext, type APIResponse } from '@playwright/test'
import { ADMIN } from './support/accounts'
import { signIn } from './support/auth'
import { ANON_KEY, SERVICE_ROLE_KEY, SUPABASE_URL } from './global-setup'

const PRODUCT_SKU = 'PLO-001'
const ORDER_QUANTITY = 2

async function serviceApi(): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: SUPABASE_URL,
    extraHTTPHeaders: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    },
  })
}

async function anonApi(): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: SUPABASE_URL,
    extraHTTPHeaders: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${ANON_KEY}`,
    },
  })
}

interface Product {
  id: string
  sku: string
  name: string
  sale_price: number
}

async function expectOk(response: APIResponse): Promise<void> {
  const body = await response.text()
  expect(response.ok(), `${response.status()} ${body}`).toBeTruthy()
}

async function expectJson<T>(response: APIResponse): Promise<T> {
  const body = await response.text()
  expect(response.ok(), `${response.status()} ${body}`).toBeTruthy()
  return JSON.parse(body) as T
}

test('approves a submitted proof, creates the sale and decrements real stock', async ({ page }) => {
  const service = await serviceApi()
  const anon = await anonApi()

  try {
    const products = await expectJson<Array<Product>>(
      await service.get('/rest/v1/products', {
        params: { select: 'id,sku,name,sale_price', sku: `eq.${PRODUCT_SKU}` },
      }),
    )
    const product = products[0]
    expect(product, `missing seeded product ${PRODUCT_SKU}`).toBeTruthy()

    const balancesBefore = await expectJson<Array<{ quantity_on_hand: number }>>(
      await service.get('/rest/v1/inventory_balances', {
        params: { select: 'quantity_on_hand', product_id: `eq.${product.id}` },
      }),
    )
    const stockBefore = Number(balancesBefore[0]?.quantity_on_hand ?? 0)

    const idempotencyKey = `e2e-order-detail-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`
    const created = await expectJson<{ order_number: number }>(
      await anon.post('/rest/v1/rpc/create_order', {
        data: {
          p_payload: {
            customer_name: 'Cliente E2E Aprobación',
            customer_phone: '700-555-444',
            customer_email: 'aprobacion@example.com',
            doc_type: 'CI',
            doc_number: '9988776',
            delivery_method: 'pickup',
            payment_method: 'manual_transfer',
            items: [{ product_id: product.id, quantity: ORDER_QUANTITY }],
          },
          p_idempotency_key: idempotencyKey,
        },
      }),
    )

    const createdOrders = await expectJson<Array<{ id: string }>>(
      await service.get('/rest/v1/orders', {
        params: { select: 'id', idempotency_key: `eq.${idempotencyKey}` },
      }),
    )
    const orderId = createdOrders[0]?.id
    expect(orderId, 'order created through create_order').toBeTruthy()

    // Simulate the storefront proof upload: the RPC normally does both updates
    // atomically, but the E2E does not need to exercise Storage here.
    await expectOk(
      await service.patch('/rest/v1/order_payments', {
        params: { order_id: `eq.${orderId}` },
        data: { status: 'proof_submitted', proof_path: `orders/${orderId}/e2e-proof.jpg` },
      }),
    )
    await expectOk(
      await service.patch('/rest/v1/orders', {
        params: { id: `eq.${orderId}` },
        data: { payment_status: 'proof_submitted' },
      }),
    )

    await signIn(page, ADMIN)
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Pedidos online', exact: true })
      .click()
    await expect(page.getByRole('heading', { name: 'Pedidos online' })).toBeVisible()

    await page.getByRole('link', { name: `#${created.order_number}` }).click()
    await expect(
      page.getByRole('heading', { name: `Pedido #${created.order_number}` }),
    ).toBeVisible()
    await expect(page.getByText('Monto esperado')).toBeVisible()
    await expect(page.getByText(product.name)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Aprobar pago' })).toBeVisible()

    await page.getByRole('button', { name: 'Aprobar pago' }).click()
    await expect(page.getByText(/Al aprobar se genera la venta/)).toBeVisible()
    await page.getByRole('button', { name: 'Confirmar aprobación' }).click()

    await expect(page.getByRole('link', { name: 'Ver venta' })).toBeVisible()
    await expect(page.getByText('Pagado', { exact: true }).first()).toBeVisible()

    await page.getByRole('link', { name: 'Ver venta' }).click()
    await expect(page.getByRole('heading', { name: 'Recibo de venta' })).toBeVisible()
    await expect(page).toHaveURL(/\/sales\/[0-9a-f-]{36}$/)

    const approvedOrders = await expectJson<
      Array<{ payment_status: string; sale_id: string | null }>
    >(
      await service.get('/rest/v1/orders', {
        params: { select: 'payment_status,sale_id', id: `eq.${orderId}` },
      }),
    )
    const approved = approvedOrders[0]
    expect(approved?.payment_status).toBe('paid')
    expect(approved?.sale_id).toBeTruthy()

    const payments = await expectJson<Array<{ status: string }>>(
      await service.get('/rest/v1/order_payments', {
        params: { select: 'status', order_id: `eq.${orderId}` },
      }),
    )
    expect(payments.map((payment) => payment.status)).toContain('paid')

    const saleItems = await expectJson<Array<{ product_id: string; quantity: number }>>(
      await service.get('/rest/v1/sale_items', {
        params: { select: 'product_id,quantity', sale_id: `eq.${approved?.sale_id}` },
      }),
    )
    expect(saleItems).toHaveLength(1)
    expect(saleItems[0]?.product_id).toBe(product.id)
    expect(Number(saleItems[0]?.quantity)).toBe(ORDER_QUANTITY)

    const balancesAfter = await expectJson<Array<{ quantity_on_hand: number }>>(
      await service.get('/rest/v1/inventory_balances', {
        params: { select: 'quantity_on_hand', product_id: `eq.${product.id}` },
      }),
    )
    expect(Number(balancesAfter[0]?.quantity_on_hand)).toBe(stockBefore - ORDER_QUANTITY)
  } finally {
    await service.dispose()
    await anon.dispose()
  }
})
