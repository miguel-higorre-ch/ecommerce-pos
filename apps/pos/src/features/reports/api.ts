import { supabase } from '@/lib/supabase'
import type {
  CashMovementRow,
  CashSessionReportRow,
  GoodsReceiptReportRow,
  ProductMeta,
  ProfitabilitySaleItem,
  PurchaseOrderReportRow,
  SalesReportItem,
  StoreSettingsRow,
} from './types'

export type StoreSettingsSummary = Pick<
  StoreSettingsRow,
  | 'store_name'
  | 'currency'
  | 'timezone'
  | 'metodo_valuacion_inventario'
  | 'iva_rate'
  | 'billing_mode'
  | 'tipo_comprobante_default'
>

export async function fetchStoreSettings(): Promise<StoreSettingsSummary | null> {
  const { data, error } = await supabase
    .from('store_settings')
    .select(
      'store_name, currency, timezone, metodo_valuacion_inventario, iva_rate, billing_mode, tipo_comprobante_default',
    )
    .eq('id', true)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

async function fetchProfilesLookup(): Promise<Map<string, string>> {
  const { data, error } = await supabase.from('profiles').select('id, full_name, email')
  if (error || !data) return new Map()
  return new Map(
    data.map((p) => [p.id, p.full_name?.trim() || p.email?.trim() || p.id.slice(0, 8)]),
  )
}

export async function fetchSalesReport(fromIso: string, toIso: string): Promise<SalesReportItem[]> {
  const [salesRes, profilesMap] = await Promise.all([
    supabase
      .from('sales')
      .select('*, sale_payments(id, sale_id, method, amount, reference, created_at)')
      .gte('created_at', fromIso)
      .lte('created_at', toIso)
      .order('created_at', { ascending: false })
      .limit(500),
    fetchProfilesLookup(),
  ])

  if (salesRes.error) throw new Error(salesRes.error.message)

  return salesRes.data.map(({ sale_payments, ...sale }) => ({
    ...sale,
    payments: sale_payments ?? [],
    cashierLabel: profilesMap.get(sale.cashier_id) ?? `Cajero ${sale.cashier_id.slice(0, 6)}`,
  }))
}

export async function fetchProductMetaMap(): Promise<{
  products: ProductMeta[]
  byId: Map<string, ProductMeta>
  categories: Array<{ id: string; name: string }>
}> {
  const [productsRes, categoriesRes, unitsRes] = await Promise.all([
    supabase
      .from('products')
      .select(
        'id, sku, name, category_id, unit_id, cost_price, sale_price, minimum_stock, is_active',
      )
      .order('name'),
    supabase.from('categories').select('id, name').order('name'),
    supabase.from('units_of_measure').select('id, abbreviation'),
  ])

  if (productsRes.error) throw new Error(productsRes.error.message)
  if (categoriesRes.error) throw new Error(categoriesRes.error.message)
  if (unitsRes.error) throw new Error(unitsRes.error.message)

  const catNames = new Map(categoriesRes.data.map((c) => [c.id, c.name]))
  const unitAbbrs = new Map(unitsRes.data.map((u) => [u.id, u.abbreviation]))

  const products: ProductMeta[] = productsRes.data.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    categoryId: p.category_id,
    categoryName: (p.category_id ? catNames.get(p.category_id) : null) ?? 'Sin categoría',
    unitAbbr: unitAbbrs.get(p.unit_id) ?? 'u',
    salePrice: Number(p.sale_price),
    costPrice: Number(p.cost_price),
    minimumStock: Number(p.minimum_stock),
    isActive: p.is_active,
  }))

  return {
    products,
    byId: new Map(products.map((p) => [p.id, p])),
    categories: categoriesRes.data,
  }
}

export async function fetchProfitabilityItems(
  fromIso: string,
  toIso: string,
): Promise<ProfitabilitySaleItem[]> {
  const { data, error } = await supabase
    .from('sale_items')
    .select(
      '*, sales!inner(id, receipt_number, status, subtotal, discount_total, total, created_at)',
    )
    .eq('sales.status', 'COMPLETED')
    .gte('sales.created_at', fromIso)
    .lte('sales.created_at', toIso)
    .limit(2000)

  if (error) throw new Error(error.message)

  return data.map(({ sales, ...item }) => ({
    ...item,
    sale_receipt_number: sales.receipt_number,
    sale_created_at: sales.created_at,
    sale_total: Number(sales.total),
    sale_subtotal: Number(sales.subtotal),
    sale_discount_total: Number(sales.discount_total),
  }))
}

export async function fetchInventoryBalancesMap(
  includeCosts: boolean,
): Promise<Map<string, { quantityOnHand: number; averageCost: number }>> {
  if (includeCosts) {
    const { data, error } = await supabase
      .from('inventory_balances')
      .select('product_id, quantity_on_hand, average_cost')
    if (error) throw new Error(error.message)
    return new Map(
      data.map((b) => [
        b.product_id,
        { quantityOnHand: Number(b.quantity_on_hand), averageCost: Number(b.average_cost) },
      ]),
    )
  }

  const { data, error } = await supabase
    .from('inventory_balances')
    .select('product_id, quantity_on_hand')
  if (error) throw new Error(error.message)
  return new Map(
    data.map((b) => [b.product_id, { quantityOnHand: Number(b.quantity_on_hand), averageCost: 0 }]),
  )
}

export async function fetchPurchasesReport(
  fromIso: string,
  toIso: string,
): Promise<{
  orders: PurchaseOrderReportRow[]
  receipts: GoodsReceiptReportRow[]
  suppliers: Array<{ id: string; name: string }>
}> {
  const [ordersRes, receiptsRes, suppliersRes] = await Promise.all([
    supabase
      .from('purchase_orders')
      .select('*, suppliers(name)')
      .gte('created_at', fromIso)
      .lte('created_at', toIso)
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('goods_receipts')
      .select('*, suppliers(name), purchase_orders(order_number)')
      .gte('received_at', fromIso)
      .lte('received_at', toIso)
      .order('received_at', { ascending: false })
      .limit(500),
    supabase.from('suppliers').select('id, name').order('name'),
  ])

  if (ordersRes.error) throw new Error(ordersRes.error.message)
  if (receiptsRes.error) throw new Error(receiptsRes.error.message)
  if (suppliersRes.error) throw new Error(suppliersRes.error.message)

  const orders: PurchaseOrderReportRow[] = ordersRes.data.map(({ suppliers, ...order }) => ({
    ...order,
    supplierName: suppliers?.name ?? 'Proveedor',
  }))

  const receipts: GoodsReceiptReportRow[] = receiptsRes.data.map(
    ({ suppliers, purchase_orders, ...receipt }) => ({
      ...receipt,
      supplierName: suppliers?.name ?? 'Proveedor',
      orderNumber: purchase_orders?.order_number ?? '—',
    }),
  )

  return { orders, receipts, suppliers: suppliersRes.data }
}

export async function fetchCashReport(
  fromIso: string,
  toIso: string,
): Promise<{
  sessions: CashSessionReportRow[]
  movements: CashMovementRow[]
}> {
  const [sessionsRes, movementsRes, profilesMap] = await Promise.all([
    supabase
      .from('cash_sessions')
      .select('*, cash_registers(name)')
      .gte('opened_at', fromIso)
      .lte('opened_at', toIso)
      .order('opened_at', { ascending: false })
      .limit(300),
    supabase
      .from('cash_movements')
      .select('*')
      .gte('created_at', fromIso)
      .lte('created_at', toIso)
      .order('created_at', { ascending: false })
      .limit(1000),
    fetchProfilesLookup(),
  ])

  if (sessionsRes.error) throw new Error(sessionsRes.error.message)
  if (movementsRes.error) throw new Error(movementsRes.error.message)

  const sessions: CashSessionReportRow[] = sessionsRes.data.map(
    ({ cash_registers, ...session }) => ({
      ...session,
      registerName: cash_registers?.name ?? 'Caja',
      cashierLabel:
        profilesMap.get(session.opened_by) ?? `Usuario ${session.opened_by.slice(0, 6)}`,
    }),
  )

  return {
    sessions,
    movements: movementsRes.data,
  }
}
