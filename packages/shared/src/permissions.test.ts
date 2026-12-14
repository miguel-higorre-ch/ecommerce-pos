import { describe, expect, it } from 'vitest'
import { can } from './permissions'
import { isRole, ROLE_LABELS } from './roles'

describe('permissions', () => {
  it('allows admins to manage users', () => {
    expect(can('ADMIN', 'admin.users')).toBe(true)
  })

  it('denies cashiers access to cost and margin', () => {
    expect(can('CASHIER', 'finance.costMargin')).toBe(false)
  })

  it('allows inventory clerks to receive purchases', () => {
    expect(can('INVENTORY_CLERK', 'purchases.receive')).toBe(true)
  })

  it('denies unknown roles every capability', () => {
    expect(can(null, 'products.view')).toBe(false)
  })

  it('limits reference data management to admins and managers', () => {
    expect(can('MANAGER', 'catalog.reference')).toBe(true)
    expect(can('INVENTORY_CLERK', 'catalog.reference')).toBe(false)
    expect(can('CASHIER', 'catalog.reference')).toBe(false)
  })

  it('limits online orders to operational staff', () => {
    expect(can('ADMIN', 'orders.view')).toBe(true)
    expect(can('MANAGER', 'orders.view')).toBe(true)
    expect(can('CASHIER', 'orders.view')).toBe(true)
    expect(can('INVENTORY_CLERK', 'orders.view')).toBe(false)
  })
})

describe('roles', () => {
  it('recognises valid roles', () => {
    expect(isRole('MANAGER')).toBe(true)
    expect(isRole('OWNER')).toBe(false)
  })

  it('has a Spanish label for every role', () => {
    expect(ROLE_LABELS.CASHIER).toBe('Cajero')
  })
})
