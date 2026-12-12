import { expect, test } from '@playwright/test'
import { CASHIER } from './support/accounts'
import { signIn } from './support/auth'

const ACTIVE_SESSION = 'Sesión activa'
const OPEN_FORM = 'Abrir caja'

test('opens cash, sells, records a movement, and closes balanced', async ({ page }) => {
  await signIn(page, CASHIER)

  await page.getByRole('navigation').getByRole('link', { name: 'Caja', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Caja' })).toBeVisible()

  // A previous aborted run may have left a session open for this cashier.
  const activeTitle = page.getByText(ACTIVE_SESSION)
  const openTitle = page.getByText(OPEN_FORM)
  await expect(activeTitle.or(openTitle)).toBeVisible()

  if (await activeTitle.isVisible()) {
    await page.getByRole('button', { name: 'Cerrar caja' }).click()
    await page.getByRole('button', { name: 'Confirmar cierre' }).click()
    await expect(openTitle).toBeVisible()
  }

  // Open with a Bs 100 float.
  await page.getByLabel('Fondo inicial').fill('100')
  await page.getByRole('button', { name: 'Abrir sesión' }).click()
  await expect(activeTitle).toBeVisible()

  // Sell one Martillo (Bs 219 cash) from the POS.
  await page.getByRole('navigation').getByRole('link', { name: 'Punto de venta', exact: true }).click()
  await page.getByRole('button', { name: /Martillo de uña 16 oz/ }).click()
  await page.getByRole('button', { name: 'Cobrar' }).click()
  await page.getByRole('button', { name: 'Registrar venta' }).click()
  await expect(page.getByRole('heading', { name: 'Recibo de venta' })).toBeVisible()

  // The sale must be linked to the drawer: 100 float + 219 cash sale.
  await page.getByRole('navigation').getByRole('link', { name: 'Caja', exact: true }).click()
  const expectedCash = page.locator('dt:has-text("Efectivo esperado") + dd')
  await expect(page.locator('dt:has-text("Ventas en efectivo") + dd')).toHaveText('Bs 219,00')
  await expect(expectedCash).toHaveText('Bs 319,00')

  // Cash in Bs 50 → expected 369.
  await page.getByRole('button', { name: 'Registrar movimiento' }).click()
  await page.getByLabel('Monto').fill('50')
  await page.getByLabel('Motivo').fill('Fondo adicional')
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  await expect(expectedCash).toHaveText('Bs 369,00')

  // Close with the expected amount prefilled → variance zero.
  await page.getByRole('button', { name: 'Cerrar caja' }).click()
  await expect(page.getByLabel('Efectivo contado')).toHaveValue('369.00')
  await page.getByRole('button', { name: 'Confirmar cierre' }).click()

  await expect(openTitle).toBeVisible()
  await expect(page.getByText('Cuadrada').first()).toBeVisible()
})
