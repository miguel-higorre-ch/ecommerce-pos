import { expect, test } from '@playwright/test'
import { ADMIN } from './support/accounts'
import { signIn } from './support/auth'

test('signs in and completes a cash sale end to end', async ({ page }) => {
  await signIn(page)

  await page.getByRole('navigation').getByRole('link', { name: 'Punto de venta', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Punto de venta' })).toBeVisible()

  // Add a seeded product with stock (HER-001, Martillo de uña 16 oz, Bs 219).
  await page.getByRole('button', { name: /Martillo de uña 16 oz/ }).click()
  await expect(page.getByText('Bs 219,00').first()).toBeVisible()

  await page.getByRole('button', { name: 'Cobrar' }).click()
  await expect(page.getByRole('heading', { name: 'Cobrar venta' })).toBeVisible()

  // The cash amount is prefilled with the total, so the sale can be posted.
  await page.getByRole('button', { name: 'Registrar venta' }).click()

  // Receipt page with a generated receipt number and the sold item.
  await expect(page).toHaveURL(/\/sales\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { name: 'Recibo de venta' })).toBeVisible()
  await expect(page.getByText(/^REC-\d{6}$/)).toBeVisible()
  await expect(page.getByText('Martillo de uña 16 oz')).toBeVisible()
  await expect(page.getByText('Bs 219,00').first()).toBeVisible()
})

test('shows the CPP and kardex costs in inventory', async ({ page }) => {
  await signIn(page)

  await page.getByRole('navigation').getByRole('link', { name: 'Inventario', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Inventario' })).toBeVisible()

  await page.getByRole('link', { name: 'Martillo de uña 16 oz' }).click()
  await expect(page.getByRole('heading', { name: 'Martillo de uña 16 oz' })).toBeVisible()

  await expect(page.getByText('CPP: Bs 145,00')).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Costo unitario' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Costo total' })).toBeVisible()
})

test('rejects invalid credentials', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico').fill(ADMIN.email)
  await page.getByLabel('Contraseña').fill('wrong-password')
  await page.getByRole('button', { name: 'Entrar' }).click()

  await expect(page.getByText('Credenciales inválidas o usuario inactivo.')).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})
