import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Badge } from './badge'
import { StockBadge } from './stock-badge'

describe('Badge', () => {
  it('renders semantic variants with an optional dot', () => {
    render(
      <Badge variant="success" dot>
        Activo
      </Badge>,
    )

    const badge = screen.getByText('Activo')
    expect(badge).toHaveClass('bg-success-bg')
    expect(badge.querySelector('[aria-hidden="true"]')).not.toBeNull()
  })
})

describe('StockBadge', () => {
  it('shows Disponible for healthy stock', () => {
    render(<StockBadge quantity={10} />)
    expect(screen.getByText('Disponible')).toHaveClass('bg-success-bg')
  })

  it('shows Pocas unidades at or below the threshold', () => {
    render(<StockBadge quantity={5} lowThreshold={5} />)
    expect(screen.getByText('Pocas unidades')).toHaveClass('bg-warning-bg')
  })

  it('shows Agotado for zero and null quantities', () => {
    const { rerender } = render(<StockBadge quantity={0} />)
    expect(screen.getByText('Agotado')).toHaveClass('bg-danger-bg')

    rerender(<StockBadge quantity={null} />)
    expect(screen.getByText('Agotado')).toBeInTheDocument()
  })

  it('optionally includes the quantity', () => {
    render(<StockBadge quantity={12} showQuantity />)
    expect(screen.getByText('Disponible (12)')).toBeInTheDocument()
  })
})
