import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import ProductCard from '../ProductCard'
import type { StorefrontProduct } from '../../lib/types'

describe('ProductCard', () => {
  const mockProduct: StorefrontProduct = {
    id: '1',
    name: 'Martillo',
    sku: 'MART-001',
    sale_price: 45.5,
    description: 'Martillo de carpintero',
    image_blob_url: null,
    category_name: 'Herramientas',
    brand_name: 'Stanley',
    unit_abbreviation: 'PZA',
    allows_fraction: false,
    available_qty: 10,
  }

  const renderWithRouter = (component: React.ReactElement) => {
    return render(<BrowserRouter>{component}</BrowserRouter>)
  }

  it('renders product information correctly', () => {
    renderWithRouter(<ProductCard product={mockProduct} />)

    expect(screen.getByText('Martillo')).toBeInTheDocument()
    expect(screen.getByText('Herramientas')).toBeInTheDocument()
    expect(screen.getByText(/Bs\s+45,50/)).toBeInTheDocument()
    expect(screen.getByText('/PZA')).toBeInTheDocument()
  })

  it('shows available stock when quantity is above threshold', () => {
    renderWithRouter(<ProductCard product={mockProduct} />)

    expect(screen.getByText(/Disponible \(10\)/)).toBeInTheDocument()
    expect(screen.getByText(/Disponible \(10\)/)).toHaveClass('text-green-600')
  })

  it('shows low stock warning when quantity is at threshold', () => {
    const lowStockProduct = { ...mockProduct, available_qty: 3 }
    renderWithRouter(<ProductCard product={lowStockProduct} />)

    expect(screen.getByText(/Pocas unidades \(3\)/)).toBeInTheDocument()
    expect(screen.getByText(/Pocas unidades \(3\)/)).toHaveClass('text-orange-600')
  })

  it('shows out of stock when quantity is zero', () => {
    const outOfStockProduct = { ...mockProduct, available_qty: 0 }
    renderWithRouter(<ProductCard product={outOfStockProduct} />)

    const status = screen.getByText('Agotado', { selector: 'p' })
    expect(status).toHaveClass('text-red-600')
  })

  it('shows out of stock when quantity is null', () => {
    const outOfStockProduct = { ...mockProduct, available_qty: null }
    renderWithRouter(<ProductCard product={outOfStockProduct} />)

    expect(screen.getByText('Agotado', { selector: 'p' })).toBeInTheDocument()
  })

  it('displays overlay when product is out of stock', () => {
    const outOfStockProduct = { ...mockProduct, available_qty: 0 }
    renderWithRouter(<ProductCard product={outOfStockProduct} />)

    expect(screen.getByText('Agotado', { selector: 'span' })).toBeInTheDocument()
  })

  it('has correct accessibility attributes', () => {
    renderWithRouter(<ProductCard product={mockProduct} />)

    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('aria-label', 'Ver detalles de Martillo')
  })

  it('uses placeholder image when no image URL is provided', () => {
    renderWithRouter(<ProductCard product={mockProduct} />)

    const image = screen.getByAltText('Martillo')
    expect(image).toHaveAttribute('src', '/placeholder-product.png')
  })

  it('uses provided image URL when available', () => {
    const productWithImage = {
      ...mockProduct,
      image_blob_url: 'https://example.com/image.jpg',
    }
    renderWithRouter(<ProductCard product={productWithImage} />)

    const image = screen.getByAltText('Martillo')
    expect(image).toHaveAttribute('src', 'https://example.com/image.jpg')
  })
})
