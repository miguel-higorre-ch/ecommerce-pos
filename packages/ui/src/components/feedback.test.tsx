import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './card'
import { EmptyState } from './empty-state'
import { Skeleton, SkeletonText } from './skeleton'

describe('Card', () => {
  it('renders its sections with semantic typography', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Resumen</CardTitle>
          <CardDescription>Tu pedido</CardDescription>
        </CardHeader>
        <CardContent>Contenido</CardContent>
        <CardFooter>Pie</CardFooter>
      </Card>,
    )

    expect(screen.getByRole('heading', { name: 'Resumen' })).toHaveClass('text-md')
    expect(screen.getByText('Tu pedido')).toHaveClass('text-ink-secondary')
    expect(screen.getByText('Contenido')).toBeInTheDocument()
    expect(screen.getByText('Pie')).toBeInTheDocument()
  })
})

describe('Skeleton', () => {
  it('is hidden from assistive technology and animates', () => {
    const { container } = render(
      <div>
        <Skeleton className="h-10 w-20" />
        <SkeletonText lines={4} />
      </div>,
    )

    const skeletons = container.querySelectorAll('.animate-pulse')
    expect(skeletons).toHaveLength(5)
    skeletons.forEach((skeleton) => {
      expect(skeleton.closest('[aria-hidden="true"]')).not.toBeNull()
    })
  })
})

describe('EmptyState', () => {
  it('renders a title, description, icon and action', async () => {
    const onClick = vi.fn()
    const user = userEvent.setup()

    render(
      <EmptyState
        title="No hay productos"
        description="Prueba con otros filtros."
        icon={<span>icono</span>}
        action={<button onClick={onClick}>Limpiar filtros</button>}
      />,
    )

    expect(screen.getByRole('status')).toHaveTextContent('No hay productos')
    expect(screen.getByText('Prueba con otros filtros.')).toBeInTheDocument()
    expect(screen.getByText('icono').parentElement).toHaveAttribute('aria-hidden', 'true')

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
