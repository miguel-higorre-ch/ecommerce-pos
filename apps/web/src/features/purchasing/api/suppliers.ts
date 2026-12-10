import type { SupplierInput } from '@storeops/validation'
import { supabase } from '@/lib/supabase'

export async function listSuppliers(): Promise<any[]> {
  const { data, error } = await supabase
    .from('suppliers')
    .select('*')
    .order('name')
  if (error) throw new Error(error.message)
  return data
}

export async function getSupplier(id: string): Promise<any> {
  const { data, error } = await supabase
    .from('suppliers')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function createSupplier(input: SupplierInput): Promise<any> {
  const { data, error } = await supabase
    .from('suppliers')
    .insert({
      name: input.name,
      contact_name: input.contactName,
      phone: input.phone,
      email: input.email,
      address: input.address,
      tax_id: input.taxId,
      notes: input.notes,
      is_active: input.isActive,
    })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function updateSupplier(id: string, input: SupplierInput): Promise<any> {
  const { data, error } = await supabase
    .from('suppliers')
    .update({
      name: input.name,
      contact_name: input.contactName,
      phone: input.phone,
      email: input.email,
      address: input.address,
      tax_id: input.taxId,
      notes: input.notes,
      is_active: input.isActive,
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data
}
