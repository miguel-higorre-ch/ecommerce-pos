import type { MessageKey } from '@/lib/i18n'
import type { CashMovementType, CashSessionStatus } from './types'

export const MOVEMENT_LABEL: Record<CashMovementType, MessageKey> = {
  IN: 'cash.movement.IN',
  OUT: 'cash.movement.OUT',
  SALE: 'cash.movement.SALE',
  REFUND: 'cash.movement.REFUND',
}

export const SESSION_STATUS_LABEL: Record<CashSessionStatus, MessageKey> = {
  OPEN: 'cash.status.OPEN',
  CLOSED: 'cash.status.CLOSED',
}
