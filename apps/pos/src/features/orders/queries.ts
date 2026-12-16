import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import {
  cancelOnlineOrder,
  createPaymentProofUrl,
  getOnlineOrder,
  listOnlineOrders,
  markOrderPaidAtStore,
  reviewOrderPayment,
  updateOrderFulfillment,
} from './api'
import type { FulfillmentStatus, OnlineOrdersFilters, StoreCollectionMethod } from './types'

export const onlineOrdersKeys = {
  root: ['orders'] as const,
  list: (filters: OnlineOrdersFilters) => ['orders', 'list', filters] as const,
  detail: (orderId: string) => ['orders', 'detail', orderId] as const,
}

export function useOnlineOrders(filters: OnlineOrdersFilters) {
  return useQuery({
    queryKey: onlineOrdersKeys.list(filters),
    queryFn: () => listOnlineOrders(filters),
  })
}

export function useOnlineOrder(orderId: string | undefined) {
  return useQuery({
    queryKey: onlineOrdersKeys.detail(orderId ?? ''),
    enabled: Boolean(orderId),
    queryFn: async () => {
      if (!orderId) throw new Error('order_id es obligatorio')
      return getOnlineOrder(orderId)
    },
  })
}

export function usePaymentProofUrl(path: string | null) {
  return useQuery({
    queryKey: ['payment-proof-url', path],
    enabled: Boolean(path),
    staleTime: 4 * 60_000,
    gcTime: 5 * 60_000,
    retry: 1,
    queryFn: async () => {
      if (!path) throw new Error('No hay comprobante adjunto.')
      return createPaymentProofUrl(path)
    },
  })
}

function invalidateOrderMutationData(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: onlineOrdersKeys.root })
  void queryClient.invalidateQueries({ queryKey: ['sales'] })
  void queryClient.invalidateQueries({ queryKey: ['inventory'] })
  void queryClient.invalidateQueries({ queryKey: ['products'] })
}

export function useReviewOrderPayment(orderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: { approve: boolean; reason?: string }) =>
      reviewOrderPayment(orderId, input.approve, input.reason),
    onSuccess: () => invalidateOrderMutationData(queryClient),
  })
}

export function useMarkOrderPaidAtStore(orderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (paymentMethod: StoreCollectionMethod) => markOrderPaidAtStore(orderId, paymentMethod),
    onSuccess: () => invalidateOrderMutationData(queryClient),
  })
}

export function useUpdateOrderFulfillment(orderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (status: FulfillmentStatus) => updateOrderFulfillment(orderId, status),
    onSuccess: () => invalidateOrderMutationData(queryClient),
  })
}

export function useCancelOrder(orderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (reason: string) => cancelOnlineOrder(orderId, reason),
    onSuccess: () => invalidateOrderMutationData(queryClient),
  })
}

export function useOnlineOrdersRealtime() {
  const queryClient = useQueryClient()

  useEffect(() => {
    let active = true
    let channel: RealtimeChannel | null = null
    let retryTimer: ReturnType<typeof setTimeout> | undefined

    const removeChannel = (target: RealtimeChannel) => {
      void supabase.removeChannel(target)
    }

    const connect = () => {
      if (!active) return

      const nextChannel = supabase
        .channel(`online-orders-${Date.now()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
          void queryClient.invalidateQueries({ queryKey: onlineOrdersKeys.root })
        })
        .subscribe((status) => {
          if (!active) return
          if (status !== 'CHANNEL_ERROR' && status !== 'TIMED_OUT' && status !== 'CLOSED') {
            return
          }

          if (retryTimer) clearTimeout(retryTimer)
          retryTimer = setTimeout(() => {
            if (!active) return
            removeChannel(nextChannel)
            if (channel === nextChannel) channel = null
            connect()
          }, 1500)
        })

      channel = nextChannel
    }

    connect()

    return () => {
      active = false
      if (retryTimer) clearTimeout(retryTimer)
      if (channel) removeChannel(channel)
    }
  }, [queryClient])
}
