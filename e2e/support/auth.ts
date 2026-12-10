import { expect, type Page } from '@playwright/test'
import type { TestAccount } from './accounts'
import { ADMIN } from './accounts'

export async function signIn(page: Page, account: TestAccount = ADMIN): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico').fill(account.email)
  await page.getByLabel('Contraseña').fill(account.password)
  await page.getByRole('button', { name: 'Entrar' }).click()
}