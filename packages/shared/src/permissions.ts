import type { Role } from './roles'

export const CAPABILITIES = [
  'dashboard.sales',
  'dashboard.inventory',
  'products.view',
  'products.write',
  'products.editCost',
  'products.deactivate',
  'products.import',
  'products.export',
  'catalog.reference',
  'inventory.view',
  'inventory.adjust',
  'inventory.count',
  'inventory.alerts',
  'pos.use',
  'pos.discount',
  'pos.priceOverride',
  'pos.payment',
  'pos.splitPayment',
  'sales.view',
  'sales.void',
  'sales.refund',
  'orders.view',
  'cash.openClose',
  'cash.movements',
  'cash.review',
  'suppliers.view',
  'suppliers.write',
  'purchases.view',
  'purchases.write',
  'purchases.receive',
  'customers.view',
  'customers.write',
  'reports.sales',
  'reports.inventory',
  'reports.purchases',
  'reports.cash',
  'reports.export',
  'finance.costMargin',
  'admin.audit',
  'admin.users',
  'admin.settings',
  'admin.backup',
] as const

export type Capability = (typeof CAPABILITIES)[number]

const ALL: readonly Role[] = ['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_CLERK']

export const PERMISSIONS: Record<Capability, readonly Role[]> = {
  'dashboard.sales': ['ADMIN', 'MANAGER', 'CASHIER'],
  'dashboard.inventory': ['ADMIN', 'MANAGER', 'INVENTORY_CLERK'],

  'products.view': ALL,
  'products.write': ['ADMIN', 'MANAGER', 'INVENTORY_CLERK'],
  'products.editCost': ['ADMIN', 'MANAGER'],
  'products.deactivate': ['ADMIN', 'MANAGER'],
  'products.import': ['ADMIN', 'MANAGER', 'INVENTORY_CLERK'],
  'products.export': ['ADMIN', 'MANAGER'],
  'catalog.reference': ['ADMIN', 'MANAGER'],

  'inventory.view': ALL,
  'inventory.adjust': ['ADMIN', 'MANAGER', 'INVENTORY_CLERK'],
  'inventory.count': ['ADMIN', 'MANAGER', 'INVENTORY_CLERK'],
  'inventory.alerts': ['ADMIN', 'MANAGER', 'INVENTORY_CLERK'],

  'pos.use': ['ADMIN', 'MANAGER', 'CASHIER'],
  'pos.discount': ['ADMIN', 'MANAGER', 'CASHIER'],
  'pos.priceOverride': ['ADMIN', 'MANAGER'],
  'pos.payment': ['ADMIN', 'MANAGER', 'CASHIER'],
  'pos.splitPayment': ['ADMIN', 'MANAGER', 'CASHIER'],

  'sales.view': ['ADMIN', 'MANAGER'],
  'sales.void': ['ADMIN', 'MANAGER'],
  'sales.refund': ['ADMIN', 'MANAGER'],

  'orders.view': ['ADMIN', 'MANAGER', 'CASHIER'],

  'cash.openClose': ['ADMIN', 'MANAGER', 'CASHIER'],
  'cash.movements': ['ADMIN', 'MANAGER', 'CASHIER'],
  'cash.review': ['ADMIN', 'MANAGER'],

  'suppliers.view': ['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_CLERK'],
  'suppliers.write': ['ADMIN', 'MANAGER'],

  'purchases.view': ['ADMIN', 'MANAGER', 'INVENTORY_CLERK'],
  'purchases.write': ['ADMIN', 'MANAGER'],
  'purchases.receive': ['ADMIN', 'MANAGER', 'INVENTORY_CLERK'],

  'customers.view': ['ADMIN', 'MANAGER', 'CASHIER'],
  'customers.write': ['ADMIN', 'MANAGER', 'CASHIER'],

  'reports.sales': ['ADMIN', 'MANAGER'],
  'reports.inventory': ['ADMIN', 'MANAGER', 'INVENTORY_CLERK'],
  'reports.purchases': ['ADMIN', 'MANAGER', 'INVENTORY_CLERK'],
  'reports.cash': ['ADMIN', 'MANAGER'],
  'reports.export': ['ADMIN', 'MANAGER', 'INVENTORY_CLERK'],

  'finance.costMargin': ['ADMIN', 'MANAGER'],

  'admin.audit': ['ADMIN'],
  'admin.users': ['ADMIN'],
  'admin.settings': ['ADMIN'],
  'admin.backup': ['ADMIN'],
}

export function can(role: Role | null | undefined, capability: Capability): boolean {
  if (!role) return false
  return PERMISSIONS[capability].includes(role)
}

export function assertCapability(role: Role | null | undefined, capability: Capability): void {
  if (!can(role, capability)) {
    throw new Error(`Permiso insuficiente: ${capability}`)
  }
}
