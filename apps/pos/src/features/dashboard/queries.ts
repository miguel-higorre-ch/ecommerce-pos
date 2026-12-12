import { useQuery } from '@tanstack/react-query'
import { fetchOpenCashState, fetchPendingPurchaseOrders } from './api'

export const dashboardKeys = {
  openCash: ['dashboard', 'open-cash'] as const,
  pendingPurchases: ['dashboard', 'pending-purchases'] as const,
}

export function useDashboardOpenCash(enabled: boolean) {
  return useQuery({
    queryKey: dashboardKeys.openCash,
    queryFn: fetchOpenCashState,
    enabled,
  })
}

export function useDashboardPendingPurchases(enabled: boolean) {
  return useQuery({
    queryKey: dashboardKeys.pendingPurchases,
    queryFn: fetchPendingPurchaseOrders,
    enabled,
  })
}
