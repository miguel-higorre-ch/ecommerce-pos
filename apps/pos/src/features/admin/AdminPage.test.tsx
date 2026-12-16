import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Role } from '@storeops/shared'
import { AdminPage } from './AdminPage'

const mockUseAuth = vi.fn<() => { role: Role | null; profile: { id: string } | null }>()
const mockAdminStoreSettings = vi.hoisted(() => ({
  id: true,
  store_name: 'Ferro Norte Central',
  legal_name: 'Ferro Norte S.R.L.',
  tax_id: '1020304050',
  address: 'Av. Blanco Galindo km 4',
  phone: '44001122',
  email: 'info@ferronorte.bo',
  currency: 'BOB',
  timezone: 'America/La_Paz',
  receipt_footer: 'Gracias por su compra',
  manager_discount_limit: 0.1,
  allow_negative_stock: false,
  metodo_valuacion_inventario: 'CPP_MOVIL',
  iva_rate: 0.13,
  billing_mode: 'INTERNAL_ONLY',
  tipo_comprobante_default: 'NOTA_VENTA_INTERNA',
  siat_environment: 'TEST',
  storefront_url: 'https://tienda.ferronorte.bo',
  updated_by: null,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
}))

const mockPaymentSettings = vi.hoisted(() => ({
  paymentMethodsEnabled: ['manual_qr', 'manual_transfer', 'pay_at_store'],
  bankAccounts: [
    {
      name: 'Banco Nacional de Bolivia',
      accountType: 'checking',
      accountNumber: '1234567890',
      holderName: 'Ferretería El Tornillo S.R.L.',
      holderCi: '1234567 LP',
    },
  ],
  qrImagePath: '',
  pickupAddress: 'Av. Principal #123, Zona Central, La Paz, Bolivia',
  whatsappNumber: '+59171234567',
}))

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}))

vi.mock('@/features/admin/api', () => ({
  uploadPaymentQrImage: vi.fn(),
}))

vi.mock('@/features/admin/queries', () => ({
  useProfiles: () => ({
    data: [
      {
        id: 'user-admin',
        full_name: 'Ana Admin',
        email: 'admin@ferronorte.bo',
        role: 'ADMIN',
        is_active: true,
        last_login: null,
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 'user-cashier',
        full_name: 'Carlos Cajero',
        email: 'caja@ferronorte.bo',
        role: 'CASHIER',
        is_active: true,
        last_login: null,
        created_at: '2026-12-02T00:00:00.000Z',
        updated_at: '2026-12-02T00:00:00.000Z',
      },
    ],
    isLoading: false,
    error: null,
  }),
  useUpdateProfile: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAdminStoreSettings: () => ({
    data: mockAdminStoreSettings,
    isLoading: false,
    error: null,
  }),
  useUpdateStoreSettings: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useStorefrontPaymentSettings: () => ({
    data: mockPaymentSettings,
    isLoading: false,
    error: null,
  }),
  useSaveStorefrontPaymentSettings: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useAuditLogs: () => ({
    data: [
      {
        id: 1,
        actor_id: 'user-admin',
        actor_role: 'ADMIN',
        actor_label: 'Ana Admin',
        action: 'STORE_SETTINGS_UPDATED',
        entity_type: 'store_settings',
        entity_id: 'singleton',
        before_data: { store_name: 'Ferretería' },
        after_data: { store_name: 'Ferro Norte Central' },
        metadata: null,
        created_at: '2026-12-10T12:00:00.000Z',
      },
    ],
    isLoading: false,
    error: null,
  }),
}))

function renderAdmin(initialPath = '/admin') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/:tab" element={<AdminPage />} />
          <Route path="/403" element={<div>Forbidden</div>} />
          <Route path="/404" element={<div>NotFound</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AdminPage', () => {
  beforeEach(() => {
    mockUseAuth.mockReset()
    mockUseAuth.mockReturnValue({ role: 'ADMIN', profile: { id: 'user-admin' } })
  })

  afterEach(() => {
    cleanup()
  })

  it('renders users tab by default and switches to settings and audit tabs', () => {
    renderAdmin('/admin')

    expect(screen.getByRole('heading', { name: 'Administración' })).toBeInTheDocument()
    expect(screen.getByText('Ana Admin')).toBeInTheDocument()
    expect(screen.getByText('Carlos Cajero')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Configuración' }))
    expect(screen.getByDisplayValue('Ferro Norte Central')).toBeInTheDocument()
    expect(screen.getByText('CPP Móvil (bloqueado por política contable)')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Métodos de pago' }))
    expect(screen.getByText('Métodos habilitados')).toBeInTheDocument()
    expect(
      screen.getByDisplayValue('Av. Principal #123, Zona Central, La Paz, Bolivia'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Auditoría' }))
    expect(screen.getByRole('columnheader', { name: 'Fecha y hora' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Usuario' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'ID de registro' })).toBeInTheDocument()
    expect(screen.getByText('Configuración de tienda actualizada')).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Configuración de tienda' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Configuración única' })).toBeInTheDocument()

    const entitySelect = screen.getByLabelText('Entidad') as HTMLSelectElement
    const optionValues = Array.from(entitySelect.options).map((option) => option.value)
    expect(optionValues).toEqual([
      '',
      'store_settings',
      'storefront_settings',
      'profiles',
      'products',
      'sales',
      'cash_sessions',
      'purchase_orders',
      'inventory_movements',
      'orders',
      'siat_settings',
    ])
    expect(screen.getByRole('option', { name: 'Pedidos online' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Movimientos de inventario' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'sin-coincidencias' } })
    expect(
      screen.getByText('Sin eventos de auditoría en el criterio seleccionado.'),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar' }))
    expect(screen.getByText('Configuración de tienda actualizada')).toBeInTheDocument()
  })

  it('denies non-admin roles', () => {
    mockUseAuth.mockReturnValue({ role: 'CASHIER', profile: { id: 'user-cashier' } })
    renderAdmin('/admin')
    expect(screen.getByText('Forbidden')).toBeInTheDocument()
  })
})
