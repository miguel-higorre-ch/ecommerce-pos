import { useQuery } from '@tanstack/react-query'
import {
  fetchCashReport,
  fetchInventoryBalancesMap,
  fetchProductMetaMap,
  fetchProfitabilityItems,
  fetchPurchasesReport,
  fetchSalesReport,
  fetchStoreSettings,
} from './api'

export const reportKeys = {
  settings: ['reports', 'settings'] as const,
  productMeta: ['reports', 'product-meta'] as const,
  sales: (fromIso: string, toIso: string) => ['reports', 'sales', fromIso, toIso] as const,
  profitability: (fromIso: string, toIso: string) =>
    ['reports', 'profitability', fromIso, toIso] as const,
  inventoryBalances: (includeCosts: boolean) =>
    ['reports', 'inventory-balances', includeCosts] as const,
  purchases: (fromIso: string, toIso: string) => ['reports', 'purchases', fromIso, toIso] as const,
  cash: (fromIso: string, toIso: string) => ['reports', 'cash', fromIso, toIso] as const,
}

export function useStoreSettings() {
  return useQuery({
    queryKey: reportKeys.settings,
    queryFn: fetchStoreSettings,
    staleTime: 5 * 60 * 1000,
  })
}

export function useReportProductMeta(enabled: boolean = true) {
  return useQuery({
    queryKey: reportKeys.productMeta,
    queryFn: fetchProductMetaMap,
    enabled,
    staleTime: 60 * 1000,
  })
}

export function useSalesReport(fromIso: string, toIso: string, enabled: boolean) {
  return useQuery({
    queryKey: reportKeys.sales(fromIso, toIso),
    queryFn: () => fetchSalesReport(fromIso, toIso),
    enabled: enabled && Boolean(fromIso && toIso),
  })
}

export function useProfitabilityReport(fromIso: string, toIso: string, enabled: boolean) {
  return useQuery({
    queryKey: reportKeys.profitability(fromIso, toIso),
    queryFn: () => fetchProfitabilityItems(fromIso, toIso),
    enabled: enabled && Boolean(fromIso && toIso),
  })
}

export function useInventoryReportBalances(includeCosts: boolean, enabled: boolean) {
  return useQuery({
    queryKey: reportKeys.inventoryBalances(includeCosts),
    queryFn: () => fetchInventoryBalancesMap(includeCosts),
    enabled,
  })
}

export function usePurchasesReport(fromIso: string, toIso: string, enabled: boolean) {
  return useQuery({
    queryKey: reportKeys.purchases(fromIso, toIso),
    queryFn: () => fetchPurchasesReport(fromIso, toIso),
    enabled: enabled && Boolean(fromIso && toIso),
  })
}

export function useCashReport(fromIso: string, toIso: string, enabled: boolean) {
  return useQuery({
    queryKey: reportKeys.cash(fromIso, toIso),
    queryFn: () => fetchCashReport(fromIso, toIso),
    enabled: enabled && Boolean(fromIso && toIso),
  })
}
