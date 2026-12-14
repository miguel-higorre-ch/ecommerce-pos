import type { CheckoutFormValues, CreateOrderResult } from '@storeops/validation'
import type { CartItem } from '../../lib/cart'

export type { CreateOrderResult }

export interface CreateOrderItemPayload {
  product_id: string
  quantity: number
}

export interface CreateOrderPayload {
  customer_name: string
  customer_phone: string
  customer_email?: string
  delivery_method: 'pickup' | 'delivery'
  delivery_address?: string
  doc_type?: string
  doc_number?: string
  legal_name?: string
  payment_method: string
  captcha_token: string
  items: CreateOrderItemPayload[]
}

export function buildCreateOrderPayload(
  values: CheckoutFormValues,
  items: CartItem[],
): CreateOrderPayload {
  return {
    customer_name: values.customer_name,
    customer_phone: values.customer_phone,
    customer_email: values.customer_email || undefined,
    delivery_method: values.delivery_method,
    delivery_address:
      values.delivery_method === 'delivery' ? values.delivery_address || undefined : undefined,
    doc_type: values.doc_type || undefined,
    doc_number: values.doc_number || undefined,
    legal_name: values.legal_name || undefined,
    payment_method: values.payment_method,
    captcha_token: values.captcha_token,
    items: items.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
    })),
  }
}
