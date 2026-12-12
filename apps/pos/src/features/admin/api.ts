import type { ProfileUpdateInput, StoreSettingsInput } from '@storeops/validation'
import { supabase } from '@/lib/supabase'
import type {
  AuditLogFilters,
  AuditLogWithActor,
  ProfileRow,
  StoreSettingsRow,
} from './types'

export async function listProfiles(): Promise<ProfileRow[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data
}

export async function updateProfile(
  id: string,
  input: ProfileUpdateInput,
): Promise<ProfileRow> {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      role: input.role,
      is_active: input.isActive,
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function getStoreSettingsFull(): Promise<StoreSettingsRow | null> {
  const { data, error } = await supabase
    .from('store_settings')
    .select('*')
    .eq('id', true)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function updateStoreSettings(
  input: StoreSettingsInput,
  updatedBy: string | null,
): Promise<StoreSettingsRow> {
  const { data, error } = await supabase
    .from('store_settings')
    .update({
      store_name: input.storeName.trim(),
      legal_name: input.legalName?.trim() || null,
      tax_id: input.taxId?.trim() || null,
      address: input.address?.trim() || null,
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      currency: input.currency.trim().toUpperCase(),
      timezone: input.timezone.trim(),
      receipt_footer: input.receiptFooter?.trim() || null,
      manager_discount_limit: Number((input.managerDiscountPercent / 100).toFixed(4)),
      iva_rate: Number((input.ivaPercent / 100).toFixed(4)),
      allow_negative_stock: input.allowNegativeStock,
      billing_mode: input.billingMode,
      tipo_comprobante_default:
        input.billingMode === 'INTERNAL_ONLY'
          ? 'NOTA_VENTA_INTERNA'
          : input.tipoComprobanteDefault,
      siat_environment: input.siatEnvironment,
      updated_by: updatedBy,
    })
    .eq('id', true)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function listAuditLogs(filters: AuditLogFilters): Promise<AuditLogWithActor[]> {
  let query = supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200)

  if (filters.from) query = query.gte('created_at', `${filters.from}T00:00:00`)
  if (filters.to) query = query.lte('created_at', `${filters.to}T23:59:59.999`)
  if (filters.entityType) query = query.eq('entity_type', filters.entityType)
  if (filters.action.trim()) query = query.ilike('action', `%${filters.action.trim()}%`)

  const [logsRes, profilesRes] = await Promise.all([
    query,
    supabase.from('profiles').select('id, full_name, email'),
  ])

  if (logsRes.error) throw new Error(logsRes.error.message)

  const profileMap = new Map<string, string>()
  if (!profilesRes.error && profilesRes.data) {
    for (const p of profilesRes.data) {
      profileMap.set(p.id, p.full_name?.trim() || p.email?.trim() || p.id.slice(0, 8))
    }
  }

  return logsRes.data.map((row) => ({
    ...row,
    actor_label: row.actor_id ? (profileMap.get(row.actor_id) ?? row.actor_id.slice(0, 8)) : 'Sistema',
  }))
}
