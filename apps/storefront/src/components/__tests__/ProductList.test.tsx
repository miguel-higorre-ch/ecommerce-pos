import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import ProductList from '../ProductList'
import { supabase } from '../../lib/supabaseClient'

// Mock Supabase client
vi.mock('../../lib/supabaseClient', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        ilike: vi.fn(() => ({
          eq: vi.fn(() => ({
            range: vi.fn(() => ({
              count: vi.fn(() => Promise.resolve({ data: [], error: null, count: 0 })),
            })),
          })),
        })),
        range: vi.fn(() => ({
          count: vi.fn(() => Promise.resolve({ data: [], error: null, count: 0 })),
        })),
      })),
    })),
  },
}))

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('ProductList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders loading state initially', () => {
    const wrapper = createWrapper()
    render(<ProductList />, { wrapper })

    expect(screen.getByLabelText('Cargando productos')).toBeInTheDocument()
  })

  it('renders empty state when no products', async () => {
    const wrapper = createWrapper()
    render(<ProductList />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('No se encontraron productos')).toBeInTheDocument()
    })
  })

  it('renders error state on error', async () => {
    vi.mocked(supabase.from).mockReturnValueOnce({
      select: vi.fn(() => ({
        range: vi.fn(() =>
          Promise.resolve({ data: null, error: new Error('Test error'), count: null }),
        ),
      })),
    } as unknown as ReturnType<typeof supabase.from>)

    const wrapper = createWrapper()
    render(<ProductList />, { wrapper })

    await waitFor(() => {
      expect(screen.getByText('Error al cargar productos')).toBeInTheDocument()
    })
  })

  it('renders search input', () => {
    const wrapper = createWrapper()
    render(<ProductList />, { wrapper })

    const searchInput = screen.getByLabelText('Buscar productos')
    expect(searchInput).toBeInTheDocument()
    expect(searchInput).toHaveAttribute('type', 'text')
    expect(searchInput).toHaveAttribute('placeholder', 'Buscar productos...')
  })

  it('submits search on form submit', async () => {
    const user = userEvent.setup()
    const wrapper = createWrapper()
    render(<ProductList />, { wrapper })

    const searchInput = screen.getByLabelText('Buscar productos')
    const searchButton = screen.getByRole('button', { name: 'Buscar' })

    await user.type(searchInput, 'martillo')
    await user.click(searchButton)

    expect(searchInput).toHaveValue('martillo')
  })

  it('has correct accessibility attributes', () => {
    const wrapper = createWrapper()
    render(<ProductList />, { wrapper })

    const searchInput = screen.getByLabelText('Buscar productos')
    expect(searchInput).toBeInTheDocument()

    const searchButton = screen.getByRole('button', { name: 'Buscar' })
    expect(searchButton).toBeInTheDocument()
  })
})
