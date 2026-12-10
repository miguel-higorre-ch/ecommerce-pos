export interface TestAccount {
  email: string
  password: string
}

export const ADMIN: TestAccount = {
  email: process.env.E2E_EMAIL ?? 'owner@example.com',
  password: process.env.E2E_PASSWORD ?? 'password123',
}

export const CASHIER: TestAccount = {
  email: process.env.E2E_CASHIER_EMAIL ?? 'cashier@example.com',
  password: process.env.E2E_CASHIER_PASSWORD ?? 'password123',
}
