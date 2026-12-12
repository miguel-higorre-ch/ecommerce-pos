import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ActionButtonProps {
  /** Button label */
  label: string
  /** Click handler or Link destination */
  onClick?: () => void
  href?: string
  /** Button variant */
  variant?: 'default' | 'outline' | 'ghost' | 'danger'
  /** Button size */
  size?: 'sm' | 'icon'
  /** Icon to display */
  icon?: ReactNode
  /** Disabled state */
  disabled?: boolean
  /** Additional className */
  className?: string
}

/**
 * Standardized action button for table rows.
 * Uses ghost variant with sm size by default for consistent table actions.
 */
export function ActionButton({
  label,
  onClick,
  href,
  variant = 'ghost',
  size = 'sm',
  icon,
  disabled,
  className,
}: ActionButtonProps) {
  const content = (
    <Button
      variant={variant}
      size={size}
      onClick={onClick}
      disabled={disabled}
      className={cn('font-medium', className)}
    >
      {icon && <span className={cn('mr-1.5 size-4', size === 'icon' && 'mr-0')}>{icon}</span>}
      {size !== 'icon' && label}
    </Button>
  )

  if (href) {
    return <Link to={href}>{content}</Link>
  }

  return content
}

type CustomAction = {
  label: string
  onClick?: () => void
  href?: string
  variant?: 'default' | 'outline' | 'ghost' | 'danger'
  icon?: ReactNode
  disabled?: boolean
}

interface ActionButtonsProps {
  /** View action */
  view?: { href: string; label?: string; disabled?: boolean }
  /** Edit action */
  edit?: { href: string; label?: string; disabled?: boolean; onClick?: () => void }
  /** Delete action */
  delete?: { onClick: () => void; label?: string; disabled?: boolean }
  /** Custom actions */
  custom?: CustomAction[]
  /** Layout direction */
  layout?: 'horizontal' | 'vertical'
  /** Gap between buttons */
  gap?: number
}

/**
 * Unified ActionButtons component for consistent table row actions.
 * Standardizes the pattern of View/Edit/Delete buttons across all list pages.
 */
export function ActionButtons({
  view,
  edit,
  delete: deleteAction,
  custom = [],
  layout = 'horizontal',
  gap = 2,
}: ActionButtonsProps) {
  const buttons: ReactNode[] = []

  // View button (ghost, sm)
  if (view) {
    buttons.push(
      <ActionButton
        key="view"
        label={view.label ?? 'Ver'}
        href={view.href}
        variant="ghost"
        size="sm"
        disabled={view.disabled}
      />
    )
  }

  // Edit button (outline, sm)
  if (edit) {
    buttons.push(
      <ActionButton
        key="edit"
        label={edit.label ?? 'Editar'}
        href={edit.href}
        onClick={edit.onClick}
        variant="outline"
        size="sm"
        disabled={edit.disabled}
      />
    )
  }

  // Delete button (ghost, sm, danger color)
  if (deleteAction) {
    buttons.push(
      <ActionButton
        key="delete"
        label={deleteAction.label ?? 'Eliminar'}
        onClick={deleteAction.onClick}
        variant="ghost"
        size="sm"
        disabled={deleteAction.disabled}
        className="text-danger-text hover:text-danger hover:bg-danger-tint"
      />
    )
  }

  // Custom actions
  custom.forEach((action, index) => {
    buttons.push(
      <ActionButton
        key={`custom-${index}`}
        label={action.label}
        onClick={action.onClick}
        href={action.href}
        variant={action.variant ?? 'ghost'}
        size="sm"
        icon={action.icon}
        disabled={action.disabled}
      />
    )
  })

  if (buttons.length === 0) return null

  return (
    <div
      className={cn(
        'flex items-center gap-1.5',
        layout === 'vertical' && 'flex-col',
        `gap-${gap}`,
      )}
    >
      {buttons}
    </div>
  )
}

/**
 * Simplified action cell for tables - just renders the buttons right-aligned
 */
export function ActionCell({ children }: { children: ReactNode }) {
  return (
    <td className="px-3 py-2.5 text-right">
      <div className="flex justify-end gap-1.5">{children}</div>
    </td>
  )
}

/**
 * Predefined action button groups for common patterns
 */
export const ActionButtonGroups = {
  /** View only */
  viewOnly: (href: string) => ({
    view: { href },
  }),

  /** View and Edit */
  viewEdit: (viewHref: string, editHref: string) => ({
    view: { href: viewHref },
    edit: { href: editHref },
  }),

  /** View, Edit, Delete */
  full: (viewHref: string, editHref: string, onDelete: () => void) => ({
    view: { href: viewHref },
    edit: { href: editHref },
    delete: { onClick: onDelete },
  }),

  /** View and custom action */
  viewAndAction: (viewHref: string, action: CustomAction) => ({
    view: { href: viewHref },
    custom: [action],
  }),
}