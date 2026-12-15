import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PriceTag } from './price-tag'

const normalize = (value: string | null) => (value ?? '').replace(/\u00a0/g, ' ')

describe('PriceTag', () => {
  it('formats Bolivian currency with the shared formatter', () => {
    render(<PriceTag amount={1234.5} />)
    expect(normalize(screen.getByText(/Bs/).textContent)).toBe('Bs 1.234,50')
  })

  it('shows the unit and a struck-through compare-at price', () => {
    render(<PriceTag amount={45.5} compareAt={52} unit="PZA" />)

    expect(screen.getByText('Bs 52,00')).toHaveClass('line-through')
    expect(screen.getByText('/ PZA')).toBeInTheDocument()
  })

  it('hides the compare-at price when it is not higher', () => {
    render(<PriceTag amount={45.5} compareAt={40} />)
    expect(screen.queryByText(/Bs 40/)).not.toBeInTheDocument()
  })
})
