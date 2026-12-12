import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  adjustStock,
  confirmStockCount,
  createStockCount,
  getStockCount,
  listBalances,
  listMovements,
  listStockCountItems,
  listStockCounts,
  recordOpeningStock,
  saveStockCountItems,
  type CountedItem,
} from './api'

export const inventoryKeys = {
  balances: ['inventory', 'balances'] as const,
  movements: (productId: string) => ['inventory', 'movements', productId] as const,
  counts: ['inventory', 'counts'] as const,
  count: (id: string) => ['inventory', 'counts', id] as const,
  countItems: (id: string) => ['inventory', 'counts', id, 'items'] as const,
}

export function useInventoryBalances() {
  return useQuery({ queryKey: inventoryKeys.balances, queryFn: listBalances })
}

export function useInventoryMovements(productId: string | undefined) {
  return useQuery({
    queryKey: inventoryKeys.movements(productId ?? ''),
    queryFn: () => listMovements(productId as string),
    enabled: Boolean(productId),
  })
}

function useInventoryInvalidation(productId: string | undefined) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: inventoryKeys.balances })
    if (productId) {
      void queryClient.invalidateQueries({ queryKey: inventoryKeys.movements(productId) })
    }
  }
}

export function useAdjustStock(productId: string | undefined) {
  const invalidate = useInventoryInvalidation(productId)
  return useMutation({
    mutationFn: ({ newQuantity, reason }: { newQuantity: number; reason: string }) =>
      adjustStock(productId as string, newQuantity, reason),
    onSuccess: () => invalidate(),
  })
}

export function useRecordOpeningStock(productId: string | undefined) {
  const invalidate = useInventoryInvalidation(productId)
  return useMutation({
    mutationFn: ({
      quantity,
      reason,
      unitCost,
    }: {
      quantity: number
      reason: string
      unitCost?: number
    }) => recordOpeningStock(productId as string, quantity, reason, unitCost),
    onSuccess: () => invalidate(),
  })
}

export function useStockCounts() {
  return useQuery({ queryKey: inventoryKeys.counts, queryFn: listStockCounts })
}

export function useStockCount(id: string | undefined) {
  return useQuery({
    queryKey: inventoryKeys.count(id ?? ''),
    queryFn: () => getStockCount(id as string),
    enabled: Boolean(id),
  })
}

export function useStockCountItems(id: string | undefined) {
  return useQuery({
    queryKey: inventoryKeys.countItems(id ?? ''),
    queryFn: () => listStockCountItems(id as string),
    enabled: Boolean(id),
  })
}

export function useCreateStockCount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createStockCount,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: inventoryKeys.counts }),
  })
}

export function useSaveStockCountItems(countId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (items: CountedItem[]) => saveStockCountItems(countId as string, items),
    onSuccess: () => {
      if (countId) {
        void queryClient.invalidateQueries({ queryKey: inventoryKeys.countItems(countId) })
      }
    },
  })
}

export function useConfirmStockCount(countId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => confirmStockCount(countId as string),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: inventoryKeys.counts })
      void queryClient.invalidateQueries({ queryKey: inventoryKeys.balances })
      if (countId) {
        void queryClient.invalidateQueries({ queryKey: inventoryKeys.count(countId) })
        void queryClient.invalidateQueries({
          queryKey: inventoryKeys.countItems(countId),
        })
      }
      void queryClient.invalidateQueries({ queryKey: ['inventory', 'movements'] })
    },
  })
}
