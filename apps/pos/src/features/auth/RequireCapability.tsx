import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { can, type Capability } from '@storeops/shared'
import { useAuth } from './AuthProvider'

export function RequireCapability({
  capability,
  anyOf,
  children,
}: {
  capability?: Capability
  anyOf?: readonly Capability[]
  children: ReactNode
}) {
  const { role } = useAuth()

  const allowed = capability
    ? can(role, capability)
    : (anyOf?.some((cap) => can(role, cap)) ?? false)

  if (!allowed) {
    return <Navigate to="/403" replace />
  }

  return <>{children}</>
}
