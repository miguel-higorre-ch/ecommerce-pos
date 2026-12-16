import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { ToastProvider } from '@storeops/ui'
import { CartProvider } from '../../hooks/useCart'
import ProductCard from '../ProductCard'
import type { StorefrontProduct } from '../../lib/types'

const product: StorefrontProduct = {
  id: '1', name: 'Martillo', sku: 'MART-001', sale_price: 45.5,
  description: 'Martillo de carpintero', image_blob_url: null,
  category_name: 'Herramientas', brand_name: 'Stanley',
  unit_abbreviation: 'PZA', allows_fraction: false, available_qty: 10,
}

function renderCard(item = product) {
  return render(<ToastProvider><BrowserRouter><CartProvider><ProductCard product={item} /></CartProvider></BrowserRouter></ToastProvider>)
}

describe('ProductCard', () => {
  it('renders product, price, category, stock and image fallback', () => {
    renderCard()
    expect(screen.getByText('Martillo')).toBeInTheDocument()
    expect(screen.getByText('Herramientas')).toBeInTheDocument()
    expect(screen.getByText(/Bs\s*45,50/)).toBeInTheDocument()
    expect(screen.getByText('Disponible')).toBeInTheDocument()
    expect(screen.getByText('Imagen referencial')).toBeInTheDocument()
  })

  it('shows low stock and disables adding when out of stock', () => {
    const { rerender } = renderCard({ ...product, available_qty: 3 })
    expect(screen.getByText('Pocas unidades')).toBeInTheDocument()
    rerender(<ToastProvider><BrowserRouter><CartProvider><ProductCard product={{ ...product, available_qty: 0 }} /></CartProvider></BrowserRouter></ToastProvider>)
    expect(screen.getByRole('button', { name: 'Martillo agotado' })).toBeDisabled()
  })

  it('adds an available product to cart, announces success, and shows quantity controls', async () => {
    renderCard()
    fireEvent.click(screen.getByRole('button', { name: 'Agregar Martillo al carrito' }))
    expect(screen.getByText('En carrito')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'cantidad de Martillo' })).toBeInTheDocument()
    expect(await screen.findByText('Producto agregado')).toBeInTheDocument()
  })

  it('replaces a broken product image with the category neutral placeholder', () => {
    renderCard({ ...product, image_blob_url: 'https://example.com/broken.jpg' })
    fireEvent.error(screen.getByAltText('Martillo'))
    expect(screen.getByText('Imagen referencial')).toBeInTheDocument()
  })
})
