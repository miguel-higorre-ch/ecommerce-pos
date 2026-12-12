import { describe, expect, it } from 'vitest'
import type { ProductMeta, ProfitabilitySaleItem } from '@/features/reports/types'
import {
  summarizeDashboardCash,
  summarizeDashboardInventory,
  summarizeTopProducts,
} from './utils'

describe('summarizeTopProducts', () => {
  it('aggregates sold quantities and revenue sorted by revenue descending', () => {
    const items: ProfitabilitySaleItem[] = [
      {
        id: '1',
        sale_id: 's1',
        product_id: 'p1',
        sku_snapshot: 'SKU-1',
        name_snapshot: 'Martillo',
        unit_price: 50,
        quantity: 2,
        line_total: 100,
        cost_snapshot: 30,
        iva_rate: 0.13,
        monto_neto: 0,
        monto_iva: 0,
        sin_product_code: null,
        created_at: '',
        sale_receipt_number: 'R1',
        sale_created_at: '',
        sale_total: 100,
        sale_subtotal: 100,
        sale_discount_total: 0,
      },
      {
        id: '2',
        sale_id: 's2',
        product_id: 'p2',
        sku_snapshot: 'SKU-2',
        name_snapshot: 'Taladro',
        unit_price: 300,
        quantity: 1,
        line_total: 300,
        cost_snapshot: 200,
        iva_rate: 0.13,
        monto_neto: 0,
        monto_iva: 0,
        sin_product_code: null,
        created_at: '',
        sale_receipt_number: 'R2',
        sale_created_at: '',
        sale_total: 300,
        sale_subtotal: 300,
        sale_discount_total: 0,
      },
      {
        id: '3',
        sale_id: 's2',
        product_id: 'p1',
        sku_snapshot: 'SKU-1',
        name_snapshot: 'Martillo',
        unit_price: 50,
        quantity: 1,
        line_total: 50,
        cost_snapshot: 30,
        iva_rate: 0.13,
        monto_neto: 0,
        monto_iva: 0,
        sin_product_code: null,
        created_at: '',
        sale_receipt_number: 'R2',
        sale_created_at: '',
        sale_total: 350,
        sale_subtotal: 350,
        sale_discount_total: 0,
      },
    ]

    const top = summarizeTopProducts(items, 5)
    expect(top).toHaveLength(2)
    expect(top[0]).toMatchObject({ productId: 'p2', revenue: 300, quantitySold: 1 })
    expect(top[1]).toMatchObject({ productId: 'p1', revenue: 150, quantitySold: 3 })
  })
})

describe('summarizeDashboardInventory', () => {
  it('prioritizes OUT before LOW stock alerts', () => {
    const products: ProductMeta[] = [
      {
        id: 'p1',
        sku: 'A-1',
        name: 'Clavos',
        categoryId: 'c1',
        categoryName: 'Fijaciones',
        unitAbbr: 'kg',
        salePrice: 20,
        costPrice: 10,
        minimumStock: 10,
        isActive: true,
      },
      {
        id: 'p2',
        sku: 'A-2',
        name: 'Tubo',
        categoryId: 'c1',
        categoryName: 'Plomería',
        unitAbbr: 'u',
        salePrice: 30,
        costPrice: 15,
        minimumStock: 5,
        isActive: true,
      },
    ]

    const balances = new Map([
      ['p1', { quantityOnHand: 4, averageCost: 10 }],
      ['p2', { quantityOnHand: 0, averageCost: 15 }],
    ])

    const summary = summarizeDashboardInventory(products, balances, 5)
    expect(summary.lowStockCount).toBe(2)
    expect(summary.outOfStockCount).toBe(1)
    expect(summary.alerts[0].productId).toBe('p2')
    expect(summary.alerts[0].stockStatus).toBe('OUT')
    expect(summary.alerts[1].stockStatus).toBe('LOW')
  })
})

describe('summarizeDashboardCash', () => {
  it('calculates open float plus open session movement flows', () => {
    const summary = summarizeDashboardCash(
      [
        { id: 'cs-1', opening_float: 100 },
        { id: 'cs-2', opening_float: 50 },
      ],
      [
        { session_id: 'cs-1', amount: 219 },
        { session_id: 'cs-1', amount: -20 },
        { session_id: 'cs-other', amount: 500 },
      ],
    )

    expect(summary.openSessionsCount).toBe(2)
    expect(summary.openFloatTotal).toBe(150)
    expect(summary.openCashFlowTotal).toBe(199)
    expect(summary.openEstimatedCash).toBe(349)
  })
})
