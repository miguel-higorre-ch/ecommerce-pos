import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PurchaseOrderInput, ReceivingInput, SupplierInput, CustomerInput } from '@storeops/validation'
import {
  cancelPurchaseOrder,
  createCustomer,
  createPurchaseOrder,
  createSupplier,
  getCustomer,
  getPurchaseOrder,
  getSupplier,
  listCustomers,
  listGoodsReceiptItems,
  listGoodsReceipts,
  listPurchaseOrderItems,
  listPurchaseOrders,
  listSuppliers,
  receivePurchaseOrder,
  submitPurchaseOrder,
  updateCustomer,
  updatePurchaseOrder,
  updateSupplier,
} from './api'
import type { PurchaseOrderFilters } from './types'

export const purchasingKeys = {
  suppliers: ['purchasing', 'suppliers'] as const,
  supplier: (id: string) => ['purchasing', 'suppliers', id] as const,
  customers: ['purchasing', 'customers'] as const,
  customer: (id: string) => ['purchasing', 'customers', id] as const,
  orders: (filters: PurchaseOrderFilters) => ['purchasing', 'orders', filters] as const,
  order: (id: string) => ['purchasing', 'orders', id] as const,
  orderItems: (id: string) => ['purchasing', 'orders', id, 'items'] as const,
  receipts: (id: string) => ['purchasing', 'orders', id, 'receipts'] as const,
  receiptItems: (id: string, receiptIdsKey: string) =>
    ['purchasing', 'orders', id, 'receipt-items', receiptIdsKey] as const,
}

export function useSuppliers() {
  return useQuery({ queryKey: purchasingKeys.suppliers, queryFn: listSuppliers })
}

export function useSupplier(id: string | undefined) {
  return useQuery({
    queryKey: purchasingKeys.supplier(id ?? ''),
    queryFn: () => getSupplier(id as string),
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
    mutationFn: (input: SupplierInput) => createSupplier(input),
    onSuccess: () => invalidate(),
  })
}

export function useUpdateSupplier(id: string | undefined) {
  const invalidate = useSupplierInvalidation(id)
  return useMutation({
    mutationFn: (input: SupplierInput) => updateSupplier(id as string, input),
    onSuccess: () => invalidate(),
  })
}

function useCustomerInvalidation(id?: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: purchasingKeys.customers })
    if (id) {
      void queryClient.invalidateQueries({ queryKey: purchasingKeys.customer(id) })
    }
  }
}

export function useCustomers() {
  return useQuery({ queryKey: purchasingKeys.customers, queryFn: () => listCustomers() })
}

export function useCustomer(id: string | undefined) {
  return useQuery({
    queryKey: purchasingKeys.customer(id ?? ''),
    queryFn: () => getCustomer(id as string),
    enabled: Boolean(id),
  })
}

export function useCreateCustomer() {
  const invalidate = useCustomerInvalidation()
  return useMutation({
    mutationFn: (input: CustomerInput) => createCustomer(input),
    onSuccess: () => invalidate(),
  })
}

export function useUpdateCustomer(id: string | undefined) {
  const invalidate = useCustomerInvalidation(id)
  return useMutation({
    mutationFn: (input: CustomerInput) => updateCustomer(id as string, input),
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
  const key = receiptIds.join(',')
  return useQuery({
    queryKey: purchasingKeys.receiptItems(id ?? '', key),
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
      void queryClient.invalidateQueries({
        queryKey: ['purchasing', 'orders', id, 'receipt-items'],
      })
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
