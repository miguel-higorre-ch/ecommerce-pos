import { describe, expect, it } from 'vitest'
import {
  buildCsv,
  dateRangeToUtcBounds,
  getDateRangeForPreset,
  simulateTaxImpact,
  summarizeInventoryValuation,
  summarizeProfitability,
  summarizeSalesReport,
} from './utils'
import type { ProductMeta, ProfitabilitySaleItem, SalesReportItem } from './types'

describe('reports date helpers', () => {
  it('computes La Paz today preset and UTC bounds correctly (UTC-4)', () => {
    const sampleInstant = new Date('2026-12-11T02:30:00.000Z') // 22:30 on 2026-12-10 in La Paz
    const range = getDateRangeForPreset('today', 'America/La_Paz', sampleInstant)
    expect(range).toEqual({ from: '2026-12-10', to: '2026-12-10', preset: 'today' })

    const bounds = dateRangeToUtcBounds(range.from, range.to, 'America/La_Paz')
    expect(bounds.fromIso).toBe('2026-12-10T04:00:00.000Z')
    expect(bounds.toIso).toBe('2026-12-11T03:59:59.999Z')
  })

  it('computes previous month preset across year boundary', () => {
    const janInstant = new Date('2026-01-15T15:00:00.000Z')
    const range = getDateRangeForPreset('prev_month', 'America/La_Paz', janInstant)
    expect(range).toEqual({ from: '2025-12-01', to: '2025-12-31', preset: 'prev_month' })
  })
})

describe('summarizeSalesReport', () => {
  it('excludes VOIDED sales from totals while keeping voided count and net cash payment reconciliation', () => {
    const sales: SalesReportItem[] = [
      {
        id: 's1',
        receipt_number: 'V-0001',
        status: 'COMPLETED',
        subtotal: 120,
        discount_total: 20,
        total: 100,
        paid_total: 150,
        change_total: 50,
        cashier_id: 'u1',
        cashierLabel: 'Ana',
        cash_session_id: 'cs1',
        channel: 'POS',
        customer_id: null,
        customer_doc_type: null,
        customer_doc_number: null,
        customer_name: null,
        billing_mode: 'INTERNAL_ONLY',
        tipo_comprobante: 'NOTA_VENTA_INTERNA',
        con_factura: false,
        monto_neto: 0,
        monto_iva: 0,
        monto_total: 0,
        idempotency_key: 'k1',
        notes: null,
        void_reason: null,
        voided_at: null,
        voided_by: null,
        created_at: '2026-12-10T14:00:00.000Z',
        payments: [
          { id: 'p1', sale_id: 's1', method: 'CASH', amount: 150, reference: null, created_at: '' },
        ],
      },
      {
        id: 's2',
        receipt_number: 'V-0002',
        status: 'VOIDED',
        subtotal: 50,
        discount_total: 0,
        total: 50,
        paid_total: 50,
        change_total: 0,
        cashier_id: 'u1',
        cashierLabel: 'Ana',
        cash_session_id: 'cs1',
        channel: 'POS',
        customer_id: null,
        customer_doc_type: null,
        customer_doc_number: null,
        customer_name: null,
        billing_mode: 'INTERNAL_ONLY',
        tipo_comprobante: 'NOTA_VENTA_INTERNA',
        con_factura: false,
        monto_neto: 0,
        monto_iva: 0,
        monto_total: 0,
        idempotency_key: 'k2',
        notes: null,
        void_reason: 'Error',
        voided_at: '2026-12-10T15:00:00.000Z',
        voided_by: 'u1',
        created_at: '2026-12-10T14:30:00.000Z',
        payments: [
          { id: 'p2', sale_id: 's2', method: 'QR', amount: 50, reference: null, created_at: '' },
        ],
      },
    ]

    const summary = summarizeSalesReport(sales, 'America/La_Paz')
    expect(summary.completedCount).toBe(1)
    expect(summary.voidedCount).toBe(1)
    expect(summary.totalSales).toBe(100)
    expect(summary.totalDiscount).toBe(20)
    expect(summary.byPaymentMethod.CASH).toBe(100)
    expect(summary.byPaymentMethod.QR).toBe(0)
    expect(summary.byComprobante.NOTA_VENTA_INTERNA.count).toBe(1)
  })
})

describe('profitability & Bolivia tax simulator', () => {
  it('computes real operating profit and IVA 13% + IT 3% tax impact', () => {
    const meta = new Map<string, ProductMeta>([
      [
        'prod-1',
        {
          id: 'prod-1',
          sku: 'HER-001',
          name: 'Martillo Carpintero',
          categoryId: 'cat-1',
          categoryName: 'Herramientas',
          unitAbbr: 'u',
          salePrice: 100,
          costPrice: 60,
          minimumStock: 5,
          isActive: true,
        },
      ],
    ])

    const items: ProfitabilitySaleItem[] = [
      {
        id: 'si-1',
        sale_id: 's-1',
        product_id: 'prod-1',
        sku_snapshot: 'HER-001',
        name_snapshot: 'Martillo Carpintero',
        unit_price: 100,
        quantity: 2,
        line_total: 200,
        cost_snapshot: 60,
        iva_rate: 0.13,
        monto_neto: 0,
        monto_iva: 0,
        sin_product_code: null,
        created_at: '2026-12-10T14:00:00.000Z',
        sale_receipt_number: 'V-0001',
        sale_created_at: '2026-12-10T14:00:00.000Z',
        sale_total: 200,
        sale_subtotal: 200,
        sale_discount_total: 0,
      },
    ]

    const profit = summarizeProfitability(items, meta)
    expect(profit.netRevenue).toBe(200)
    expect(profit.totalCost).toBe(120)
    expect(profit.operatingProfit).toBe(80)
    expect(profit.marginPct).toBe(40)

    const sim = simulateTaxImpact(profit, {
      ivaRate: 0.13,
      itRate: 0.03,
      creditFiscalRatio: 1,
      priceAdjustmentPct: 0,
    })

    // Débito = 200 * 0.13 = 26, Crédito = 120 * 0.13 = 15.6, IVA neto = 10.4, IT = 200 * 0.03 = 6
    expect(sim.debitoFiscalIva).toBe(26)
    expect(sim.creditoFiscalIva).toBe(15.6)
    expect(sim.ivaNetoAPagar).toBe(10.4)
    expect(sim.itAPagar).toBe(6)
    expect(sim.totalTaxes).toBe(16.4)
    expect(sim.projectedNetProfit).toBe(63.6)
    expect(sim.projectedNetMarginPct).toBe(31.8)
    expect(sim.products[0].recommendedPrice).toBeCloseTo(118.64, 2)
  })
})

describe('summarizeInventoryValuation & buildCsv', () => {
  it('computes CPP inventory valuation and low/out stock counts', () => {
    const products: ProductMeta[] = [
      {
        id: 'p1',
        sku: 'A-1',
        name: 'Clavo 2"',
        categoryId: 'c1',
        categoryName: 'Fijaciones',
        unitAbbr: 'kg',
        salePrice: 20,
        costPrice: 10,
        minimumStock: 5,
        isActive: true,
      },
      {
        id: 'p2',
        sku: 'A-2',
        name: 'Tubo PVC',
        categoryId: 'c2',
        categoryName: 'Plomería',
        unitAbbr: 'm',
        salePrice: 30,
        costPrice: 15,
        minimumStock: 10,
        isActive: true,
      },
    ]

    const balances = new Map([
      ['p1', { quantityOnHand: 4, averageCost: 12 }],
      ['p2', { quantityOnHand: 0, averageCost: 15 }],
    ])

    const summary = summarizeInventoryValuation(products, balances)
    expect(summary.activeSkus).toBe(2)
    expect(summary.totalUnits).toBe(4)
    expect(summary.totalValue).toBe(48)
    expect(summary.lowStockCount).toBe(2)
    expect(summary.outOfStockCount).toBe(1)
  })

  it('builds UTF-8 BOM CSV with escaping and formula guard', () => {
    const csv = buildCsv(['Producto', 'Nota'], [['Martillo "Pro"', '=SUM(A1:A2)']])
    expect(csv.startsWith('\uFEFFProducto,Nota\r\n')).toBe(true)
    expect(csv).toContain('"Martillo ""Pro"""')
    expect(csv).toContain("'=SUM(A1:A2)")
  })
})
