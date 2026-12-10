export const ROLES = ['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_CLERK'] as const

export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrador',
  MANAGER: 'Encargado',
  CASHIER: 'Cajero',
  INVENTORY_CLERK: 'Inventario',
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value)
}
