import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { FormField, Input, Label, Select, Textarea } from './form'

describe('Form controls', () => {
  it('renders input, select and textarea with their base classes', () => {
    render(
      <div>
        <Label htmlFor="name">Nombre</Label>
        <Input id="name" placeholder="Tu nombre" />
        <Select aria-label="Categoría" defaultValue="tools">
          <option value="tools">Herramientas</option>
        </Select>
        <Textarea aria-label="Notas" />
      </div>,
    )

    expect(screen.getByLabelText('Nombre')).toHaveClass('min-h-11')
    expect(screen.getByPlaceholderText('Tu nombre')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Categoría' })).toHaveValue('tools')
    expect(screen.getByRole('textbox', { name: 'Notas' })).toHaveClass('min-h-24')
  })

  it('wires label, hint, error and required state through FormField', async () => {
    const user = userEvent.setup()
    render(
      <FormField
        label="Correo electrónico"
        hint="Lo usamos para avisarte del pedido."
        error="Ingresa un correo válido."
        required
      >
        <Input />
      </FormField>,
    )

    const input = screen.getByLabelText(/Correo electrónico/)
    const describedBy = input.getAttribute('aria-describedby') ?? ''

    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toBeRequired()
    expect(describedBy.split(' ')).toHaveLength(2)
    expect(document.getElementById(describedBy.split(' ')[0])).toHaveTextContent(
      'Lo usamos para avisarte del pedido.',
    )
    expect(document.getElementById(describedBy.split(' ')[1])).toHaveTextContent(
      'Ingresa un correo válido.',
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Ingresa un correo válido.')

    await user.type(input, 'cliente@ferreteria.bo')
    expect(input).toHaveValue('cliente@ferreteria.bo')
  })
})
