import { request, type APIRequestContext } from '@playwright/test'
import { ADMIN, CASHIER } from './support/accounts'

export const SUPABASE_URL = process.env.E2E_SUPABASE_URL ?? 'http://127.0.0.1:54321'

// Local Supabase CLI keys. Override with environment variables when pointing
// the suite at another stack.
export const SERVICE_ROLE_KEY =
  process.env.E2E_SERVICE_ROLE_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU'

export const ANON_KEY =
  process.env.E2E_ANON_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0'

// Seeded product used by the POS flow; the suite keeps enough stock on hand so
// repeated runs never exhaust it.
const POS_PRODUCT_SKU = 'HER-001'
const POS_MIN_STOCK = 2
const POS_TOP_UP_STOCK = 5

async function apiContext(): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: SUPABASE_URL,
    extraHTTPHeaders: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    },
  })
}

/**
 * Ensures the E2E accounts exist and carry the expected active role. Runs
 * against the local Supabase stack via the service-role key, never against the
 * app database as a client role.
 */
export default async function globalSetup(): Promise<void> {
  const api = await apiContext()
  try {
    await ensureUser(api, ADMIN.email, ADMIN.password, 'ADMIN')
    await ensureUser(api, CASHIER.email, CASHIER.password, 'CASHIER')
    await ensurePosStock(api)

    console.log(`E2E users ready: ${ADMIN.email} (ADMIN), ${CASHIER.email} (CASHIER)`)
  } finally {
    await api.dispose()
  }
}

async function ensureUser(
  api: APIRequestContext,
  email: string,
  password: string,
  role: 'ADMIN' | 'CASHIER',
): Promise<void> {
  const users = await api.get('/auth/v1/admin/users', {
    params: { page: 1, per_page: 1000 },
  })
  if (!users.ok()) {
    throw new Error(`Cannot list auth users: ${users.status()} ${await users.text()}`)
  }

  const list = (await users.json()) as { users: Array<{ id: string; email?: string }> }
  let user = list.users.find((item) => item.email === email)

  if (!user) {
    const created = await api.post('/auth/v1/admin/users', {
      data: { email, password, email_confirm: true },
    })
    if (!created.ok()) {
      throw new Error(
        `Cannot create E2E user ${email}: ${created.status()} ${await created.text()}`,
      )
    }
    user = (await created.json()) as { id: string; email?: string }
  }

  const profile = await api.patch('/rest/v1/profiles', {
    params: { id: `eq.${user.id}` },
    headers: { Prefer: 'return=representation' },
    data: { role, is_active: true },
  })
  if (!profile.ok()) {
    throw new Error(`Cannot set role for ${email}: ${profile.status()} ${await profile.text()}`)
  }
}

/** Tops up the seeded POS product through the audited inventory RPC. */
async function ensurePosStock(api: APIRequestContext): Promise<void> {
  const products = await api.get('/rest/v1/products', {
    params: { select: 'id', sku: `eq.${POS_PRODUCT_SKU}` },
  })
  if (!products.ok()) {
    throw new Error(`Cannot load E2E product: ${products.status()} ${await products.text()}`)
  }
  const [product] = (await products.json()) as Array<{ id: string }>
  if (!product) {
    throw new Error(`Missing seeded product ${POS_PRODUCT_SKU}; run "supabase db reset" first`)
  }

  const balances = await api.get('/rest/v1/inventory_balances', {
    params: { select: 'quantity_on_hand', product_id: `eq.${product.id}` },
  })
  if (!balances.ok()) {
    throw new Error(`Cannot load E2E balance: ${balances.status()} ${await balances.text()}`)
  }
  const [balance] = (await balances.json()) as Array<{ quantity_on_hand: number }>
  if (Number(balance?.quantity_on_hand ?? 0) >= POS_MIN_STOCK) return

  const adjusted = await api.post('/rest/v1/rpc/adjust_inventory_stock', {
    data: {
      p_product_id: product.id,
      p_new_quantity: POS_TOP_UP_STOCK,
      p_reason: 'E2E fixture top-up',
    },
  })
  if (!adjusted.ok()) {
    throw new Error(`Cannot top up E2E stock: ${adjusted.status()} ${await adjusted.text()}`)
  }
  console.log(`E2E stock topped up: ${POS_PRODUCT_SKU} -> ${POS_TOP_UP_STOCK}`)
}
