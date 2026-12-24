import { expect } from '@playwright/test'

// Each test gets a brand new anonymous account in the emulator, so data never leaks between tests.
export async function signIn(page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'Sign in for testing' }).click()
  await expect(page.getByTestId('safe')).toBeVisible()
}

export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export async function tab(page, name) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click()
}

// Types an amount on the keypad, e.g. "47.31".
export async function keypad(page, amount) {
  for (const ch of amount) {
    await page.getByRole('button', { name: ch === '.' ? 'Decimal point' : ch, exact: true }).click()
  }
}

export async function addTx(page, { amount, note, earned = false }) {
  await page.getByRole('button', { name: 'Add transaction' }).click()
  const sheet = page.getByRole('dialog')
  if (earned) await sheet.getByRole('radio', { name: 'Earned' }).click()
  await sheet.getByRole('textbox', { name: /What for|From/ }).fill(note)
  await keypad(page, amount)
  await sheet.getByRole('button', { name: /^Add \$/ }).click()
  await expect(sheet).toBeHidden()
}
