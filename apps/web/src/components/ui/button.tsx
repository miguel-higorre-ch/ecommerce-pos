import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[7px] text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/35 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-48',
  {
    variants: {
      variant: {
        default: 'bg-brand text-brand-ink hover:bg-brand-hover',
        secondary: 'bg-ink text-white hover:bg-ink/90',
        outline: 'border border-line bg-surface text-ink hover:bg-canvas',
        ghost: 'text-ink-tertiary font-medium hover:bg-surface-muted hover:text-ink',
        danger: 'border border-danger-text/20 bg-danger-bg text-danger-text hover:bg-danger-bg-alt',
      },
      size: {
        default: 'h-[38px] px-3.5 py-2',
        sm: 'h-[34px] px-2.5 text-[12px]',
        lg: 'h-[44px] px-5 text-[14px]',
        icon: 'size-[32px] p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
}

export { buttonVariants }
