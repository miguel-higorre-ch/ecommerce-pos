import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Drawer, Modal } from './dialog'

function ModalHarness() {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Agregar al carrito"
        description="Confirma la cantidad."
        footer={<button type="button">Confirmar</button>}
      >
        <button type="button">Contenido</button>
      </Modal>
    </div>
  )
}

describe('Modal', () => {
  it('renders nothing while closed', () => {
    render(<Modal open={false} onOpenChange={vi.fn()} title="Título" />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens with an accessible name, description and focus', async () => {
    const user = userEvent.setup()
    render(<ModalHarness />)

    await user.click(screen.getByRole('button', { name: 'Abrir' }))

    const dialog = screen.getByRole('dialog', { name: 'Agregar al carrito' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription('Confirma la cantidad.')
    expect(dialog).toHaveFocus()
    expect(document.body.style.overflow).toBe('hidden')
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeInTheDocument()
  })

  it('closes on Escape, restores focus and unlocks scrolling', async () => {
    const user = userEvent.setup()
    render(<ModalHarness />)

    const trigger = screen.getByRole('button', { name: 'Abrir' })
    await user.click(trigger)
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(document.body.style.overflow).toBe('')
  })

  it('traps Shift+Tab inside the dialog', async () => {
    const user = userEvent.setup()
    render(<ModalHarness />)

    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveFocus()

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(screen.getByRole('button', { name: 'Confirmar' })).toHaveFocus()
  })

  it('closes from the close button and the backdrop, but not from the panel', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <Modal open onOpenChange={onOpenChange} title="Título">
        <p>Contenido</p>
      </Modal>,
    )

    fireEvent.mouseDown(screen.getByText('Contenido'))
    expect(onOpenChange).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)

    onOpenChange.mockClear()
    const dialog = screen.getByRole('dialog')
    fireEvent.mouseDown(dialog.parentElement as HTMLElement)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('can disable closing on backdrop click', () => {
    const onOpenChange = vi.fn()
    render(
      <Modal open onOpenChange={onOpenChange} title="Título" closeOnBackdrop={false}>
        <p>Contenido</p>
      </Modal>,
    )

    const dialog = screen.getByRole('dialog')
    fireEvent.mouseDown(dialog.parentElement as HTMLElement)
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})

describe('Drawer', () => {
  it('renders a side sheet with its own close label', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <Drawer
        open
        onOpenChange={onOpenChange}
        title="Filtros"
        side="left"
        closeLabel="Cerrar filtros"
      >
        <p>Opciones</p>
      </Drawer>,
    )

    const dialog = screen.getByRole('dialog', { name: 'Filtros' })
    expect(dialog).toHaveClass('animate-slide-in-left')

    await user.click(screen.getByRole('button', { name: 'Cerrar filtros' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
