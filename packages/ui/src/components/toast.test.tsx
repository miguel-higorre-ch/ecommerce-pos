import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider, useToast } from './toast'

function Trigger() {
  const { toast } = useToast()
  return (
    <div>
      <button onClick={() => toast({ title: 'Producto agregado', variant: 'success' })}>
        Agregar
      </button>
      <button onClick={() => toast({ title: 'Error de red', variant: 'error', duration: 0 })}>
        Fallar
      </button>
      <button onClick={() => toast({ title: 'Se cierra solo', duration: 1000 })}>Temporal</button>
    </div>
  )
}

afterEach(() => {
  vi.useRealTimers()
})

describe('Toast', () => {
  it('shows a toast and closes it with the dismiss button', () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Agregar' }))
    expect(screen.getByRole('status')).toHaveTextContent('Producto agregado')

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar notificación' }))
    expect(screen.queryByText('Producto agregado')).not.toBeInTheDocument()
  })

  it('uses an alert role for errors', () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Fallar' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Error de red')
  })

  it('auto-dismisses after the configured duration', () => {
    vi.useFakeTimers()
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Temporal' }))
    expect(screen.getByText('Se cierra solo')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(999)
    })
    expect(screen.getByText('Se cierra solo')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(screen.queryByText('Se cierra solo')).not.toBeInTheDocument()
  })
})
