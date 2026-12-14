import { useMutation } from '@tanstack/react-query'
import { createOrderRequest } from './api'
import type { CreateOrderPayload, CreateOrderResult } from './models'

export interface CreateOrderVariables {
  payload: CreateOrderPayload
  idempotencyKey: string
}

export function useCreateOrder() {
  return useMutation<CreateOrderResult, Error, CreateOrderVariables>({
    mutationFn: ({ payload, idempotencyKey }) => createOrderRequest(payload, idempotencyKey),
    retry: false,
  })
}
