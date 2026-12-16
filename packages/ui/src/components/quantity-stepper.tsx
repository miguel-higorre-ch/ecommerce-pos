import { useEffect, useState } from 'react'
import { cn } from '../lib/cn'
import { MinusIcon, PlusIcon } from './icons'

export interface QuantityStepperProps {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  allowDecimal?: boolean
  label?: string
  className?: string
}

function roundToStep(value: number, step: number): number {
  const decimals = (String(step).split('.')[1] ?? '').length
  return Number(value.toFixed(decimals))
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  step = 1,
  disabled = false,
  allowDecimal = false,
  label = 'cantidad',
  className,
}: QuantityStepperProps) {
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  const clamp = (next: number) => {
    const upperBounded = max === undefined ? next : Math.min(next, max)
    return roundToStep(Math.max(min, upperBounded), step)
  }

  const commitValue = (next: number) => {
    const clamped = clamp(next)
    if (clamped !== value) onChange(clamped)
    return clamped
  }

  const handleDecrease = () => commitValue(value - step)
  const handleIncrease = () => commitValue(value + step)

  const commitDraft = () => {
    const normalized = draft.replace(',', '.').trim()
    const parsed = Number(normalized)
    if (normalized === '' || !Number.isFinite(parsed)) {
      setDraft(String(value))
      return
    }
    const clamped = commitValue(parsed)
    setDraft(String(clamped))
  }

  const atMin = value <= min
  const atMax = max !== undefined && value >= max

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex items-center overflow-hidden rounded-md border border-line-strong bg-surface',
        disabled && 'opacity-50',
        className,
      )}
    >
      <button
        type="button"
        onClick={handleDecrease}
        disabled={disabled || atMin}
        aria-label={`Disminuir ${label}`}
        className="inline-flex size-11 cursor-pointer items-center justify-center text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus/40 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
      >
        <MinusIcon />
      </button>
      <input
        type="text"
        inputMode={allowDecimal ? 'decimal' : 'numeric'}
        aria-label={label}
        value={draft}
        disabled={disabled}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commitDraft}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape') {
            setDraft(String(value))
            event.currentTarget.blur()
          }
        }}
        className="h-11 w-12 border-x border-line bg-transparent text-center text-sm font-semibold text-ink font-numeric focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus/40 disabled:cursor-not-allowed"
      />
      <button
        type="button"
        onClick={handleIncrease}
        disabled={disabled || atMax}
        aria-label={`Aumentar ${label}`}
        className="inline-flex size-11 cursor-pointer items-center justify-center text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus/40 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
      >
        <PlusIcon />
      </button>
    </div>
  )
}
