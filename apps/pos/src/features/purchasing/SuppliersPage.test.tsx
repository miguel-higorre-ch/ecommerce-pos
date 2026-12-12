import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Role } from '@storeops/shared'
import { SuppliersPage } from './SuppliersPage'

const mockUseAuth = vi.fn<() => { role: Role | null }>()

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}))

vi.mock('./queries', () => ({
  useSuppliers: () => ({
    data: [
      {
        id: 'sup-1',
        name: 'FerreImport S.R.L.',
        contact_name: 'Juan Pérez',
        tax_id: '1020304050',
        phone: '70011223',
        email: 'ventas@ferreimport.bo',
        address: 'Av. Blanco Galindo',
        notes: null,
        is_active: true,
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
      },
    ],
    isLoading: false,
    error: null,
  }),
}))

describe('SuppliersPage', () => {
  beforeEach(() => {
    mockUseAuth.mockReset()
    mockUseAuth.mockReturnValue({ role: 'ADMIN' })
  })

  afterEach(() => {
    cleanup()
  })

  it('renders suppliers table with column headers and supplier rows', () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <SuppliersPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByRole('columnheader', { name: 'Nombre' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Contacto' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'NIT / Identificación' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Teléfono' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Correo' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Estado' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Acciones' })).toBeInTheDocument()

    expect(screen.getByText('FerreImport S.R.L.')).toBeInTheDocument()
    expect(screen.getByText('Juan Pérez')).toBeInTheDocument()
    expect(screen.getByText('1020304050')).toBeInTheDocument()
  })
})
