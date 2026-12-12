import { cn } from '@/lib/utils'

interface TabBarItem {
  id: string
  label: string
  /** Whether the tab is disabled */
  disabled?: boolean
  /** Optional badge/count to show next to label */
  badge?: string | number
}

interface TabBarProps {
  /** Tabs to render */
  items: TabBarItem[]
  /** Currently active tab ID */
  activeId: string
  /** Callback when tab changes */
  onChange: (id: string) => void
  /** Layout variant */
  variant?: 'default' | 'pills' | 'underline'
  /** Size variant */
  size?: 'sm' | 'md'
  /** Additional className */
  className?: string
  /** Aria label for the tablist */
  ariaLabel?: string
}

/**
 * Unified tab bar component for consistent tab navigation across pages.
 * Supports multiple visual variants for different contexts.
 */
export function TabBar({
  items,
  activeId,
  onChange,
  variant = 'default',
  size = 'md',
  className,
  ariaLabel,
}: TabBarProps) {
  const baseStyles = 'font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2'

  const variantStyles = {
    default: cn(
      baseStyles,
      'rounded-[7px] px-3 py-1.5 text-[12px]',
      'bg-surface-subtle text-ink-tertiary hover:bg-surface-muted hover:text-ink',
      'data-[state=active]:bg-ink data-[state=active]:text-white',
    ),
    pills: cn(
      baseStyles,
      'rounded-full px-3 py-1.5 text-[12px]',
      'bg-surface-subtle text-ink-tertiary hover:bg-surface-muted hover:text-ink',
      'data-[state=active]:bg-brand data-[state=active]:text-white',
    ),
    underline: cn(
      baseStyles,
      'rounded-none px-2 py-2 text-[13px] border-b-2 -mb-px',
      'bg-transparent text-ink-tertiary hover:text-ink',
      'data-[state=active]:border-brand data-[state=active]:text-ink',
    ),
  }

  const sizeStyles = {
    sm: 'px-2.5 py-1 text-[11px]',
    md: 'px-3 py-1.5 text-[12px]',
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn('flex flex-wrap items-center gap-1.5', className)}
    >
      {items.map((item) => {
        const selected = item.id === activeId
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-disabled={item.disabled}
            onClick={() => !item.disabled && onChange(item.id)}
            disabled={item.disabled}
            className={cn(
              variantStyles[variant],
              sizeStyles[size],
              item.disabled && 'opacity-50 cursor-not-allowed',
            )}
            data-state={selected ? 'active' : 'inactive'}
          >
            <span className="flex items-center gap-1.5">
              {item.label}
              {item.badge != null && (
                <span
                  className={cn(
                    'rounded-full px-1.5 text-[10px] font-medium',
                    selected ? 'bg-white/20 text-white' : 'bg-line text-ink-secondary',
                  )}
                >
                  {item.badge}
                </span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * Predefined tab configurations for common patterns
 */
export const TabBarPresets = {
  /** Reports tabs with icon badges */
  reports: (items: Array<{ id: string; label: string; count?: number }>) =>
    items.map((item) => ({
      id: item.id,
      label: item.label,
      badge: item.count,
    })),
}