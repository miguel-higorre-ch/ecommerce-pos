import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface KpiCardProps {
  label: string
  value: ReactNode
  caption?: string
  iconSrc?: string
  tone?: 'default' | 'alert'
  className?: string
}

/** Metric summary card with monospace numeric readout and optional alert emphasis. */
export function KpiCard({
  label,
  value,
  caption,
  iconSrc,
  tone = 'default',
  className,
}: KpiCardProps) {
  const isAlert = tone === 'alert'

  return (
    <div
      className={cn(
        'flex flex-col gap-[7px] rounded-[9px] border px-[13px] py-[12px]',
        isAlert
          ? 'border-accent-border-alert bg-surface-alert-card'
          : 'border-line bg-surface',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-semibold text-ink-tertiary">{label}</p>
        {iconSrc ? (
          <div
            className={cn(
              'flex size-[28px] shrink-0 items-center justify-center rounded-[7px]',
              isAlert ? 'bg-accent-tint' : 'bg-surface-chip',
            )}
          >
            <img alt="" className="size-[16px]" src={iconSrc} />
          </div>
        ) : null}
      </div>
      <p
        className={cn(
          'font-numeric text-[24px] font-semibold leading-tight tracking-[-0.02em]',
          isAlert ? 'text-accent-text' : 'text-ink',
        )}
      >
        {value}
      </p>
      {caption ? <p className="text-[11px] text-ink-secondary">{caption}</p> : null}
    </div>
  )
}
