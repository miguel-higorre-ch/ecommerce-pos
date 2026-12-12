import type { MessageKey } from '@/lib/i18n'
import type { PaymentMethod, SaleChannel, SaleStatus } from './types'

export const PAYMENT_LABEL: Record<PaymentMethod, MessageKey> = {
  CASH: 'sales.method.CASH',
  CARD: 'sales.method.CARD',
  QR: 'sales.method.QR',
  TRANSFER: 'sales.method.TRANSFER',
}

export const SALE_STATUS_LABEL: Record<SaleStatus, MessageKey> = {
  COMPLETED: 'sales.status.COMPLETED',
  VOIDED: 'sales.status.VOIDED',
}

export const SALE_CHANNEL_LABEL: Record<SaleChannel, MessageKey> = {
  POS: 'sales.channel.POS',
  ONLINE: 'sales.channel.ONLINE',
}
