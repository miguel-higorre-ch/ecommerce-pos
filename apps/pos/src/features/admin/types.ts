import type { Database, Role } from '@storeops/shared'

type Tables = Database['public']['Tables']

export type ProfileRow = Tables['profiles']['Row']
export type StoreSettingsRow = Tables['store_settings']['Row']
export type StorefrontSettingRow = Tables['storefront_settings']['Row']
export type AuditLogRow = Tables['audit_logs']['Row']

export type AdminTab = 'users' | 'settings' | 'payments' | 'audit'

export interface AuditLogWithActor extends AuditLogRow {
  actor_label: string
}

export interface AuditLogFilters {
  from: string
  to: string
  entityType: string
  action: string
  search: string
}

export interface UpdateProfilePayload {
  id: string
  role: Role
  isActive: boolean
}
