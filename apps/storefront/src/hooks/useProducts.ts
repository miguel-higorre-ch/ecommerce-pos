import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabaseClient'
import type { ProductListParams, ProductListResponse, StorefrontProduct } from '../lib/types'

const PRODUCTS_QUERY_KEY = ['products'] as const

export function useProducts(params: ProductListParams) {
  const { page, pageSize, filters } = params

  return useQuery({
    queryKey: [...PRODUCTS_QUERY_KEY, page, pageSize, filters],
    enabled: params.enabled ?? true,
    queryFn: async () => {
      let query = supabase
        .from('storefront_products')
        .select('*', { count: 'exact' })

      // Apply search filter
      if (filters.search) {
        query = query.ilike('name', `%${filters.search}%`)
      }

      // Apply category filter
      if (filters.category) {
        query = query.eq('category_name', filters.category)
      }

      if (filters.minPrice !== undefined) query = query.gte('sale_price', filters.minPrice)
      if (filters.maxPrice !== undefined) query = query.lte('sale_price', filters.maxPrice)
      if (filters.inStock) query = query.gt('available_qty', 0)
      if (filters.sort === 'price-asc') query = query.order('sale_price', { ascending: true })
      else if (filters.sort === 'price-desc') query = query.order('sale_price', { ascending: false })
      else if (filters.sort === 'name') query = query.order('name', { ascending: true })

      // Apply pagination
      const from = (page - 1) * pageSize
      const to = from + pageSize - 1
      query = query.range(from, to)

      const { data, error, count } = await query

      if (error) throw error

      const total = count ?? 0
      const totalPages = Math.ceil(total / pageSize)

      return {
        data: data ?? [],
        total,
        page,
        pageSize,
        totalPages,
      } as ProductListResponse
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  })
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: [...PRODUCTS_QUERY_KEY, id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('storefront_products')
        .select('*')
        .eq('id', id)
        .single()

      if (error) throw error
      return data as StorefrontProduct
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  })
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('storefront_products')
        .select('category_name')
        .not('category_name', 'is', null)

      if (error) throw error

      // Extract unique categories
      const categories = [
        ...new Set(data.map((item) => item.category_name).filter(Boolean)),
      ] as string[]

      return categories.sort()
    },
    staleTime: 1000 * 60 * 30, // 30 minutes
  })
}
