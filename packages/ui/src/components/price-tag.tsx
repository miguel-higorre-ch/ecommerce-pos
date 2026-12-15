import { formatCurrency } from '@storeops/shared'
import { cn } from '../lib/cn'

export interface PriceTagProps {
  amount: number
  currency?: string
  size?: 'sm' | 'md' | 'lg'
  unit?: string
  compareAt?: number
  className?: string
}

const sizeClasses = {
  sm: 'text-md',
  md: 'text-xl',
  lg: 'text-3xl',
} as const

export function PriceTag({
  amount,
  currency,
  size = 'md',
  unit,
  compareAt,
  className,
}: PriceTagProps) {
  const showCompareAt = compareAt !== undefined && compareAt > amount

  return (
    <div className={cn('flex flex-wrap items-baseline gap-x-2 gap-y-0.5', className)}>
      <span className={cn('font-semibold tracking-tight text-ink font-numeric', sizeClasses[size])}>
        {formatCurrency(amount, currency)}
      </span>
      {showCompareAt ? (
        <span className="text-sm text-ink-subtle line-through font-numeric">
          {formatCurrency(compareAt, currency)}
        </span>
      ) : null}
      {unit ? <span className="text-xs text-ink-secondary">/ {unit}</span> : null}
    </div>
  )
}
