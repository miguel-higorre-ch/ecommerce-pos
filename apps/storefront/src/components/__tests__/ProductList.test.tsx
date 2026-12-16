import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { CartProvider } from '../../hooks/useCart'
import { ToastProvider } from '@storeops/ui'
import type { ProductListResponse, StorefrontProduct } from '../../lib/types'
import ProductList from '../ProductList'

const mockState = vi.hoisted(() => ({
  loading: true,
  error: false,
  products: null as ProductListResponse | null,
  categories: ['Herramientas'],
  refetch: vi.fn(),
}))

vi.mock('../../hooks/useProducts', () => ({
  useProducts: () => ({
    data: mockState.products,
    isLoading: mockState.loading,
    isError: mockState.error,
    refetch: mockState.refetch,
  }),
  useCategories: () => ({ data: mockState.categories }),
}))

const product: StorefrontProduct = {
  id: '1', name: 'Martillo', sku: 'MART-001', sale_price: 45.5,
  description: 'Martillo de carpintero', image_blob_url: null,
  category_name: 'Herramientas', brand_name: 'Stanley',
  unit_abbreviation: 'PZA', allows_fraction: false, available_qty: 10,
}

function renderList() {
  return render(<ToastProvider><BrowserRouter><CartProvider><ProductList /></CartProvider></BrowserRouter></ToastProvider>)
}

describe('ProductList', () => {
  beforeEach(() => {
    mockState.loading = true
    mockState.error = false
    mockState.products = null
    mockState.refetch.mockClear()
  })

  it('renders catalog skeletons while loading', () => {
    renderList()
    expect(screen.getByLabelText('Cargando productos')).toBeInTheDocument()
  })

  it('renders the empty catalog state and clear-filters action', () => {
    mockState.loading = false
    mockState.products = { data: [], total: 0, page: 1, pageSize: 12, totalPages: 0 }
    renderList()
    expect(screen.getByText('No encontramos productos')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Limpiar filtros' })).toBeInTheDocument()
  })

  it('renders product results with sorting and filter controls', () => {
    mockState.loading = false
    mockState.products = { data: [product], total: 1, page: 1, pageSize: 12, totalPages: 1 }
    renderList()
    expect(screen.getByText('1 productos')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Ordenar productos' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filtrar' })).toBeInTheDocument()
    expect(screen.getByText('Martillo')).toBeInTheDocument()
  })

  it('offers a retry action after catalog errors', () => {
    mockState.loading = false
    mockState.error = true
    renderList()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(mockState.refetch).toHaveBeenCalledOnce()
  })
})
