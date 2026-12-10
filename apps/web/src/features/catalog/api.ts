import { supabase } from '@/lib/supabase'
import type {
  Brand,
  BrandInput,
  Category,
  CategoryInput,
  PriceHistoryEntry,
  Product,
  ProductInput,
  ProductUpdate,
  ReferenceData,
  Unit,
  UnitInput,
} from './types'

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'es')

export async function listReferenceData(): Promise<ReferenceData> {
  const [categories, brands, units] = await Promise.all([
    supabase.from('categories').select('*'),
    supabase.from('brands').select('*'),
    supabase.from('units_of_measure').select('*'),
  ])

  if (categories.error) throw new Error(categories.error.message)
  if (brands.error) throw new Error(brands.error.message)
  if (units.error) throw new Error(units.error.message)

  return {
    categories: [...categories.data].sort(byName),
    brands: [...brands.data].sort(byName),
    units: [...units.data].sort(byName),
  }
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  const { data, error } = await supabase.from('categories').insert(input).select().single()
  if (error) throw new Error(error.message)
  return data
}

export async function renameCategory(id: string, name: string): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .update({ name })
    .eq('id', id)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await supabase.from('categories').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function createBrand(input: BrandInput): Promise<Brand> {
  const { data, error } = await supabase.from('brands').insert(input).select().single()
  if (error) throw new Error(error.message)
  return data
}

export async function renameBrand(id: string, name: string): Promise<Brand> {
  const { data, error } = await supabase
    .from('brands')
    .update({ name })
    .eq('id', id)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function deleteBrand(id: string): Promise<void> {
  const { error } = await supabase.from('brands').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function createUnit(input: UnitInput): Promise<Unit> {
  const { data, error } = await supabase.from('units_of_measure').insert(input).select().single()
  if (error) throw new Error(error.message)
  return data
}

export async function updateUnit(
  id: string,
  input: { name: string; abbreviation: string; allows_fraction: boolean },
): Promise<Unit> {
  const { data, error } = await supabase
    .from('units_of_measure')
    .update(input)
    .eq('id', id)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function deleteUnit(id: string): Promise<void> {
  const { error } = await supabase.from('units_of_measure').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function listProducts(): Promise<Product[]> {
  const { data, error } = await supabase.from('products').select('*')
  if (error) throw new Error(error.message)
  return [...data].sort(byName)
}

export async function getProduct(id: string): Promise<Product | null> {
  const { data, error } = await supabase.from('products').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const { data, error } = await supabase.from('products').insert(input).select().single()
  if (error) throw new Error(error.message)
  return data
}

export async function updateProduct(id: string, input: ProductUpdate): Promise<Product> {
  const { data, error } = await supabase
    .from('products')
    .update(input)
    .eq('id', id)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function setProductActive(id: string, isActive: boolean): Promise<Product> {
  return updateProduct(id, { is_active: isActive })
}

export async function listPriceHistory(productId: string): Promise<PriceHistoryEntry[]> {
  const { data, error } = await supabase
    .from('product_price_history')
    .select('*')
    .eq('product_id', productId)
    .order('changed_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data
}
