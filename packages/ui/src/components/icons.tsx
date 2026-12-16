import type { SVGProps } from 'react'
import { cn } from '../lib/cn'

type IconProps = SVGProps<SVGSVGElement>

function baseProps({ className, ...props }: IconProps) {
  return {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    className: cn('shrink-0', className),
    ...props,
  }
}

export function Spinner({ className, ...props }: IconProps) {
  return (
    <svg {...baseProps({ className: cn('animate-spin', className), ...props })} strokeWidth={2.5}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )
}

export function XIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)} className={cn('size-5 shrink-0', props.className)}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)} className={cn('size-4 shrink-0', props.className)}>
      <path d="m15 18-6-6 6-6" />
    </svg>
  )
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)} className={cn('size-4 shrink-0', props.className)}>
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

export function MinusIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)} className={cn('size-4 shrink-0', props.className)}>
      <path d="M5 12h14" />
    </svg>
  )
}

export function PlusIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)} className={cn('size-4 shrink-0', props.className)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}
