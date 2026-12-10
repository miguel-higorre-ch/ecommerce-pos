import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PurchaseOrderInput, ReceivingInput, SupplierInput } from '@storeops/validation'
import {
  cancelPurchaseOrder,
  createPurchaseOrder,
  getPurchaseOrder,
  listGoodsReceiptItems,
  listGoodsReceipts,
  listPurchaseOrderItems,
  listPurchaseOrders,
  receivePurchaseOrder,
  submitPurchaseOrder,
  updatePurchaseOrder,
} from './api'
import type { PurchaseOrderFilters } from './types'

export const purchasingKeys = {
  suppliers: ['purchasing', 'suppliers'] as const,
  supplier: (id: string) => ['purchasing', 'suppliers', id] as const,
  orders: (filters: PurchaseOrderFilters) => ['purchasing', 'orders', filters] as const,
  order: (id: string) => ['purchasing', 'orders', id] as const,
  orderItems: (id: string) => ['purchasing', 'orders', id, 'items'] as const,
  receipts: (id: string) => ['purchasing', 'orders', id, 'receipts'] as const,
  receiptItems: (id: string) => ['purchasing', 'orders', id, 'receipt-items'] as const,
}

export function useSuppliers() {
  return useQuery({ queryKey: purchasingKeys.suppliers, queryFn: () => import('./api/suppliers').then(m => m.listSuppliers()) })
}

export function useSupplier(id: string | undefined) {
  return useQuery({
    queryKey: purchasingKeys.supplier(id ?? ''),
    queryFn: () => import('./api/suppliers').then(m => m.getSupplier(id as string)),
    enabled: Boolean(id),
  })
}

function useSupplierInvalidation(id?: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: purchasingKeys.suppliers })
    if (id) {
      void queryClient.invalidateQueries({ queryKey: purchasingKeys.supplier(id) })
    }
  }
}

export function useCreateSupplier() {
  const invalidate = useSupplierInvalidation()
  return useMutation({
    mutationFn: (input: SupplierInput) => import('./api/suppliers').then(m => m.createSupplier(input)),
    onSuccess: () => invalidate(),
  })
}

export function useUpdateSupplier(id: string | undefined) {
  const invalidate = useSupplierInvalidation(id)
  return useMutation({
    mutationFn: (input: SupplierInput) => import('./api/suppliers').then(m => m.updateSupplier(id as string, input)),
    onSuccess: () => invalidate(),
  })
}

export function usePurchaseOrders(filters: PurchaseOrderFilters) {
  return useQuery({ queryKey: purchasingKeys.orders(filters), queryFn: () => listPurchaseOrders(filters) })
}

export function usePurchaseOrder(id: string | undefined) {
  return useQuery({
    queryKey: purchasingKeys.order(id ?? ''),
    queryFn: () => getPurchaseOrder(id as string),
    enabled: Boolean(id),
  })
}

export function usePurchaseOrderItems(id: string | undefined) {
  return useQuery({
    queryKey: purchasingKeys.orderItems(id ?? ''),
    queryFn: () => listPurchaseOrderItems(id as string),
    enabled: Boolean(id),
  })
}

export function useGoodsReceipts(id: string | undefined) {
  return useQuery({
    queryKey: purchasingKeys.receipts(id ?? ''),
    queryFn: () => listGoodsReceipts(id as string),
    enabled: Boolean(id),
  })
}

export function useGoodsReceiptItems(id: string | undefined, receiptIds: string[]) {
  return useQuery({
    queryKey: purchasingKeys.receiptItems(id ?? ''),
    queryFn: () => listGoodsReceiptItems(receiptIds),
    enabled: Boolean(id) && receiptIds.length > 0,
  })
}

function useOrderInvalidation(id?: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['purchasing', 'orders'] })
    if (id) {
      void queryClient.invalidateQueries({ queryKey: purchasingKeys.order(id) })
      void queryClient.invalidateQueries({ queryKey: purchasingKeys.orderItems(id) })
      void queryClient.invalidateQueries({ queryKey: purchasingKeys.receipts(id) })
      void queryClient.invalidateQueries({ queryKey: purchasingKeys.receiptItems(id) })
    }
  }
}

export function useCreatePurchaseOrder() {
  const invalidate = useOrderInvalidation()
  return useMutation({
    mutationFn: (input: PurchaseOrderInput) => createPurchaseOrder(input),
    onSuccess: () => invalidate(),
  })
}

export function useUpdatePurchaseOrder(id: string | undefined) {
  const invalidate = useOrderInvalidation(id)
  return useMutation({
    mutationFn: (input: PurchaseOrderInput) => updatePurchaseOrder(id as string, input),
    onSuccess: () => invalidate(),
  })
}

export function useSubmitPurchaseOrder(id: string | undefined) {
  const invalidate = useOrderInvalidation(id)
  return useMutation({
    mutationFn: () => submitPurchaseOrder(id as string),
    onSuccess: () => invalidate(),
  })
}

export function useCancelPurchaseOrder(id: string | undefined) {
  const invalidate = useOrderInvalidation(id)
  return useMutation({
    mutationFn: (reason: string) => cancelPurchaseOrder(id as string, reason),
    onSuccess: () => invalidate(),
  })
}

export function useReceivePurchaseOrder(id: string | undefined) {
  const invalidate = useOrderInvalidation(id)
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ReceivingInput) => receivePurchaseOrder(id as string, input),
    onSuccess: () => {
      invalidate()
      void queryClient.invalidateQueries({ queryKey: ['inventory'] })
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'products'] })
    },
  })
}
