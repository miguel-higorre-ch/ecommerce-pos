import type { Database } from '@storeops/shared'

type Tables = Database['public']['Tables']

export type Category = Tables['categories']['Row']
export type Brand = Tables['brands']['Row']
export type Unit = Tables['units_of_measure']['Row']
export type Product = Tables['products']['Row']
export type PriceHistoryEntry = Tables['product_price_history']['Row']

export type CategoryInput = Tables['categories']['Insert']
export type BrandInput = Tables['brands']['Insert']
export type UnitInput = Tables['units_of_measure']['Insert']
export type ProductInput = Tables['products']['Insert']
export type ProductUpdate = Tables['products']['Update']

export interface ReferenceData {
  categories: Category[]
  brands: Brand[]
  units: Unit[]
}
