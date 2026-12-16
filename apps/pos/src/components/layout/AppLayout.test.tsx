import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Role } from '@storeops/shared'
import { AppLayout } from './AppLayout'

const mockUseAuth = vi.fn<
  () => {
    role: Role | null
    profile: { full_name: string; email: string } | null
    signOut: () => Promise<void>
  }
>()

const mockUseAdminStoreSettings = vi.fn()

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}))

vi.mock('@/features/admin/queries', () => ({
  useAdminStoreSettings: () => mockUseAdminStoreSettings(),
}))

function createTestClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
}

function renderLayout(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<div>Contenido</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AppLayout', () => {
  let client: QueryClient

  beforeEach(() => {
    client = createTestClient()
    mockUseAdminStoreSettings.mockReturnValue({ data: { storefront_url: '' }, isLoading: false, error: null })
  })

  afterEach(() => {
    cleanup()
    mockUseAuth.mockReset()
    mockUseAdminStoreSettings.mockReset()
  })

  it('can hide and show the desktop sidebar', () => {
    mockUseAuth.mockReturnValue({
      role: 'ADMIN',
      profile: { full_name: 'María López', email: 'owner@example.com' },
      signOut: vi.fn().mockResolvedValue(undefined),
    })

    const { container } = renderLayout(client)
    const sidebar = container.querySelector('#desktop-sidebar')
    const hideButton = screen.getByRole('button', { name: 'Ocultar barra lateral' })

    expect(sidebar).toHaveClass('md:flex')
    expect(hideButton).toHaveAttribute('aria-expanded', 'true')

    fireEvent.click(hideButton)

    expect(sidebar).not.toHaveClass('md:flex')
    expect(screen.getByRole('button', { name: 'Mostrar barra lateral' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar barra lateral' }))

    expect(sidebar).toHaveClass('md:flex')
  })

  it('shows online orders only to operational staff', () => {
    mockUseAuth.mockReturnValue({
      role: 'CASHIER',
      profile: { full_name: 'Carlos Cajero', email: 'cashier@example.com' },
      signOut: vi.fn().mockResolvedValue(undefined),
    })
    const { unmount } = renderLayout(client)
    expect(screen.getAllByRole('link', { name: 'Pedidos online' })).toHaveLength(2)
    unmount()

    mockUseAuth.mockReturnValue({
      role: 'INVENTORY_CLERK',
      profile: { full_name: 'Iván Inventario', email: 'inventory@example.com' },
      signOut: vi.fn().mockResolvedValue(undefined),
    })
    renderLayout(client)
    expect(screen.queryByRole('link', { name: 'Pedidos online' })).not.toBeInTheDocument()
  })

  it('shows Punto de venta link for ADMIN role', () => {
    mockUseAuth.mockReturnValue({
      role: 'ADMIN',
      profile: { full_name: 'María López', email: 'owner@example.com' },
      signOut: vi.fn().mockResolvedValue(undefined),
    })

    renderLayout(client)
    expect(screen.getAllByRole('link', { name: 'Punto de venta' })).toHaveLength(2)
  })

  it('hides Punto de venta link for INVENTORY_CLERK role', () => {
    mockUseAuth.mockReturnValue({
      role: 'INVENTORY_CLERK',
      profile: { full_name: 'Iván Inventario', email: 'inventory@example.com' },
      signOut: vi.fn().mockResolvedValue(undefined),
    })

    renderLayout(client)
    expect(screen.queryAllByRole('link', { name: 'Punto de venta' })).toHaveLength(0)
  })
})
