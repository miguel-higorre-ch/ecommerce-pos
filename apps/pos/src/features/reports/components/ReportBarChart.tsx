import { formatCurrency } from '@storeops/shared'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export interface BarDatum {
  label: string
  value: number
  secondaryLabel?: string
  tone?: 'brand' | 'ink' | 'success' | 'danger'
}

export interface ReportBarChartProps {
  title: string
  subtitle?: string
  items: BarDatum[]
  currency?: string
  formatValue?: (value: number) => string
  emptyText?: string
  className?: string
}

const TONE_CLASS: Record<NonNullable<BarDatum['tone']>, string> = {
  brand: 'bg-brand',
  ink: 'bg-ink',
  success: 'bg-success-dot',
  danger: 'bg-danger-text',
}

/** Lightweight horizontal bar breakdown matching Ferro Norte visual tokens. */
export function ReportBarChart({
  title,
  subtitle,
  items,
  currency = 'BOB',
  formatValue,
  emptyText = 'Sin datos suficientes para graficar.',
  className,
}: ReportBarChartProps) {
  const maxAbs = items.reduce((max, item) => Math.max(max, Math.abs(item.value)), 0)
  const formatter = formatValue ?? ((val: number) => formatCurrency(val, currency))

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle>{title}</CardTitle>
        {subtitle ? <p className="text-[12px] text-ink-secondary">{subtitle}</p> : null}
      </CardHeader>
      <CardContent>
        {items.length === 0 || maxAbs === 0 ? (
          <p className="py-6 text-center text-[12px] text-ink-secondary">{emptyText}</p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const pct = Math.max(2, Math.round((Math.abs(item.value) / maxAbs) * 100))
              const tone = item.value < 0 ? 'danger' : (item.tone ?? 'brand')
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-[12px]">
                    <div className="min-w-0 flex-1 truncate font-medium text-ink">
                      {item.label}
                      {item.secondaryLabel ? (
                        <span className="ml-1.5 text-[11px] font-normal text-ink-secondary">
                          ({item.secondaryLabel})
                        </span>
                      ) : null}
                    </div>
                    <span
                      className={cn(
                        'font-numeric shrink-0 font-semibold',
                        item.value < 0 ? 'text-danger-text' : 'text-ink',
                      )}
                    >
                      {formatter(item.value)}
                    </span>
                  </div>
                  <div className="h-[8px] w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className={cn('h-full rounded-full transition-all', TONE_CLASS[tone])}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
