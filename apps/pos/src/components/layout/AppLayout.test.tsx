import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Role } from '@storeops/shared'
import { AppLayout } from './AppLayout'

const mockUseAuth = vi.fn<
  () => {
    role: Role | null
    profile: { full_name: string; email: string } | null
    signOut: () => Promise<void>
  }
>()

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}))

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<div>Contenido</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('AppLayout', () => {
  afterEach(() => {
    cleanup()
    mockUseAuth.mockReset()
  })

  it('can hide and show the desktop sidebar', () => {
    mockUseAuth.mockReturnValue({
      role: 'ADMIN',
      profile: { full_name: 'María López', email: 'owner@example.com' },
      signOut: vi.fn().mockResolvedValue(undefined),
    })

    const { container } = renderLayout()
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
    const { unmount } = renderLayout()
    expect(screen.getAllByRole('link', { name: 'Pedidos online' })).toHaveLength(2)
    unmount()

    mockUseAuth.mockReturnValue({
      role: 'INVENTORY_CLERK',
      profile: { full_name: 'Iván Inventario', email: 'inventory@example.com' },
      signOut: vi.fn().mockResolvedValue(undefined),
    })
    renderLayout()
    expect(screen.queryByRole('link', { name: 'Pedidos online' })).not.toBeInTheDocument()
  })
})
