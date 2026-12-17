import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LoginPage } from './LoginPage'

const mockUseAuth = vi.fn(() => ({
  session: null,
  isLoading: false,
  signIn: vi.fn(async () => ({ error: null })),
}))

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}))

beforeEach(() => {
  vi.stubEnv('VITE_SHOW_DEMO_ACCOUNTS', 'true')
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

function renderLoginPage() {
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  )
}

describe('LoginPage', () => {
  it('shows owner and cashier demo credentials when VITE_SHOW_DEMO_ACCOUNTS is true', () => {
    renderLoginPage()

    expect(screen.getByText(/owner@example\.com/)).toBeInTheDocument()
    expect(screen.getByText(/cashier@example\.com/)).toBeInTheDocument()
    expect(screen.getAllByText(/password123/)).toHaveLength(2)
  })

  it('hides demo credentials unless VITE_SHOW_DEMO_ACCOUNTS is true', () => {
    vi.stubEnv('VITE_SHOW_DEMO_ACCOUNTS', 'false')
    renderLoginPage()

    expect(screen.queryByText(/Cuentas de demostración/)).not.toBeInTheDocument()
    expect(screen.queryByText(/owner@example\.com/)).not.toBeInTheDocument()
    expect(screen.queryByText(/cashier@example\.com/)).not.toBeInTheDocument()
  })

  it('hides demo credentials when VITE_SHOW_DEMO_ACCOUNTS is unset', () => {
    vi.stubEnv('VITE_SHOW_DEMO_ACCOUNTS', '')
    renderLoginPage()

    expect(screen.queryByText(/owner@example\.com/)).not.toBeInTheDocument()
  })

  it('fills the form when a demo account is selected', () => {
    renderLoginPage()

    fireEvent.click(screen.getByRole('button', { name: /Owner/ }))
    expect(screen.getByLabelText('Correo electrónico')).toHaveValue('owner@example.com')
    expect(screen.getByLabelText('Contraseña')).toHaveValue('password123')

    fireEvent.click(screen.getByRole('button', { name: /Cajero/ }))
    expect(screen.getByLabelText('Correo electrónico')).toHaveValue('cashier@example.com')
    expect(screen.getByLabelText('Contraseña')).toHaveValue('password123')
  })
})
