import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CheckoutInput } from '@storeops/validation'
import {
  getProfileLabel,
  getSale,
  listSaleItems,
  listSalePayments,
  listSales,
  postSale,
} from './api'
import type { SalesFilters } from './types'

export const salesKeys = {
  list: (filters: SalesFilters) => ['sales', 'list', filters] as const,
  detail: (id: string) => ['sales', 'detail', id] as const,
  items: (id: string) => ['sales', 'items', id] as const,
  payments: (id: string) => ['sales', 'payments', id] as const,
  cashier: (id: string) => ['sales', 'cashier', id] as const,
}

export function useSales(filters: SalesFilters) {
  return useQuery({ queryKey: salesKeys.list(filters), queryFn: () => listSales(filters) })
}

export function useSale(id: string | undefined) {
  return useQuery({
    queryKey: salesKeys.detail(id ?? ''),
    queryFn: () => getSale(id as string),
    enabled: Boolean(id),
  })
}

export function useSaleItems(id: string | undefined) {
  return useQuery({
    queryKey: salesKeys.items(id ?? ''),
    queryFn: () => listSaleItems(id as string),
    enabled: Boolean(id),
  })
}

export function useSalePayments(id: string | undefined) {
  return useQuery({
    queryKey: salesKeys.payments(id ?? ''),
    queryFn: () => listSalePayments(id as string),
    enabled: Boolean(id),
  })
}

export function useCashierLabel(id: string | undefined) {
  return useQuery({
    queryKey: salesKeys.cashier(id ?? ''),
    queryFn: () => getProfileLabel(id as string),
    enabled: Boolean(id),
  })
}

export function usePostSale() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CheckoutInput) => postSale(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['sales'] })
      void queryClient.invalidateQueries({ queryKey: ['inventory'] })
    },
  })
}
