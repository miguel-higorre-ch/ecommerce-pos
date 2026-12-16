import { formatCurrency, formatDate } from '@storeops/shared'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export interface DailySalesPoint {
  date: string
  total: number
  count: number
}

function dateAtBoliviaNoon(ymd: string): Date {
  const [year, month, day] = ymd.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day, 12))
}

export function DailySalesChart({
  title,
  subtitle,
  points,
  currency,
  emptyText,
}: {
  title: string
  subtitle: string
  points: DailySalesPoint[]
  currency: string
  emptyText: string
}) {
  const total = points.reduce((sum, point) => sum + point.total, 0)

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>{title}</CardTitle>
        <p className="text-[12px] text-ink-secondary">{subtitle}</p>
      </CardHeader>
      <CardContent>
        {points.length === 0 ? (
          <p className="py-8 text-center text-[12px] text-ink-secondary">{emptyText}</p>
        ) : points.length === 1 ? (
          <div className="flex min-h-[176px] flex-col justify-center rounded-lg bg-surface-subtle px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
              {formatDate(dateAtBoliviaNoon(points[0].date))}
            </p>
            <p className="mt-2 font-numeric text-3xl font-bold tracking-tight text-ink">
              {formatCurrency(points[0].total, currency)}
            </p>
            <p className="mt-1 text-sm text-ink-secondary">
              {points[0].count} {points[0].count === 1 ? 'venta registrada' : 'ventas registradas'}
            </p>
          </div>
        ) : (
          <div
            className="space-y-2"
            role="img"
            aria-label={`Tendencia de ventas: ${points.length} días, ${formatCurrency(total, currency)} en total`}
          >
            <svg
              viewBox="0 0 720 220"
              className="h-48 w-full overflow-visible"
              preserveAspectRatio="none"
            >
              {[0, 1, 2, 3].map((row) => {
                const y = 20 + row * 50
                return (
                  <line
                    key={row}
                    x1="38"
                    x2="708"
                    y1={y}
                    y2={y}
                    stroke="var(--color-line)"
                    strokeDasharray="3 5"
                  />
                )
              })}
              {(() => {
                const max = Math.max(...points.map((point) => point.total), 1)
                const coords = points.map((point, index) => ({
                  x: 42 + (index / (points.length - 1)) * 660,
                  y: 184 - (point.total / max) * 150,
                }))
                const line = coords
                  .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
                  .join(' ')
                const area = `${line} L ${coords[coords.length - 1].x} 190 L ${coords[0].x} 190 Z`
                return (
                  <>
                    <path d={area} fill="var(--color-success-bg)" />
                    <path
                      d={line}
                      fill="none"
                      stroke="var(--color-success)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {coords.map((point, index) => (
                      <g key={points[index].date}>
                        <circle
                          cx={point.x}
                          cy={point.y}
                          r="5"
                          fill="var(--color-success)"
                          stroke="white"
                          strokeWidth="2"
                        />
                        <title>{`${formatDate(dateAtBoliviaNoon(points[index].date))}: ${formatCurrency(points[index].total, currency)} · ${points[index].count} ventas`}</title>
                      </g>
                    ))}
                    {coords.map((point, index) => {
                      const step = Math.ceil(points.length / 5)
                      if (index % step !== 0 && index !== points.length - 1) return null
                      return (
                        <text
                          key={`label-${points[index].date}`}
                          x={point.x}
                          y="211"
                          textAnchor="middle"
                          className="fill-ink-secondary"
                          fontSize="10"
                        >
                          {formatDate(dateAtBoliviaNoon(points[index].date))}
                        </text>
                      )
                    })}
                  </>
                )
              })()}
            </svg>
            <div className="flex items-center justify-between border-t border-line pt-3 text-xs text-ink-secondary">
              <span>{points.length} días con ventas</span>
              <span className="font-numeric font-semibold text-ink">
                {formatCurrency(total, currency)}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
