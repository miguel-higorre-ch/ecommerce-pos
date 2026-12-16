import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface FilterBarProps {
  /** Left side content - typically search input and filters */
  children: ReactNode
  /** Right side content - typically action buttons */
  actions?: ReactNode
  /** Additional className for the container */
  className?: string
}

/**
 * Unified FilterBar component for consistent filter/search bars across all list pages.
 * Standardizes the pattern used in CustomersPage, SuppliersPage, PurchasesPage,
 * ProductsPage, InventoryPage, SalesPage, ReportsPage, and DashboardPage.
 */
export function FilterBar({ children, actions, className }: FilterBarProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 border-b border-line px-3.5 py-3',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3 min-w-0">{children}</div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

interface SearchInputProps {
  /** Placeholder text */
  placeholder?: string
  /** Current search value */
  value: string
  /** Change handler */
  onChange: (value: string) => void
  /** Input name for accessibility */
  name?: string
  /** Additional className */
  className?: string
  /** Search icon to display (defaults to searchIcon from assets) */
  icon?: ReactNode
}

/**
 * Standardized search input with icon for filter bars.
 */
export function SearchInput({
  placeholder,
  value,
  onChange,
  name = 'search',
  className,
  icon,
}: SearchInputProps) {
  return (
    <div className={cn('relative flex items-center sm:w-[240px]', className)}>
      {icon && (
        <span className="pointer-events-none absolute left-2.5 size-[15px] text-ink-tertiary">
          {icon}
        </span>
      )}
      <input
        type="search"
        name={name}
        className={cn(
          'h-[34px] w-full rounded-[6px] bg-canvas pl-8 text-[12px]',
          icon ? 'pl-8' : 'pl-3',
        )}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

interface FilterSelectProps<T extends string> {
  /** Label for the select */
  label?: string
  /** Current selected value */
  value: T
  /** Change handler */
  onChange: (value: T) => void
  /** Options array */
  options: Array<{ value: T; label: string }>
  /** Additional className */
  className?: string
  /** Placeholder for empty state */
  placeholder?: string
}

/**
 * Standardized filter select for filter bars.
 */
export function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  options,
  className,
  placeholder,
}: FilterSelectProps<T>) {
  return (
    <div className={cn('flex min-w-0 items-center gap-1.5', className)}>
      {label && (
        <label
          htmlFor={label.toLowerCase().replace(/\s+/g, '-')}
          className="text-[12px] font-medium text-ink-tertiary"
        >
          {label}
        </label>
      )}
      <select
        id={label?.toLowerCase().replace(/\s+/g, '-')}
        className="h-[34px] w-full min-w-0 truncate rounded-[6px] bg-canvas border border-line-control px-2.5 py-1.5 text-[12px] focus:outline-none focus:ring-1 focus:ring-brand"
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  )
}

interface CheckboxFilterProps {
  /** Label text */
  label: string
  /** Current checked state */
  checked: boolean
  /** Change handler */
  onChange: (checked: boolean) => void
  /** Additional className */
  className?: string
}

/**
 * Standardized checkbox filter for filter bars.
 */
export function CheckboxFilter({ label, checked, onChange, className }: CheckboxFilterProps) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-2 text-[12px] font-medium text-ink-tertiary',
        className,
      )}
    >
      <input
        type="checkbox"
        className="size-4 rounded border-line-control accent-brand"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  )
}
