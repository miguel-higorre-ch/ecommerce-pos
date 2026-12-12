import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createBrand,
  createCategory,
  createProduct,
  createUnit,
  deleteBrand,
  deleteCategory,
  deleteUnit,
  getProduct,
  listPriceHistory,
  listProducts,
  listReferenceData,
  renameBrand,
  renameCategory,
  setProductActive,
  updateProduct,
  updateUnit,
} from './api'
import type { ProductInput, ProductUpdate } from './types'

export const catalogKeys = {
  reference: ['catalog', 'reference'] as const,
  products: ['catalog', 'products'] as const,
  product: (id: string) => ['catalog', 'product', id] as const,
  priceHistory: (id: string) => ['catalog', 'price-history', id] as const,
}

export function useReferenceData() {
  return useQuery({ queryKey: catalogKeys.reference, queryFn: listReferenceData })
}

export function useProducts() {
  return useQuery({ queryKey: catalogKeys.products, queryFn: listProducts })
}

export function useProduct(id: string | undefined) {
  return useQuery({
    queryKey: catalogKeys.product(id ?? ''),
    queryFn: () => getProduct(id as string),
    enabled: Boolean(id),
  })
}

export function usePriceHistory(id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: catalogKeys.priceHistory(id ?? ''),
    queryFn: () => listPriceHistory(id as string),
    enabled: Boolean(id) && enabled,
  })
}

function useReferenceInvalidation() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: catalogKeys.reference })
}

export function useCreateCategory() {
  const invalidate = useReferenceInvalidation()
  return useMutation({ mutationFn: createCategory, onSuccess: () => void invalidate() })
}

export function useRenameCategory() {
  const invalidate = useReferenceInvalidation()
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => renameCategory(id, name),
    onSuccess: () => void invalidate(),
  })
}

export function useDeleteCategory() {
  const invalidate = useReferenceInvalidation()
  return useMutation({ mutationFn: deleteCategory, onSuccess: () => void invalidate() })
}

export function useCreateBrand() {
  const invalidate = useReferenceInvalidation()
  return useMutation({ mutationFn: createBrand, onSuccess: () => void invalidate() })
}

export function useRenameBrand() {
  const invalidate = useReferenceInvalidation()
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => renameBrand(id, name),
    onSuccess: () => void invalidate(),
  })
}

export function useDeleteBrand() {
  const invalidate = useReferenceInvalidation()
  return useMutation({ mutationFn: deleteBrand, onSuccess: () => void invalidate() })
}

export function useCreateUnit() {
  const invalidate = useReferenceInvalidation()
  return useMutation({ mutationFn: createUnit, onSuccess: () => void invalidate() })
}

export function useUpdateUnit() {
  const invalidate = useReferenceInvalidation()
  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string
      input: { name: string; abbreviation: string; allows_fraction: boolean }
    }) => updateUnit(id, input),
    onSuccess: () => void invalidate(),
  })
}

export function useDeleteUnit() {
  const invalidate = useReferenceInvalidation()
  return useMutation({ mutationFn: deleteUnit, onSuccess: () => void invalidate() })
}

function useProductInvalidation(id?: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: catalogKeys.products })
    if (id) {
      void queryClient.invalidateQueries({ queryKey: catalogKeys.product(id) })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.priceHistory(id) })
    }
  }
}

export function useCreateProduct() {
  const invalidate = useProductInvalidation()
  return useMutation({ mutationFn: createProduct, onSuccess: () => invalidate() })
}

export function useUpdateProduct(id: string) {
  const invalidate = useProductInvalidation(id)
  return useMutation({
    mutationFn: (input: ProductUpdate) => updateProduct(id, input),
    onSuccess: () => invalidate(),
  })
}

export function useSetProductActive(id: string) {
  const invalidate = useProductInvalidation(id)
  return useMutation({
    mutationFn: (isActive: boolean) => setProductActive(id, isActive),
    onSuccess: () => invalidate(),
  })
}

export function useToggleProductActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      setProductActive(id, isActive),
    onSuccess: (_product, variables) => {
      void queryClient.invalidateQueries({ queryKey: catalogKeys.products })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.product(variables.id) })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.priceHistory(variables.id) })
    },
  })
}

export type { ProductInput }
