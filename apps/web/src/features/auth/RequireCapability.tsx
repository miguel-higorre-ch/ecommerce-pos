import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { can, type Capability } from '@storeops/shared'
import { useAuth } from './AuthProvider'

export function RequireCapability({
  capability,
  children,
}: {
  capability: Capability
  children: ReactNode
}) {
  const { role } = useAuth()

  if (!can(role, capability)) {
    return <Navigate to="/403" replace />
  }

  return <>{children}</>
}
