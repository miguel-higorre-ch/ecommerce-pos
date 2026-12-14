import type { Database } from '@storeops/shared'

export type StorefrontProduct = Database['public']['Views']['storefront_products']['Row']

export interface ProductFilters {
  search?: string
  category?: string
}

export interface ProductListParams {
  page: number
  pageSize: number
  filters: ProductFilters
}

export interface ProductListResponse {
  data: StorefrontProduct[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export const STOCK_THRESHOLD_LOW = 5
