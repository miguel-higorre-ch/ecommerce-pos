import type { Database } from '@storeops/shared'

export type ReportTab =
  | 'sales'
  | 'profitability'
  | 'tax-simulator'
  | 'inventory'
  | 'purchases'
  | 'cash'

export type DatePreset = 'today' | '7d' | 'month' | 'prev_month' | 'custom'

export interface ReportDateRange {
  from: string
  to: string
  preset: DatePreset
}

export type SaleRow = Database['public']['Tables']['sales']['Row']
export type SalePaymentRow = Database['public']['Tables']['sale_payments']['Row']
export type SaleItemRow = Database['public']['Tables']['sale_items']['Row']
export type PurchaseOrderRow = Database['public']['Tables']['purchase_orders']['Row']
export type GoodsReceiptRow = Database['public']['Tables']['goods_receipts']['Row']
export type CashSessionRow = Database['public']['Tables']['cash_sessions']['Row']
export type CashMovementRow = Database['public']['Tables']['cash_movements']['Row']
export type CashRegisterRow = Database['public']['Tables']['cash_registers']['Row']
export type StoreSettingsRow = Database['public']['Tables']['store_settings']['Row']
export type PaymentMethod = Database['public']['Enums']['payment_method']
export type SaleStatus = Database['public']['Enums']['sale_status']
export type ComprobanteType = Database['public']['Enums']['comprobante_type']
export type PoStatus = Database['public']['Enums']['po_status']
export type CashSessionStatus = Database['public']['Enums']['cash_session_status']

export interface SalesReportItem extends SaleRow {
  payments: SalePaymentRow[]
  cashierLabel: string
}

export interface ProfitabilitySaleItem extends SaleItemRow {
  sale_receipt_number: string
  sale_created_at: string
  sale_total: number
  sale_subtotal: number
  sale_discount_total: number
}

export interface ProductMeta {
  id: string
  sku: string
  name: string
  categoryId: string | null
  categoryName: string
  unitAbbr: string
  salePrice: number
  costPrice: number
  minimumStock: number
  isActive: boolean
}

export interface ProductProfitRow {
  productId: string
  sku: string
  name: string
  categoryName: string
  quantitySold: number
  grossRevenue: number
  allocatedDiscount: number
  netRevenue: number
  averageUnitPrice: number
  averageCostSnapshot: number
  totalCost: number
  grossProfit: number
  marginPct: number
  isLowMargin: boolean
}

export interface ProfitabilitySummary {
  grossRevenue: number
  totalDiscount: number
  netRevenue: number
  totalCost: number
  operatingProfit: number
  marginPct: number
  unitsSold: number
  lowMarginProductsCount: number
  products: ProductProfitRow[]
}

export interface TaxSimulatorInputs {
  ivaRate: number
  itRate: number
  creditFiscalRatio: number
  priceAdjustmentPct: number
}

export interface TaxProductSimulationRow {
  productId: string
  sku: string
  name: string
  quantitySold: number
  currentUnitPrice: number
  simulatedUnitPrice: number
  unitCost: number
  currentMarginPct: number
  projectedNetMarginPct: number
  marginDeltaPts: number
  recommendedPrice: number | null
}

export interface TaxSimulationSummary {
  currentRevenue: number
  simulatedRevenue: number
  totalCost: number
  currentProfit: number
  currentMarginPct: number
  debitoFiscalIva: number
  creditoFiscalIva: number
  ivaNetoAPagar: number
  itAPagar: number
  totalTaxes: number
  projectedNetProfit: number
  projectedNetMarginPct: number
  marginImpactPts: number
  products: TaxProductSimulationRow[]
}

export interface InventoryValuationRow {
  productId: string
  sku: string
  name: string
  categoryId: string | null
  categoryName: string
  unitAbbr: string
  quantityOnHand: number
  minimumStock: number
  averageCost: number
  salePrice: number
  inventoryValue: number
  retailValue: number
  potentialMarginPct: number
  stockStatus: 'OK' | 'LOW' | 'OUT'
}

export interface InventoryReportSummary {
  activeSkus: number
  totalUnits: number
  totalValue: number
  totalRetailValue: number
  lowStockCount: number
  outOfStockCount: number
  categoryBreakdown: Array<{ label: string; value: number; count: number }>
  rows: InventoryValuationRow[]
}

export interface PurchaseOrderReportRow extends PurchaseOrderRow {
  supplierName: string
}

export interface GoodsReceiptReportRow extends GoodsReceiptRow {
  supplierName: string
  orderNumber: string
}

export interface CashSessionReportRow extends CashSessionRow {
  registerName: string
  cashierLabel: string
}

export interface CsvExportPayload {
  filename: string
  headers: string[]
  rows: Array<Array<string | number | boolean | null | undefined>>
}
