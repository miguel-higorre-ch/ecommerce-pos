import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { StorefrontPaymentSettingsInput, StoreSettingsInput } from '@storeops/validation'
import { reportKeys } from '@/features/reports/queries'
import {
  getStorefrontPaymentSettings,
  getStoreSettingsFull,
  listAuditLogs,
  listProfiles,
  saveStorefrontPaymentSettings,
  updateProfile,
  updateStoreSettings,
} from './api'
import type { AuditLogFilters, UpdateProfilePayload } from './types'

export const adminKeys = {
  profiles: ['admin', 'profiles'] as const,
  settings: ['admin', 'settings'] as const,
  paymentSettings: ['admin', 'payment-settings'] as const,
  audit: (filters: AuditLogFilters) => ['admin', 'audit', filters] as const,
}

export function useProfiles(enabled = true) {
  return useQuery({
    queryKey: adminKeys.profiles,
    queryFn: listProfiles,
    enabled,
  })
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) =>
      updateProfile(payload.id, { role: payload.role, isActive: payload.isActive }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.profiles })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] })
    },
  })
}

export function useAdminStoreSettings(enabled = true) {
  return useQuery({
    queryKey: adminKeys.settings,
    queryFn: getStoreSettingsFull,
    enabled,
  })
}

export function useUpdateStoreSettings(updatedBy: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: StoreSettingsInput) => updateStoreSettings(input, updatedBy),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.settings })
      void queryClient.invalidateQueries({ queryKey: reportKeys.settings })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] })
    },
  })
}

export function useStorefrontPaymentSettings(enabled = true) {
  return useQuery({
    queryKey: adminKeys.paymentSettings,
    queryFn: getStorefrontPaymentSettings,
    enabled,
  })
}

export function useSaveStorefrontPaymentSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: StorefrontPaymentSettingsInput) =>
      saveStorefrontPaymentSettings(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.paymentSettings })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] })
    },
  })
}

export function useAuditLogs(filters: AuditLogFilters, enabled = true) {
  return useQuery({
    queryKey: adminKeys.audit(filters),
    queryFn: () => listAuditLogs(filters),
    enabled,
  })
}
