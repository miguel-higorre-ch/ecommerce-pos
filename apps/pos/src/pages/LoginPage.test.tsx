import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LoginPage } from './LoginPage'

const mockUseAuth = vi.fn(() => ({
  session: null,
  isLoading: false,
  signIn: vi.fn(async () => ({ error: null })),
}))

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}))

afterEach(cleanup)

function renderLoginPage() {
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  )
}

describe('LoginPage', () => {
  it('shows owner and cashier demo credentials', () => {
    renderLoginPage()

    expect(screen.getByText(/owner@example\.com/)).toBeInTheDocument()
    expect(screen.getByText(/cashier@example\.com/)).toBeInTheDocument()
    expect(screen.getAllByText(/password123/)).toHaveLength(2)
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
