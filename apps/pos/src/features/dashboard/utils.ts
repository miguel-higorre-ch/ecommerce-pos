import type { CashMovementRow, CashSessionRow, ProductMeta, ProfitabilitySaleItem } from '@/features/reports/types'
import { summarizeInventoryValuation } from '@/features/reports/utils'

export interface TopSellingProduct {
  productId: string
  sku: string
  name: string
  quantitySold: number
  revenue: number
}

export interface LowStockAlertItem {
  productId: string
  sku: string
  name: string
  categoryName: string
  unitAbbr: string
  quantityOnHand: number
  minimumStock: number
  stockStatus: 'LOW' | 'OUT'
}

export interface DashboardCashSummary {
  openSessionsCount: number
  openFloatTotal: number
  openCashFlowTotal: number
  openEstimatedCash: number
  openSessionIds: string[]
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function round4(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000
}

export function summarizeTopProducts(
  items: ProfitabilitySaleItem[],
  limit: number = 6,
): TopSellingProduct[] {
  const byProduct = new Map<string, TopSellingProduct>()

  for (const item of items) {
    const qty = Number(item.quantity)
    const rev = Number(item.line_total)
    const existing = byProduct.get(item.product_id) ?? {
      productId: item.product_id,
      sku: item.sku_snapshot,
      name: item.name_snapshot,
      quantitySold: 0,
      revenue: 0,
    }
    existing.quantitySold = round4(existing.quantitySold + qty)
    existing.revenue = round2(existing.revenue + rev)
    byProduct.set(item.product_id, existing)
  }

  return Array.from(byProduct.values())
    .sort((a, b) => b.revenue - a.revenue || b.quantitySold - a.quantitySold)
    .slice(0, limit)
}

export function summarizeDashboardInventory(
  products: ProductMeta[],
  balancesByProduct: Map<string, { quantityOnHand: number; averageCost: number }>,
  alertLimit: number = 8,
) {
  const valuation = summarizeInventoryValuation(products, balancesByProduct)

  const alerts: LowStockAlertItem[] = valuation.rows
    .filter((row): row is typeof row & { stockStatus: 'LOW' | 'OUT' } => row.stockStatus !== 'OK')
    .sort((a, b) => {
      if (a.stockStatus !== b.stockStatus) return a.stockStatus === 'OUT' ? -1 : 1
      const ratioA = a.minimumStock > 0 ? a.quantityOnHand / a.minimumStock : a.quantityOnHand
      const ratioB = b.minimumStock > 0 ? b.quantityOnHand / b.minimumStock : b.quantityOnHand
      return ratioA - ratioB
    })
    .slice(0, alertLimit)
    .map((row) => ({
      productId: row.productId,
      sku: row.sku,
      name: row.name,
      categoryName: row.categoryName,
      unitAbbr: row.unitAbbr,
      quantityOnHand: row.quantityOnHand,
      minimumStock: row.minimumStock,
      stockStatus: row.stockStatus,
    }))

  return {
    activeSkus: valuation.activeSkus,
    totalUnits: valuation.totalUnits,
    totalValue: valuation.totalValue,
    lowStockCount: valuation.lowStockCount,
    outOfStockCount: valuation.outOfStockCount,
    alerts,
  }
}

export function summarizeDashboardCash(
  openSessions: Pick<CashSessionRow, 'id' | 'opening_float'>[],
  movements: Pick<CashMovementRow, 'session_id' | 'amount'>[],
): DashboardCashSummary {
  const openIds = new Set(openSessions.map((s) => s.id))
  const openFloatTotal = round2(
    openSessions.reduce((sum, s) => sum + Number(s.opening_float), 0),
  )
  const openCashFlowTotal = round2(
    movements
      .filter((m) => openIds.has(m.session_id))
      .reduce((sum, m) => sum + Number(m.amount), 0),
  )

  return {
    openSessionsCount: openSessions.length,
    openFloatTotal,
    openCashFlowTotal,
    openEstimatedCash: round2(openFloatTotal + openCashFlowTotal),
    openSessionIds: openSessions.map((s) => s.id),
  }
}
