import { expect, test } from '@playwright/test'
import { signIn } from './support/auth'

test('records a stock count and posts the adjustment', async ({ page }) => {
  await signIn(page)

  await page.getByRole('navigation').getByRole('link', { name: 'Inventario', exact: true }).click()
  await page.getByRole('link', { name: 'Conteos' }).click()
  await expect(page.getByRole('heading', { name: 'Conteos de inventario' })).toBeVisible()

  await page.getByLabel('Notas').fill('Conteo E2E')
  await page.getByRole('button', { name: 'Iniciar conteo' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Hoja de conteo' })).toBeVisible()

  // Count a product no other E2E flow touches, two units above the system count.
  const row = page.getByRole('row').filter({ hasText: 'TOR-001' })
  await expect(row).toBeVisible()
  const systemText = await row.locator('td').nth(2).innerText()
  const systemQuantity = Number(systemText.replace(/[^\d,.-]/g, '').replace(',', '.'))
  const countedQuantity = systemQuantity + 2

  await row.getByRole('spinbutton').fill(String(countedQuantity))
  await expect(row.getByText('+2', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Confirmar conteo' }).click()
  await expect(page.getByText('Conteo confirmado y ajustes registrados.')).toBeVisible()
  await expect(page.getByText('Este conteo ya fue procesado y no se puede editar.')).toBeVisible()

  // The balance and the kardex reflect the posted adjustment.
  await page.getByRole('navigation').getByRole('link', { name: 'Inventario', exact: true }).click()
  await page.getByRole('link', { name: /Tornillo pija/ }).click()
  await expect(page.getByRole('heading', { name: /Tornillo pija/ })).toBeVisible()

  const balanceCard = page.getByText('Existencia', { exact: true }).locator('..')
  await expect(balanceCard).toContainText(String(countedQuantity))

  const adjustmentRow = page.getByRole('row').filter({ hasText: 'Ajuste' }).first()
  await expect(adjustmentRow).toContainText('+2')
})
