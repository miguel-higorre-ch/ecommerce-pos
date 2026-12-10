import { supabase } from '@/lib/supabase'
import type { InventoryBalance, InventoryMovement, StockCount, StockCountItem } from './types'

export async function listBalances(): Promise<InventoryBalance[]> {
  const { data, error } = await supabase
    .from('inventory_balances')
    .select('product_id, quantity_on_hand, average_cost, updated_at')
  if (error) throw new Error(error.message)
  return data
}

export async function listMovements(productId: string): Promise<InventoryMovement[]> {
  const { data, error } = await supabase
    .from('inventory_movements')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data
}

export async function adjustStock(
  productId: string,
  newQuantity: number,
  reason: string,
): Promise<InventoryMovement> {
  const { data, error } = await supabase.rpc('adjust_inventory_stock', {
    p_product_id: productId,
    p_new_quantity: newQuantity,
    p_reason: reason,
  })
  if (error) throw new Error(error.message)
  return data
}

export async function recordOpeningStock(
  productId: string,
  quantity: number,
  reason: string,
  unitCost?: number,
): Promise<InventoryMovement> {
  const { data, error } = await supabase.rpc('record_opening_stock', {
    p_product_id: productId,
    p_quantity: quantity,
    p_reason: reason,
    p_unit_cost: unitCost ?? null,
  })
  if (error) throw new Error(error.message)
  return data
}

export async function listStockCounts(): Promise<StockCount[]> {
  const { data, error } = await supabase
    .from('stock_counts')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data
}

export async function getStockCount(id: string): Promise<StockCount | null> {
  const { data, error } = await supabase.from('stock_counts').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function listStockCountItems(countId: string): Promise<StockCountItem[]> {
  const { data, error } = await supabase
    .from('stock_count_items')
    .select('*')
    .eq('count_id', countId)
  if (error) throw new Error(error.message)
  return data
}

export interface CountedItem {
  product_id: string
  counted_quantity: number | null
}

export async function createStockCount(notes: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_stock_count', {
    p_notes: notes.trim() === '' ? null : notes.trim(),
  })
  if (error) throw new Error(error.message)
  return data
}

export async function saveStockCountItems(countId: string, items: CountedItem[]): Promise<void> {
  const { error } = await supabase.rpc('save_stock_count_items', {
    p_count_id: countId,
    p_items: items,
  })
  if (error) throw new Error(error.message)
}

export async function confirmStockCount(countId: string): Promise<StockCount> {
  const { data, error } = await supabase.rpc('confirm_stock_count', {
    p_count_id: countId,
  })
  if (error) throw new Error(error.message)
  return data
}
