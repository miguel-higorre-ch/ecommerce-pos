import { formatCurrency } from '@storeops/shared'
import type { PaymentMethod } from '@/features/reports/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const METHOD_COLORS: Record<PaymentMethod, string> = {
  CASH: 'var(--color-success)',
  QR: 'var(--color-info)',
  CARD: 'var(--color-warning)',
  TRANSFER: 'var(--color-ink-subtle)',
}

export function PaymentMethodsChart({
  title,
  subtitle,
  amounts,
  labels,
  currency,
  emptyText,
}: {
  title: string
  subtitle: string
  amounts: Record<PaymentMethod, number>
  labels: Record<PaymentMethod, string>
  currency: string
  emptyText: string
}) {
  const entries = (Object.keys(amounts) as PaymentMethod[])
    .filter((method) => amounts[method] > 0)
    .map((method) => ({
      method,
      label: labels[method],
      value: amounts[method],
      color: METHOD_COLORS[method],
    }))
    .sort((a, b) => b.value - a.value)
  const total = entries.reduce((sum, entry) => sum + entry.value, 0)
  let cursor = 0
  const gradient = entries
    .map((entry) => {
      const start = cursor
      cursor += (entry.value / total) * 100
      return `${entry.color} ${start}% ${cursor}%`
    })
    .join(', ')

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>{title}</CardTitle>
        <p className="text-[12px] text-ink-secondary">{subtitle}</p>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="py-8 text-center text-[12px] text-ink-secondary">{emptyText}</p>
        ) : (
          <div className="flex min-h-[176px] flex-col items-center justify-center gap-6 sm:flex-row sm:justify-start">
            <div
              className="relative size-36 shrink-0 rounded-full"
              role="img"
              aria-label={`Distribución de cobros por método: ${entries.map((entry) => `${entry.label} ${formatCurrency(entry.value, currency)}`).join(', ')}`}
              style={{ background: `conic-gradient(${gradient})` }}
            >
              <div className="absolute inset-[25%] flex flex-col items-center justify-center rounded-full bg-surface text-center">
                <span className="text-[10px] text-ink-secondary">Total</span>
                <span className="font-numeric text-xs font-bold text-ink">
                  {formatCurrency(total, currency)}
                </span>
              </div>
            </div>
            <ul className="w-full max-w-sm space-y-3" aria-label="Montos por método de pago">
              {entries.map((entry) => (
                <li key={entry.method} className="flex items-center justify-between gap-3 text-xs">
                  <span className="flex min-w-0 items-center gap-2 text-ink-secondary">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: entry.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{entry.label}</span>
                  </span>
                  <span className="font-numeric shrink-0 font-semibold text-ink">
                    {formatCurrency(entry.value, currency)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
