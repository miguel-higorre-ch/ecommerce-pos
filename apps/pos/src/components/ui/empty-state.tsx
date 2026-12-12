import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

interface EmptyStateProps {
  /** Main message to display */
  message: string
  /** Optional description/subtitle */
  description?: string
  /** Optional action button */
  action?: {
    label: string
    onClick: () => void
    variant?: 'default' | 'outline' | 'ghost'
    icon?: ReactNode
  }
  /** Optional icon */
  icon?: ReactNode
  /** Size variant */
  size?: 'sm' | 'md' | 'lg'
  /** Additional className */
  className?: string
  /** Whether to center the content */
  centered?: boolean
}

/**
 * Unified EmptyState component for consistent empty states across all pages.
 * Standardizes the pattern used in CustomersPage, SuppliersPage, PurchasesPage,
 * ProductsPage, InventoryPage, SalesPage, ReportsPage, and all detail pages.
 */
export function EmptyState({
  message,
  description,
  action,
  icon,
  size = 'md',
  className,
  centered = true,
}: EmptyStateProps) {
  const sizeClasses = {
    sm: 'py-4',
    md: 'py-6',
    lg: 'py-10',
  }

  const iconSizes = {
    sm: 'size-8',
    md: 'size-12',
    lg: 'size-16',
  }

  return (
    <div
      className={cn(
        'text-center',
        centered && 'mx-auto max-w-md',
        sizeClasses[size],
        className,
      )}
    >
      {icon && (
        <div className={cn('mx-auto mb-3 text-ink-tertiary', iconSizes[size])}>
          {icon}
        </div>
      )}
      <p className={cn('font-medium text-ink', size === 'sm' && 'text-[13px]', size !== 'sm' && 'text-[14px]')}>
        {message}
      </p>
      {description && (
        <p className={cn('mt-1 text-ink-secondary', size === 'sm' && 'text-[12px]', size !== 'sm' && 'text-[13px]')}>
          {description}
        </p>
      )}
      {action && (
        <div className="mt-4">
          <Button
            variant={action.variant ?? 'default'}
            size={size === 'sm' ? 'sm' : 'default'}
            onClick={action.onClick}
          >
            {action.icon && <span className="mr-2">{action.icon}</span>}
            {action.label}
          </Button>
        </div>
      )}
    </div>
  )
}

/**
 * Empty state specifically for tables - renders inside table body
 */
export function TableEmptyState({
  message,
  colSpan,
  className,
}: {
  message: string
  colSpan: number
  className?: string
}) {
  return (
    <tr>
      <td
        colSpan={colSpan}
        className={cn(
          'py-6 text-center text-[13px] text-ink-secondary',
          className,
        )}
      >
        {message}
      </td>
    </tr>
  )
}

/**
 * Empty state for cards - renders inside CardContent
 */
export function CardEmptyState({
  message,
  description,
  action,
  className,
}: {
  message: string
  description?: string
  action?: EmptyStateProps['action']
  className?: string
}) {
  return (
    <div className={cn('text-center py-6', className)}>
      <p className="text-[13px] text-ink-secondary">{message}</p>
      {description && (
        <p className="mt-1 text-[12px] text-ink-tertiary">{description}</p>
      )}
      {action && (
        <div className="mt-4">
          <Button
            variant={action.variant ?? 'outline'}
            size="sm"
            onClick={action.onClick}
          >
            {action.icon && <span className="mr-2">{action.icon}</span>}
            {action.label}
          </Button>
        </div>
      )}
    </div>
  )
}