import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '../lib/cn'
import { Spinner } from './icons'

const buttonVariants = cva(
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-brand-ink hover:bg-brand-hover active:bg-brand-active',
        default: 'bg-brand text-brand-ink hover:bg-brand-hover active:bg-brand-active',
        secondary: 'bg-ink text-white hover:bg-neutral-800 active:bg-neutral-950',
        outline:
          'border border-line-strong bg-surface text-ink hover:bg-surface-subtle active:bg-surface-muted',
        ghost: 'text-ink-secondary hover:bg-surface-muted hover:text-ink',
        danger: 'bg-danger-bg text-danger-text hover:bg-danger-bg-alt active:bg-danger-border',
        link: 'min-h-0 rounded-none px-0 text-accent-text underline-offset-4 hover:underline',
      },
      size: {
        sm: 'min-h-11 px-3 text-xs',
        md: 'min-h-11 px-4 text-sm',
        lg: 'min-h-12 px-6 text-md',
        icon: 'size-11 min-h-11 min-w-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
)

export interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  loading?: boolean
}

export function Button({
  className,
  variant,
  size,
  loading = false,
  disabled,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? <Spinner className="size-4" /> : null}
      {children}
    </button>
  )
}

export { buttonVariants }
