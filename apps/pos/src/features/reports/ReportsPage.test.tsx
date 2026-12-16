import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Role } from '@storeops/shared'
import { ReportsPage } from './ReportsPage'

const mockUseAuth = vi.fn<() => { role: Role | null }>()

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}))

vi.mock('./queries', () => ({
  useStoreSettings: () => ({
    data: {
      store_name: 'FERRO NORTE',
      currency: 'BOB',
      timezone: 'America/La_Paz',
      metodo_valuacion_inventario: 'CPP_MOVIL',
      iva_rate: 0.13,
      billing_mode: 'INTERNAL_ONLY',
      tipo_comprobante_default: 'NOTA_VENTA_INTERNA',
    },
    isLoading: false,
    error: null,
  }),
  useSalesReport: () => ({
    data: [
      {
        id: 'sale-1',
        receipt_number: 'V-0001',
        status: 'COMPLETED',
        subtotal: 100,
        discount_total: 0,
        total: 100,
        paid_total: 100,
        change_total: 0,
        cashier_id: 'u1',
        cashierLabel: 'Carlos',
        cash_session_id: 'cs1',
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
        created_at: '2026-12-10T15:00:00.000Z',
        payments: [
          {
            id: 'p1',
            sale_id: 'sale-1',
            method: 'CASH',
            amount: 100,
            reference: null,
            created_at: '2026-12-10T15:00:00.000Z',
          },
        ],
      },
    ],
    isLoading: false,
    error: null,
  }),
  useReportProductMeta: () => ({
    data: {
      products: [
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
      byId: new Map([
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
      ]),
      categories: [{ id: 'cat-1', name: 'Herramientas' }],
    },
    isLoading: false,
    error: null,
  }),
  useProfitabilityReport: () => ({
    data: [
      {
        id: 'si-1',
        sale_id: 'sale-1',
        product_id: 'prod-1',
        sku_snapshot: 'HER-001',
        name_snapshot: 'Martillo Carpintero',
        unit_price: 100,
        quantity: 1,
        line_total: 100,
        cost_snapshot: 60,
        iva_rate: 0.13,
        monto_neto: 0,
        monto_iva: 0,
        sin_product_code: null,
        created_at: '2026-12-10T15:00:00.000Z',
        sale_receipt_number: 'V-0001',
        sale_created_at: '2026-12-10T15:00:00.000Z',
        sale_total: 100,
        sale_subtotal: 100,
        sale_discount_total: 0,
      },
    ],
    isLoading: false,
    error: null,
  }),
  useInventoryReportBalances: () => ({
    data: new Map([['prod-1', { quantityOnHand: 12, averageCost: 60 }]]),
    isLoading: false,
    error: null,
  }),
  usePurchasesReport: () => ({
    data: { orders: [], receipts: [], suppliers: [] },
    isLoading: false,
    error: null,
  }),
  useCashReport: () => ({
    data: { sessions: [], movements: [] },
    isLoading: false,
    error: null,
  }),
}))

function renderReports(initialPath: string = '/reports') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reports/:tab" element={<ReportsPage />} />
          <Route path="/403" element={<p>Forbidden</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ReportsPage', () => {
  beforeEach(() => {
    mockUseAuth.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders all 6 report tabs and sales data for ADMIN', () => {
    mockUseAuth.mockReturnValue({ role: 'ADMIN' })
    renderReports('/reports')

    expect(screen.getByRole('heading', { name: 'Reportes' })).toBeInTheDocument()
    expect(screen.getByText(/America\/La_Paz/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Exportar CSV/ })).toBeInTheDocument()

    expect(screen.getByRole('tab', { name: 'Ventas' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Utilidad real' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Simulador tributario' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Inventario CPP' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Compras' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Caja' })).toBeInTheDocument()

    expect(screen.getByText('V-0001')).toBeInTheDocument()
    expect(screen.getAllByRole('option', { name: 'Todos los métodos' })).toHaveLength(1)

    // Switch to Simulador tributario tab
    fireEvent.click(screen.getByRole('tab', { name: 'Simulador tributario' }))
    expect(
      screen.getByText(/Simulador de Impacto Tributario \(Bolivia — Régimen General\)/),
    ).toBeInTheDocument()
    expect(screen.getByText('Martillo Carpintero')).toBeInTheDocument()
  })

  it('restricts INVENTORY_CLERK to inventory and purchases without financial cost columns', () => {
    mockUseAuth.mockReturnValue({ role: 'INVENTORY_CLERK' })
    renderReports('/reports')

    expect(screen.queryByRole('tab', { name: 'Ventas' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Utilidad real' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Simulador tributario' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Caja' })).not.toBeInTheDocument()

    expect(screen.getByRole('tab', { name: 'Inventario CPP' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Compras' })).toBeInTheDocument()
    expect(screen.getByText('Martillo Carpintero')).toBeInTheDocument()
    expect(screen.queryByText('Valorizado CPP Móvil')).not.toBeInTheDocument()
  })
})
