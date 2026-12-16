import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Role } from '@storeops/shared'
import { DashboardPage } from './DashboardPage'

const mockUseAuth = vi.fn<() => { role: Role | null; profile: { full_name: string } | null }>()
const mockOpenCash = vi.hoisted(() => ({
  sessions: [{ id: 'cs-1', opening_float: 100, registerName: 'Caja 01' }],
  movements: [{ id: 'm-1', session_id: 'cs-1', amount: 219 }],
}))

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}))

vi.mock('@/features/reports/queries', () => ({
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
        receipt_number: 'REC-0001',
        status: 'COMPLETED',
        subtotal: 219,
        discount_total: 0,
        total: 219,
        paid_total: 219,
        change_total: 0,
        cashier_id: 'u1',
        cashierLabel: 'Ana',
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
            amount: 219,
            reference: null,
            created_at: '2026-12-10T15:00:00.000Z',
          },
        ],
      },
    ],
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
        name_snapshot: 'Martillo de uña 16 oz',
        unit_price: 219,
        quantity: 1,
        line_total: 219,
        cost_snapshot: 145,
        iva_rate: 0.13,
        monto_neto: 0,
        monto_iva: 0,
        sin_product_code: null,
        created_at: '2026-12-10T15:00:00.000Z',
        sale_receipt_number: 'REC-0001',
        sale_created_at: '2026-12-10T15:00:00.000Z',
        sale_total: 219,
        sale_subtotal: 219,
        sale_discount_total: 0,
      },
    ],
    isLoading: false,
    error: null,
  }),
  useReportProductMeta: () => ({
    data: {
      products: [
        {
          id: 'prod-low',
          sku: 'HER-002',
          name: 'Destornillador Estrella',
          categoryId: 'cat-1',
          categoryName: 'Herramientas',
          unitAbbr: 'u',
          salePrice: 35,
          costPrice: 20,
          minimumStock: 10,
          isActive: true,
        },
      ],
      byId: new Map(),
      categories: [],
    },
    isLoading: false,
    error: null,
  }),
  useInventoryReportBalances: () => ({
    data: new Map([['prod-low', { quantityOnHand: 2, averageCost: 20 }]]),
    isLoading: false,
    error: null,
  }),
}))

vi.mock('@/features/dashboard/queries', () => ({
  useDashboardOpenCash: () => ({
    data: mockOpenCash,
    isLoading: false,
    error: null,
  }),
  useDashboardPendingPurchases: () => ({
    data: [
      {
        id: 'po-1',
        order_number: 'OC-0001',
        status: 'SUBMITTED',
        total: 850,
        created_at: '2026-12-10T12:00:00.000Z',
        supplierName: 'FerreImport',
      },
    ],
    isLoading: false,
    error: null,
  }),
}))

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('DashboardPage', () => {
  beforeEach(() => {
    mockUseAuth.mockReset()
    mockOpenCash.sessions = [{ id: 'cs-1', opening_float: 100, registerName: 'Caja 01' }]
    mockOpenCash.movements = [{ id: 'm-1', session_id: 'cs-1', amount: 219 }]
  })

  afterEach(() => {
    cleanup()
  })

  it('shows sales, cash, inventory valuation, low stock, and pending purchases for ADMIN', () => {
    mockUseAuth.mockReturnValue({ role: 'ADMIN', profile: { full_name: 'María López' } })
    renderDashboard()

    expect(screen.getByRole('heading', { name: 'Panel' })).toBeInTheDocument()
    expect(screen.getByText(/Bienvenido, María López/)).toBeInTheDocument()
    expect(screen.getByText('Resumen comercial')).toBeInTheDocument()
    expect(screen.getByText('Estado de almacén y reposición')).toBeInTheDocument()
    expect(screen.getByText('Tendencia de ventas')).toBeInTheDocument()
    expect(screen.getByText('Métodos de pago')).toBeInTheDocument()
    expect(screen.getByText('REC-0001')).toBeInTheDocument()
    expect(screen.getByText('Martillo de uña 16 oz')).toBeInTheDocument()
    expect(screen.getByText('Valorizado CPP')).toBeInTheDocument()
    expect(screen.getByText('Existencias disponibles')).toBeInTheDocument()
    expect(screen.getByText('Destornillador Estrella')).toBeInTheDocument()
    expect(screen.getByText('Reposición sugerida')).toBeInTheDocument()
    expect(screen.getByText('OC-0001')).toBeInTheDocument()
    expect(screen.getByText('1 venta registrada')).toBeInTheDocument()
    expect(screen.queryByText('America/La_Paz')).not.toBeInTheDocument()
    expect(screen.queryByText('Solo notas internas')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Distribución de cobros por método/ }).getAttribute('aria-label')).not.toContain('Transferencia')
    expect(screen.getByRole('link', { name: 'Productos bajo stock. Reponer en compras.' })).toHaveAttribute('href', '/purchases/new')
    expect(screen.getByRole('link', { name: 'Sin existencias. Reponer en compras.' })).toHaveAttribute('href', '/purchases/new')
  })

  it('shows only own sales/session summary and hides inventory/purchasing for CASHIER', () => {
    mockUseAuth.mockReturnValue({ role: 'CASHIER', profile: { full_name: 'Pedro Caja' } })
    renderDashboard()

    expect(screen.getByText('Tu turno en mostrador')).toBeInTheDocument()
    expect(screen.getByText('REC-0001')).toBeInTheDocument()
    expect(screen.queryByText('Estado de almacén y reposición')).not.toBeInTheDocument()
    expect(screen.queryByText('Destornillador Estrella')).not.toBeInTheDocument()
    expect(screen.queryByText('OC-0001')).not.toBeInTheDocument()
  })

  it('warns when no cash is open and blocks entry to point of sale', () => {
    mockUseAuth.mockReturnValue({ role: 'CASHIER', profile: { full_name: 'Pedro Caja' } })
    mockOpenCash.sessions = []
    mockOpenCash.movements = []
    renderDashboard()

    expect(screen.getByText('No tienes una caja abierta')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Punto de venta' })).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Abrir caja' })).toHaveAttribute('href', '/cash')
  })

  it('shows inventory alerts and pending purchases without sales/cost totals for INVENTORY_CLERK', () => {
    mockUseAuth.mockReturnValue({ role: 'INVENTORY_CLERK', profile: { full_name: 'Luis Almacén' } })
    renderDashboard()

    expect(screen.queryByText('Resumen comercial')).not.toBeInTheDocument()
    expect(screen.queryByText('REC-0001')).not.toBeInTheDocument()
    expect(screen.queryByText('Valorizado CPP')).not.toBeInTheDocument()
    expect(screen.getByText('Estado de almacén y reposición')).toBeInTheDocument()
    expect(screen.getByText('Destornillador Estrella')).toBeInTheDocument()
    expect(screen.getByText('OC-0001')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Productos bajo stock. Ver compras.' })).toHaveAttribute('href', '/purchases')
    expect(screen.getByRole('link', { name: 'Sin existencias. Ver compras.' })).toHaveAttribute('href', '/purchases')
  })
})
