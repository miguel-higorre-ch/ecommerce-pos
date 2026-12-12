import type { MessageKey } from '@/lib/i18n'
import type { PurchaseStatus } from './types'

export const PURCHASE_STATUS_LABEL: Record<PurchaseStatus, MessageKey> = {
  DRAFT: 'purchases.status.DRAFT',
  SUBMITTED: 'purchases.status.SUBMITTED',
  PARTIAL: 'purchases.status.PARTIAL',
  RECEIVED: 'purchases.status.RECEIVED',
  CANCELLED: 'purchases.status.CANCELLED',
}

export const PURCHASE_STATUS_BADGE: Record<
  PurchaseStatus,
  'neutral' | 'accent' | 'warning' | 'success' | 'danger'
> = {
  DRAFT: 'neutral',
  SUBMITTED: 'accent',
  PARTIAL: 'warning',
  RECEIVED: 'success',
  CANCELLED: 'danger',
}

export const PURCHASE_STATUS_CLASS: Record<PurchaseStatus, string> = {
  DRAFT: 'bg-surface-muted text-ink-tertiary',
  SUBMITTED: 'bg-surface-chip text-ink',
  PARTIAL: 'bg-accent-tint text-accent-text',
  RECEIVED: 'bg-success-bg text-success-text',
  CANCELLED: 'bg-danger-bg text-danger-text',
}
