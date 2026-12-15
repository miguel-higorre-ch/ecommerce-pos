import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { QuantityStepper } from './quantity-stepper'

function StepperHarness({
  initial = 1,
  min = 1,
  max = 10,
}: {
  initial?: number
  min?: number
  max?: number
}) {
  const [value, setValue] = useState(initial)
  return <QuantityStepper value={value} onChange={setValue} min={min} max={max} />
}

describe('QuantityStepper', () => {
  it('increments and decrements the quantity', async () => {
    const user = userEvent.setup()
    render(<StepperHarness />)

    await user.click(screen.getByRole('button', { name: 'Aumentar cantidad' }))
    expect(screen.getByRole('textbox', { name: 'cantidad' })).toHaveValue('2')

    await user.click(screen.getByRole('button', { name: 'Disminuir cantidad' }))
    expect(screen.getByRole('textbox', { name: 'cantidad' })).toHaveValue('1')
  })

  it('disables the buttons at the min and max boundaries', async () => {
    const user = userEvent.setup()
    render(<StepperHarness initial={10} min={1} max={10} />)

    expect(screen.getByRole('button', { name: 'Disminuir cantidad' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Aumentar cantidad' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Disminuir cantidad' }))
    expect(screen.getByRole('textbox', { name: 'cantidad' })).toHaveValue('9')
  })

  it('commits typed values on blur and clamps them to the limits', async () => {
    const user = userEvent.setup()
    render(<StepperHarness min={1} max={5} />)

    const input = screen.getByRole('textbox', { name: 'cantidad' })
    await user.clear(input)
    await user.type(input, '99')
    await user.tab()

    expect(input).toHaveValue('5')
  })

  it('resets invalid input on blur', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<QuantityStepper value={2} onChange={onChange} />)

    const input = screen.getByRole('textbox', { name: 'cantidad' })
    await user.clear(input)
    await user.tab()

    expect(input).toHaveValue('2')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('disables all controls and exposes an accessible group label', () => {
    render(<QuantityStepper value={1} onChange={vi.fn()} disabled label="Unidades de cable" />)

    const group = screen.getByRole('group', { name: 'Unidades de cable' })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Unidades de cable' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Aumentar Unidades de cable' })).toBeDisabled()
  })
})
