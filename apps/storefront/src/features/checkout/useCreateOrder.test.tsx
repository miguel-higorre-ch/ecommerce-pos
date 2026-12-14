import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateOrderPayload } from './models'
import { useCreateOrder } from './useCreateOrder'

const apiMock = vi.hoisted(() => ({
  createOrderRequest: vi.fn(),
}))

vi.mock('./api', () => apiMock)

const payload: CreateOrderPayload = {
  customer_name: 'Ana Pérez',
  customer_phone: '71234567',
  delivery_method: 'pickup',
  payment_method: 'manual_qr',
  captcha_token: 'captcha-token',
  items: [{ product_id: 'prod-1', quantity: 1 }],
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })

  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

describe('useCreateOrder', () => {
  beforeEach(() => {
    apiMock.createOrderRequest.mockReset()
  })

  it('sends the payload and the provided idempotency key to the RPC', async () => {
    const result = {
      order_number: 1001,
      public_token: '11111111-1111-4111-8111-111111111111',
      total: 45.5,
      expires_at: null,
    }
    apiMock.createOrderRequest.mockResolvedValue(result)

    const { result: hook } = renderHook(() => useCreateOrder(), {
      wrapper: createWrapper(),
    })

    let returned: Awaited<ReturnType<typeof hook.current.mutateAsync>> | undefined
    await act(async () => {
      returned = await hook.current.mutateAsync({ payload, idempotencyKey: 'key-1' })
    })

    expect(apiMock.createOrderRequest).toHaveBeenCalledTimes(1)
    expect(apiMock.createOrderRequest).toHaveBeenCalledWith(payload, 'key-1')
    expect(returned).toEqual(result)
  })

  it('does not retry automatically after a failure', async () => {
    apiMock.createOrderRequest.mockRejectedValue(new Error('network timeout'))

    const { result: hook } = renderHook(() => useCreateOrder(), {
      wrapper: createWrapper(),
    })

    await act(async () => {
      await expect(hook.current.mutateAsync({ payload, idempotencyKey: 'key-1' })).rejects.toThrow(
        'network timeout',
      )
    })

    expect(apiMock.createOrderRequest).toHaveBeenCalledTimes(1)
  })
})
