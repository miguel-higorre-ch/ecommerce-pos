import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './button'

describe('Button', () => {
  it('renders the primary variant by default and handles clicks', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Guardar</Button>)

    const button = screen.getByRole('button', { name: 'Guardar' })
    expect(button).toHaveClass('bg-brand')
    expect(button).toHaveAttribute('type', 'button')

    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('shows a spinner, disables itself and blocks clicks while loading', async () => {
    const onClick = vi.fn()
    render(
      <Button loading onClick={onClick}>
        Guardando
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Guardando' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')

    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('supports semantic variants and sizes', () => {
    const { rerender } = render(<Button variant="danger">Eliminar</Button>)
    expect(screen.getByRole('button')).toHaveClass('bg-danger-bg')

    rerender(<Button variant="ghost">Cancelar</Button>)
    expect(screen.getByRole('button')).toHaveClass('text-ink-secondary')

    rerender(<Button variant="secondary">Continuar</Button>)
    expect(screen.getByRole('button')).toHaveClass('bg-ink')

    rerender(<Button variant="outline">Volver</Button>)
    expect(screen.getByRole('button')).toHaveClass('border-line-strong')

    rerender(<Button variant="default">Primario</Button>)
    expect(screen.getByRole('button')).toHaveClass('bg-brand')
  })

  it('keeps a 44px minimum touch target across sizes', () => {
    const { rerender } = render(<Button size="sm">Pequeño</Button>)
    expect(screen.getByRole('button')).toHaveClass('min-h-11')

    rerender(<Button size="md">Mediano</Button>)
    expect(screen.getByRole('button')).toHaveClass('min-h-11')

    rerender(<Button size="lg">Grande</Button>)
    expect(screen.getByRole('button')).toHaveClass('min-h-12')

    rerender(
      <Button size="icon" aria-label="Cerrar">
        ×
      </Button>,
    )
    expect(screen.getByRole('button')).toHaveClass('size-11')
  })
})
