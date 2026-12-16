import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from './pagination'

describe('Pagination', () => {
  it('renders nothing when there is only one page', () => {
    const { container } = render(<Pagination page={1} totalPages={1} onPageChange={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('marks the current page and navigates with buttons', async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()
    render(<Pagination page={5} totalPages={10} onPageChange={onPageChange} />)

    const current = screen.getByRole('button', { name: 'Página 5' })
    expect(current).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('button', { name: 'Página 6' }))
    expect(onPageChange).toHaveBeenCalledWith(6)

    await user.click(screen.getByRole('button', { name: 'Página siguiente' }))
    expect(onPageChange).toHaveBeenCalledWith(6)

    await user.click(screen.getByRole('button', { name: 'Página anterior' }))
    expect(onPageChange).toHaveBeenCalledWith(4)
  })

  it('shows ellipses for long ranges and keeps the first and last page', () => {
    render(<Pagination page={5} totalPages={10} onPageChange={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Página 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Página 10' })).toBeInTheDocument()
    expect(screen.getAllByText('…')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Página 3' })).not.toBeInTheDocument()
  })

  it('fills a single-page gap instead of rendering an ellipsis', () => {
    render(<Pagination page={2} totalPages={5} onPageChange={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Página 3' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Página 4' })).toBeInTheDocument()
    expect(screen.queryByText('…')).not.toBeInTheDocument()
  })

  it('disables previous on the first page and next on the last page', () => {
    const { rerender } = render(<Pagination page={1} totalPages={4} onPageChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeEnabled()

    rerender(<Pagination page={4} totalPages={4} onPageChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeDisabled()
  })
})
