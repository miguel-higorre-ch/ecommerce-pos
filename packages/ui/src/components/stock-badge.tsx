import { formatQuantity } from '@storeops/shared'
import { Badge } from './badge'

export interface StockBadgeProps {
  quantity: number | null | undefined
  lowThreshold?: number
  showQuantity?: boolean
  className?: string
}

export function StockBadge({
  quantity,
  lowThreshold = 5,
  showQuantity = false,
  className,
}: StockBadgeProps) {
  const isOut = quantity === null || quantity === undefined || quantity <= 0
  const isLow = !isOut && quantity <= lowThreshold

  const variant = isOut ? 'danger' : isLow ? 'warning' : 'success'
  const baseLabel = isOut ? 'Agotado' : isLow ? 'Pocas unidades' : 'Disponible'
  const label = showQuantity && !isOut ? `${baseLabel} (${formatQuantity(quantity)})` : baseLabel

  return (
    <Badge variant={variant} dot className={className}>
      {label}
    </Badge>
  )
}
