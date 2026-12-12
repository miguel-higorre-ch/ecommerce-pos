import type {
  CashMovementRow,
  CashSessionReportRow,
  ComprobanteType,
  DatePreset,
  GoodsReceiptReportRow,
  InventoryReportSummary,
  InventoryValuationRow,
  PaymentMethod,
  ProductMeta,
  ProductProfitRow,
  ProfitabilitySaleItem,
  ProfitabilitySummary,
  PurchaseOrderReportRow,
  ReportDateRange,
  SalesReportItem,
  TaxProductSimulationRow,
  TaxSimulationSummary,
  TaxSimulatorInputs,
} from './types'

export const DEFAULT_STORE_TIMEZONE = 'America/La_Paz'

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function round4(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`
}

/** Returns YYYY-MM-DD for `date` in the given IANA timezone. */
export function getYmdInTimezone(date: Date, timeZone: string = DEFAULT_STORE_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

function shiftYmd(ymd: string, daysDelta: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d + daysDelta))
  return formatYmd(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate())
}

export function getDateRangeForPreset(
  preset: Exclude<DatePreset, 'custom'>,
  timeZone: string = DEFAULT_STORE_TIMEZONE,
  now: Date = new Date(),
): ReportDateRange {
  const today = getYmdInTimezone(now, timeZone)
  const [year, month] = today.split('-').map(Number)

  if (preset === 'today') {
    return { from: today, to: today, preset }
  }

  if (preset === '7d') {
    return { from: shiftYmd(today, -6), to: today, preset }
  }

  if (preset === 'month') {
    return { from: formatYmd(year, month, 1), to: today, preset }
  }

  // prev_month
  const prevMonthLastDay = new Date(Date.UTC(year, month - 1, 0))
  const prevYear = prevMonthLastDay.getUTCFullYear()
  const prevMonth = prevMonthLastDay.getUTCMonth() + 1
  const lastDay = prevMonthLastDay.getUTCDate()
  return {
    from: formatYmd(prevYear, prevMonth, 1),
    to: formatYmd(prevYear, prevMonth, lastDay),
    preset,
  }
}

/**
 * Computes the UTC offset in minutes for an instant in `timeZone`, then converts
 * local midnight / end-of-day into a UTC ISO timestamp for PostgREST range filters.
 */
function timezoneOffsetMinutesAt(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMs))

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? '0')
  const hour = get('hour') === 24 ? 0 : get('hour')
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'))
  return Math.round((asUtc - utcMs) / 60000)
}

export function dateRangeToUtcBounds(
  from: string,
  to: string,
  timeZone: string = DEFAULT_STORE_TIMEZONE,
): { fromIso: string; toIso: string } {
  const safeFrom = from || to
  const safeTo = to || from

  const [fy, fm, fd] = safeFrom.split('-').map(Number)
  const [ty, tm, td] = safeTo.split('-').map(Number)

  const approxStart = Date.UTC(fy, fm - 1, fd, 0, 0, 0, 0)
  const startOffset = timezoneOffsetMinutesAt(approxStart, timeZone)
  const startUtc = approxStart - startOffset * 60000

  const approxEnd = Date.UTC(ty, tm - 1, td, 23, 59, 59, 999)
  const endOffset = timezoneOffsetMinutesAt(approxEnd, timeZone)
  const endUtc = approxEnd - endOffset * 60000

  return {
    fromIso: new Date(startUtc).toISOString(),
    toIso: new Date(endUtc).toISOString(),
  }
}

export interface SalesReportSummary {
  completedCount: number
  voidedCount: number
  totalSales: number
  totalSubtotal: number
  totalDiscount: number
  averageTicket: number
  totalNeto: number
  totalIva: number
  totalFiscal: number
  byPaymentMethod: Record<PaymentMethod, number>
  byComprobante: Record<ComprobanteType, { count: number; total: number }>
  dailySeries: Array<{ date: string; label: string; total: number; count: number }>
}

export function summarizeSalesReport(
  sales: SalesReportItem[],
  timeZone: string = DEFAULT_STORE_TIMEZONE,
): SalesReportSummary {
  const byPaymentMethod: Record<PaymentMethod, number> = {
    CASH: 0,
    CARD: 0,
    QR: 0,
    TRANSFER: 0,
  }
  const byComprobante: Record<ComprobanteType, { count: number; total: number }> = {
    NOTA_VENTA_INTERNA: { count: 0, total: 0 },
    FACTURA_SIAT: { count: 0, total: 0 },
  }
  const dailyMap = new Map<string, { total: number; count: number }>()

  let completedCount = 0
  let voidedCount = 0
  let totalSales = 0
  let totalSubtotal = 0
  let totalDiscount = 0
  let totalNeto = 0
  let totalIva = 0
  let totalFiscal = 0

  for (const sale of sales) {
    if (sale.status === 'VOIDED') {
      voidedCount += 1
      continue
    }

    completedCount += 1
    const saleTotal = Number(sale.total)
    totalSales += saleTotal
    totalSubtotal += Number(sale.subtotal)
    totalDiscount += Number(sale.discount_total)
    totalNeto += Number(sale.monto_neto)
    totalIva += Number(sale.monto_iva)
    totalFiscal += Number(sale.monto_total)

    const comp = byComprobante[sale.tipo_comprobante]
    comp.count += 1
    comp.total = round2(comp.total + saleTotal)

    // Attribute payment methods net of cash change so tendered cash matches net sale receipts.
    const changeRemaining = Number(sale.change_total)
    let changeApplied = false
    for (const payment of sale.payments) {
      let amount = Number(payment.amount)
      if (!changeApplied && payment.method === 'CASH' && changeRemaining > 0) {
        amount = Math.max(0, amount - changeRemaining)
        changeApplied = true
      }
      byPaymentMethod[payment.method] = round2(byPaymentMethod[payment.method] + amount)
    }

    const dayKey = getYmdInTimezone(new Date(sale.created_at), timeZone)
    const entry = dailyMap.get(dayKey) ?? { total: 0, count: 0 }
    entry.total = round2(entry.total + saleTotal)
    entry.count += 1
    dailyMap.set(dayKey, entry)
  }

  const dailySeries = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, stats]) => ({
      date,
      label: date.slice(5),
      total: stats.total,
      count: stats.count,
    }))

  return {
    completedCount,
    voidedCount,
    totalSales: round2(totalSales),
    totalSubtotal: round2(totalSubtotal),
    totalDiscount: round2(totalDiscount),
    averageTicket: completedCount > 0 ? round2(totalSales / completedCount) : 0,
    totalNeto: round2(totalNeto),
    totalIva: round2(totalIva),
    totalFiscal: round2(totalFiscal),
    byPaymentMethod,
    byComprobante,
    dailySeries,
  }
}

export function summarizeProfitability(
  items: ProfitabilitySaleItem[],
  productMetaById: Map<string, ProductMeta>,
): ProfitabilitySummary {
  const byProduct = new Map<
    string,
    {
      productId: string
      sku: string
      name: string
      categoryName: string
      quantitySold: number
      grossRevenue: number
      allocatedDiscount: number
      totalCost: number
    }
  >()

  let grossRevenue = 0
  let totalDiscount = 0
  let totalCost = 0
  let unitsSold = 0

  for (const item of items) {
    const qty = Number(item.quantity)
    const lineTotal = Number(item.line_total)
    const lineCost = qty * Number(item.cost_snapshot)
    const discountShare =
      item.sale_subtotal > 0 ? lineTotal * (Number(item.sale_discount_total) / Number(item.sale_subtotal)) : 0

    grossRevenue += lineTotal
    totalDiscount += discountShare
    totalCost += lineCost
    unitsSold += qty

    const meta = productMetaById.get(item.product_id)
    const existing = byProduct.get(item.product_id) ?? {
      productId: item.product_id,
      sku: item.sku_snapshot,
      name: item.name_snapshot,
      categoryName: meta?.categoryName ?? 'Sin categoría',
      quantitySold: 0,
      grossRevenue: 0,
      allocatedDiscount: 0,
      totalCost: 0,
    }

    existing.quantitySold += qty
    existing.grossRevenue += lineTotal
    existing.allocatedDiscount += discountShare
    existing.totalCost += lineCost
    byProduct.set(item.product_id, existing)
  }

  const products: ProductProfitRow[] = Array.from(byProduct.values())
    .map((entry) => {
      const netRev = round2(entry.grossRevenue - entry.allocatedDiscount)
      const cost = round2(entry.totalCost)
      const profit = round2(netRev - cost)
      const marginPct = netRev > 0 ? round2((profit / netRev) * 100) : 0
      const avgUnitPrice = entry.quantitySold > 0 ? round2(netRev / entry.quantitySold) : 0
      const avgCostSnapshot = entry.quantitySold > 0 ? round4(entry.totalCost / entry.quantitySold) : 0
      return {
        productId: entry.productId,
        sku: entry.sku,
        name: entry.name,
        categoryName: entry.categoryName,
        quantitySold: round4(entry.quantitySold),
        grossRevenue: round2(entry.grossRevenue),
        allocatedDiscount: round2(entry.allocatedDiscount),
        netRevenue: netRev,
        averageUnitPrice: avgUnitPrice,
        averageCostSnapshot: avgCostSnapshot,
        totalCost: cost,
        grossProfit: profit,
        marginPct,
        isLowMargin: marginPct < 10,
      }
    })
    .sort((a, b) => b.grossProfit - a.grossProfit)

  const netRevenue = round2(grossRevenue - totalDiscount)
  const roundedCost = round2(totalCost)
  const operatingProfit = round2(netRevenue - roundedCost)
  const marginPct = netRevenue > 0 ? round2((operatingProfit / netRevenue) * 100) : 0

  return {
    grossRevenue: round2(grossRevenue),
    totalDiscount: round2(totalDiscount),
    netRevenue,
    totalCost: roundedCost,
    operatingProfit,
    marginPct,
    unitsSold: round4(unitsSold),
    lowMarginProductsCount: products.filter((p) => p.isLowMargin).length,
    products,
  }
}

/**
 * Projects Bolivia Régimen General impact (IVA 13% Débito - Crédito Fiscal + IT 3%)
 * against actual INTERNAL_ONLY operating profit.
 */
export function simulateTaxImpact(
  profitSummary: ProfitabilitySummary,
  inputs: TaxSimulatorInputs,
): TaxSimulationSummary {
  const priceMultiplier = 1 + inputs.priceAdjustmentPct / 100
  const ivaRate = Math.max(0, Math.min(0.5, inputs.ivaRate))
  const itRate = Math.max(0, Math.min(0.2, inputs.itRate))
  const creditRatio = Math.max(0, Math.min(1, inputs.creditFiscalRatio))

  const currentRevenue = profitSummary.netRevenue
  const simulatedRevenue = round2(currentRevenue * priceMultiplier)
  const totalCost = profitSummary.totalCost
  const currentProfit = profitSummary.operatingProfit
  const currentMarginPct = profitSummary.marginPct

  // In Bolivia, IVA 13% applies on the gross invoiced price (por fuera / incluido en PVP).
  const debitoFiscalIva = round2(simulatedRevenue * ivaRate)
  // Estimated Crédito Fiscal recovered from purchases backed by supplier invoices.
  const creditoFiscalIva = round2(totalCost * creditRatio * ivaRate)
  const ivaNetoAPagar = round2(Math.max(0, debitoFiscalIva - creditoFiscalIva))
  const itAPagar = round2(simulatedRevenue * itRate)
  const totalTaxes = round2(ivaNetoAPagar + itAPagar)

  const projectedNetProfit = round2(simulatedRevenue - totalTaxes - totalCost)
  const projectedNetMarginPct =
    simulatedRevenue > 0 ? round2((projectedNetProfit / simulatedRevenue) * 100) : 0
  const marginImpactPts = round2(projectedNetMarginPct - currentMarginPct)

  const taxFactor = 1 - ivaRate - itRate

  const products: TaxProductSimulationRow[] = profitSummary.products.map((row) => {
    const simUnitPrice = round2(row.averageUnitPrice * priceMultiplier)
    const simRevenue = round2(row.netRevenue * priceMultiplier)
    const itemDebito = simRevenue * ivaRate
    const itemCredito = row.totalCost * creditRatio * ivaRate
    const itemIvaNeto = Math.max(0, itemDebito - itemCredito)
    const itemIt = simRevenue * itRate
    const itemNetProfit = simRevenue - itemIvaNeto - itemIt - row.totalCost
    const projMargin = simRevenue > 0 ? round2((itemNetProfit / simRevenue) * 100) : 0

    // Price needed under SIAT to preserve the current pre-tax margin %:
    // P * (1 - iva - it) - Cost * (1 - creditRatio * iva) = targetMargin * P
    // => P = Cost * (1 - creditRatio * iva) / (1 - iva - it - targetMargin)
    const targetMargin = row.marginPct / 100
    const denominator = taxFactor - targetMargin
    const effectiveUnitCost = row.averageCostSnapshot * (1 - creditRatio * ivaRate)
    const recommendedPrice =
      denominator > 0.01 && row.averageCostSnapshot > 0
        ? round2(effectiveUnitCost / denominator)
        : null

    return {
      productId: row.productId,
      sku: row.sku,
      name: row.name,
      quantitySold: row.quantitySold,
      currentUnitPrice: row.averageUnitPrice,
      simulatedUnitPrice: simUnitPrice,
      unitCost: row.averageCostSnapshot,
      currentMarginPct: row.marginPct,
      projectedNetMarginPct: projMargin,
      marginDeltaPts: round2(projMargin - row.marginPct),
      recommendedPrice,
    }
  })

  return {
    currentRevenue,
    simulatedRevenue,
    totalCost,
    currentProfit,
    currentMarginPct,
    debitoFiscalIva,
    creditoFiscalIva,
    ivaNetoAPagar,
    itAPagar,
    totalTaxes,
    projectedNetProfit,
    projectedNetMarginPct,
    marginImpactPts,
    products,
  }
}

export function summarizeInventoryValuation(
  products: ProductMeta[],
  balancesByProduct: Map<string, { quantityOnHand: number; averageCost: number }>,
): InventoryReportSummary {
  const categoryTotals = new Map<string, { value: number; count: number }>()
  const rows: InventoryValuationRow[] = []

  let totalUnits = 0
  let totalValue = 0
  let totalRetailValue = 0
  let lowStockCount = 0
  let outOfStockCount = 0

  for (const product of products) {
    if (!product.isActive) continue
    const balance = balancesByProduct.get(product.id)
    const quantityOnHand = Number(balance?.quantityOnHand ?? 0)
    const averageCost = Number(balance?.averageCost ?? product.costPrice ?? 0)
    const inventoryValue = round2(quantityOnHand * averageCost)
    const retailValue = round2(quantityOnHand * product.salePrice)
    const potentialMarginPct =
      product.salePrice > 0
        ? round2(((product.salePrice - averageCost) / product.salePrice) * 100)
        : 0

    let stockStatus: 'OK' | 'LOW' | 'OUT' = 'OK'
    if (quantityOnHand <= 0) {
      stockStatus = 'OUT'
      outOfStockCount += 1
      lowStockCount += 1
    } else if (quantityOnHand <= product.minimumStock) {
      stockStatus = 'LOW'
      lowStockCount += 1
    }

    totalUnits += quantityOnHand
    totalValue += inventoryValue
    totalRetailValue += retailValue

    const catEntry = categoryTotals.get(product.categoryName) ?? { value: 0, count: 0 }
    catEntry.value = round2(catEntry.value + inventoryValue)
    catEntry.count += 1
    categoryTotals.set(product.categoryName, catEntry)

    rows.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      categoryId: product.categoryId,
      categoryName: product.categoryName,
      unitAbbr: product.unitAbbr,
      quantityOnHand,
      minimumStock: product.minimumStock,
      averageCost,
      salePrice: product.salePrice,
      inventoryValue,
      retailValue,
      potentialMarginPct,
      stockStatus,
    })
  }

  rows.sort((a, b) => b.inventoryValue - a.inventoryValue || a.name.localeCompare(b.name, 'es'))

  const categoryBreakdown = Array.from(categoryTotals.entries())
    .map(([label, stats]) => ({ label, value: stats.value, count: stats.count }))
    .sort((a, b) => b.value - a.value)

  return {
    activeSkus: rows.length,
    totalUnits: round4(totalUnits),
    totalValue: round2(totalValue),
    totalRetailValue: round2(totalRetailValue),
    lowStockCount,
    outOfStockCount,
    categoryBreakdown,
    rows,
  }
}

export function summarizePurchasesReport(
  orders: PurchaseOrderReportRow[],
  receipts: GoodsReceiptReportRow[],
) {
  let totalOrderedActive = 0
  let activeOrdersCount = 0
  let cancelledOrdersCount = 0

  for (const order of orders) {
    if (order.status === 'CANCELLED') {
      cancelledOrdersCount += 1
    } else {
      activeOrdersCount += 1
      totalOrderedActive += Number(order.total)
    }
  }

  let totalReceivedCost = 0
  let withInvoiceCount = 0
  let withInvoiceTotal = 0
  let totalNeto = 0
  let totalIva = 0
  let withoutInvoiceCount = 0
  let withoutInvoiceTotal = 0
  const bySupplier = new Map<string, number>()

  for (const receipt of receipts) {
    const cost = Number(receipt.total_cost)
    totalReceivedCost += cost
    if (receipt.con_factura) {
      withInvoiceCount += 1
      withInvoiceTotal += Number(receipt.monto_total || cost)
      totalNeto += Number(receipt.monto_neto)
      totalIva += Number(receipt.monto_iva)
    } else {
      withoutInvoiceCount += 1
      withoutInvoiceTotal += cost
    }

    bySupplier.set(receipt.supplierName, round2((bySupplier.get(receipt.supplierName) ?? 0) + cost))
  }

  const supplierBreakdown = Array.from(bySupplier.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)

  return {
    activeOrdersCount,
    cancelledOrdersCount,
    totalOrderedActive: round2(totalOrderedActive),
    receiptsCount: receipts.length,
    totalReceivedCost: round2(totalReceivedCost),
    withInvoiceCount,
    withInvoiceTotal: round2(withInvoiceTotal),
    totalNeto: round2(totalNeto),
    totalIva: round2(totalIva),
    withoutInvoiceCount,
    withoutInvoiceTotal: round2(withoutInvoiceTotal),
    supplierBreakdown,
  }
}

export function summarizeCashReport(
  sessions: CashSessionReportRow[],
  movements: CashMovementRow[],
) {
  let openCount = 0
  let closedCount = 0
  let totalOpeningFloat = 0
  let totalExpected = 0
  let totalCounted = 0
  let totalVariance = 0

  for (const session of sessions) {
    totalOpeningFloat += Number(session.opening_float)
    if (session.status === 'OPEN') {
      openCount += 1
    } else {
      closedCount += 1
      totalExpected += Number(session.expected_cash ?? 0)
      totalCounted += Number(session.counted_cash ?? 0)
      totalVariance += Number(session.variance ?? 0)
    }
  }

  let cashSales = 0
  let cashRefunds = 0
  let cashIn = 0
  let cashOut = 0

  for (const mov of movements) {
    const amount = Number(mov.amount)
    if (mov.movement_type === 'SALE') cashSales += amount
    else if (mov.movement_type === 'REFUND') cashRefunds += Math.abs(amount)
    else if (mov.movement_type === 'IN') cashIn += amount
    else if (mov.movement_type === 'OUT') cashOut += Math.abs(amount)
  }

  return {
    totalSessions: sessions.length,
    openCount,
    closedCount,
    totalOpeningFloat: round2(totalOpeningFloat),
    totalExpected: round2(totalExpected),
    totalCounted: round2(totalCounted),
    totalVariance: round2(totalVariance),
    cashSales: round2(cashSales),
    cashRefunds: round2(cashRefunds),
    cashIn: round2(cashIn),
    cashOut: round2(cashOut),
  }
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return ''
  let text = String(value)
  // Prevent CSV formula injection in spreadsheet tools
  if (/^[=+\-@]/.test(text)) {
    text = `'${text}`
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

export function buildCsv(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): string {
  const headerLine = headers.map(escapeCsvCell).join(',')
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','))
  return `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): void {
  const csvContent = buildCsv(headers, rows)
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
