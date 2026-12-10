import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  closeCashSession,
  getCashSession,
  getMyOpenCashSession,
  getProfileLabel,
  listCashMovements,
  listCashSessions,
  listSessionSales,
  openCashSession,
  recordCashMovement,
} from './api'
import type { CashSessionFilters } from './types'

export const cashKeys = {
  active: ['cash', 'active'] as const,
  list: (filters: CashSessionFilters) => ['cash', 'list', filters] as const,
  detail: (id: string) => ['cash', 'detail', id] as const,
  movements: (id: string) => ['cash', 'movements', id] as const,
  sales: (id: string) => ['cash', 'sales', id] as const,
  label: (id: string) => ['cash', 'label', id] as const,
}

function useCashInvalidation(sessionId?: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: cashKeys.active })
    void queryClient.invalidateQueries({ queryKey: ['cash', 'list'] })
    if (sessionId) {
      void queryClient.invalidateQueries({ queryKey: cashKeys.detail(sessionId) })
      void queryClient.invalidateQueries({ queryKey: cashKeys.movements(sessionId) })
    }
  }
}

export function useActiveCashSession() {
  return useQuery({ queryKey: cashKeys.active, queryFn: getMyOpenCashSession })
}

export function useCashSessions(filters: CashSessionFilters) {
  return useQuery({ queryKey: cashKeys.list(filters), queryFn: () => listCashSessions(filters) })
}

export function useCashSession(id: string | undefined) {
  return useQuery({
    queryKey: cashKeys.detail(id ?? ''),
    queryFn: () => getCashSession(id as string),
    enabled: Boolean(id),
  })
}

export function useCashMovements(sessionId: string | undefined) {
  return useQuery({
    queryKey: cashKeys.movements(sessionId ?? ''),
    queryFn: () => listCashMovements(sessionId as string),
    enabled: Boolean(sessionId),
  })
}

export function useSessionSales(sessionId: string | undefined) {
  return useQuery({
    queryKey: cashKeys.sales(sessionId ?? ''),
    queryFn: () => listSessionSales(sessionId as string),
    enabled: Boolean(sessionId),
  })
}

export function useCashierLabel(id: string | undefined) {
  return useQuery({
    queryKey: cashKeys.label(id ?? ''),
    queryFn: () => getProfileLabel(id as string),
    enabled: Boolean(id),
  })
}

export function useOpenCashSession() {
  const invalidate = useCashInvalidation()
  return useMutation({
    mutationFn: ({ openingFloat, notes }: { openingFloat: number; notes: string }) =>
      openCashSession(openingFloat, notes),
    onSuccess: () => invalidate(),
  })
}

export function useCloseCashSession(sessionId: string | undefined) {
  const invalidate = useCashInvalidation(sessionId)
  return useMutation({
    mutationFn: ({ countedCash, notes }: { countedCash: number; notes: string }) =>
      closeCashSession(sessionId as string, countedCash, notes),
    onSuccess: () => invalidate(),
  })
}

export function useRecordCashMovement(sessionId: string | undefined) {
  const invalidate = useCashInvalidation(sessionId)
  return useMutation({
    mutationFn: ({
      movementType,
      amount,
      reason,
    }: {
      movementType: 'IN' | 'OUT'
      amount: number
      reason: string
    }) => recordCashMovement(sessionId as string, movementType, amount, reason),
    onSuccess: () => invalidate(),
  })
}
