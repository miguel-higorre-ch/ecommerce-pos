import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export interface EmptyStateProps {
  title: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizeClasses = {
  sm: 'py-6',
  md: 'py-10',
  lg: 'py-16',
} as const

const iconSizeClasses = {
  sm: 'size-9',
  md: 'size-12',
  lg: 'size-14',
} as const

export function EmptyState({
  title,
  description,
  icon,
  action,
  size = 'md',
  className,
}: EmptyStateProps) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col items-center justify-center text-center',
        sizeClasses[size],
        className,
      )}
    >
      {icon ? (
        <div
          className={cn(
            'mb-3 flex items-center justify-center rounded-full bg-surface-muted text-ink-secondary',
            iconSizeClasses[size],
          )}
          aria-hidden="true"
        >
          {icon}
        </div>
      ) : null}
      <p className={cn('font-semibold text-ink', size === 'sm' ? 'text-base' : 'text-md')}>
        {title}
      </p>
      {description ? (
        <p className="mt-1 max-w-sm text-sm text-ink-secondary">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
