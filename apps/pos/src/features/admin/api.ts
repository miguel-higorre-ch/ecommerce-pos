import {
  CHECKOUT_PAYMENT_METHODS,
  type BankAccountInput,
  type CheckoutPaymentMethod,
  type ProfileUpdateInput,
  type StorefrontPaymentSettingsInput,
  type StoreSettingsInput,
} from '@storeops/validation'
import type { Json } from '@storeops/shared'
import { dateRangeToUtcBounds } from '@/features/reports/utils'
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
      storefront_url: input.storefrontUrl?.trim() || null,
      updated_by: updatedBy,
    })
    .eq('id', true)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data
}

const PAYMENT_SETTINGS_KEYS = [
  'payment_methods_enabled',
  'bank_accounts',
  'qr_image_path',
  'pickup_address',
  'whatsapp_number',
] as const

const STOREFRONT_ASSETS_BUCKET = 'storefront-assets'

const QR_IMAGE_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function readPaymentMethods(value: unknown): CheckoutPaymentMethod[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is CheckoutPaymentMethod =>
      typeof item === 'string' &&
      (CHECKOUT_PAYMENT_METHODS as readonly string[]).includes(item),
  )
}

function readBankAccounts(value: unknown): BankAccountInput[] {
  if (!Array.isArray(value)) return []
  return value.filter(isRecord).map((item) => ({
    name: readString(item.name),
    accountType: item.account_type === 'savings' ? 'savings' : 'checking',
    accountNumber: readString(item.account_number),
    holderName: readString(item.holder_name),
    holderCi: readString(item.holder_ci),
  }))
}

export async function getStorefrontPaymentSettings(): Promise<StorefrontPaymentSettingsInput> {
  const { data, error } = await supabase
    .from('storefront_settings')
    .select('key, value')
    .in('key', [...PAYMENT_SETTINGS_KEYS])
  if (error) throw new Error(error.message)

  const values = new Map(data.map((row) => [row.key, row.value]))
  return {
    paymentMethodsEnabled: readPaymentMethods(values.get('payment_methods_enabled')),
    bankAccounts: readBankAccounts(values.get('bank_accounts')),
    qrImagePath: readString(values.get('qr_image_path')),
    pickupAddress: readString(values.get('pickup_address')),
    whatsappNumber: readString(values.get('whatsapp_number')),
  }
}

export async function saveStorefrontPaymentSettings(
  input: StorefrontPaymentSettingsInput,
): Promise<void> {
  const bankAccounts: Json = input.bankAccounts.map((account) => ({
    name: account.name.trim(),
    account_type: account.accountType,
    account_number: account.accountNumber.trim(),
    holder_name: account.holderName.trim(),
    holder_ci: account.holderCi.trim(),
  }))
  const rows: Array<{ key: string; value: Json }> = [
    { key: 'payment_methods_enabled', value: [...input.paymentMethodsEnabled] },
    { key: 'bank_accounts', value: bankAccounts },
    { key: 'qr_image_path', value: input.qrImagePath.trim() },
    { key: 'pickup_address', value: input.pickupAddress.trim() },
    { key: 'whatsapp_number', value: input.whatsappNumber.trim() },
  ]

  const { error } = await supabase
    .from('storefront_settings')
    .upsert(rows, { onConflict: 'key' })
  if (error) throw new Error(error.message)
}

export async function uploadPaymentQrImage(file: File): Promise<string> {
  const extension = QR_IMAGE_EXTENSIONS[file.type]
  if (!extension) {
    throw new Error('Formato de imagen no soportado. Usa PNG, JPG o WebP.')
  }

  const bucket = supabase.storage.from(STOREFRONT_ASSETS_BUCKET)
  const path = `payment-qr/qr-${Date.now()}.${extension}`
  const { error } = await bucket.upload(path, file, {
    contentType: file.type,
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) throw new Error(error.message)

  return bucket.getPublicUrl(path).data.publicUrl
}

export async function listAuditLogs(filters: AuditLogFilters): Promise<AuditLogWithActor[]> {
  let query = supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200)

  if (filters.from) {
    query = query.gte('created_at', dateRangeToUtcBounds(filters.from, filters.from).fromIso)
  }
  if (filters.to) {
    query = query.lte('created_at', dateRangeToUtcBounds(filters.to, filters.to).toIso)
  }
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
