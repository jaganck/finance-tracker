import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { addTx, keypad, signIn, tab, today } from './helpers'

const fixture = (name) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url))

test('signs in and shows an empty Home', async ({ page }) => {
  await signIn(page)
  await expect(page.getByText('Nothing logged yet')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Where it went' })).toBeVisible()
})

test('adds spending with the keypad and guesses the category', async ({ page }) => {
  await signIn(page)
  await page.getByRole('button', { name: 'Add transaction' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('textbox', { name: 'What for' }).fill('Coles Chadstone')
  await expect(sheet.getByRole('button', { name: 'Groceries' })).toHaveAttribute('aria-pressed', 'true')
  await keypad(page, '47.315') // third decimal is ignored
  await expect(page.getByTestId('amount')).toHaveText('$47.31')
  await sheet.getByRole('button', { name: 'Add $47.31' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Added $47.31 to Groceries' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Coles Chadstone/ })).toBeVisible()
})

test('edits, deletes and undoes', async ({ page }) => {
  await signIn(page)
  await addTx(page, { amount: '12', note: 'Lunch' })
  await page.getByRole('button', { name: /Lunch/ }).click()
  const sheet = page.getByRole('dialog')
  await keypad(page, '5') // 12 → 125
  await sheet.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByRole('button', { name: /Lunch.*\$125\.00/ })).toBeVisible()

  await page.getByRole('button', { name: /Lunch/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('button', { name: /Lunch/ })).toBeHidden()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: /Lunch/ })).toBeVisible()
})

test('searches Activity', async ({ page }) => {
  await signIn(page)
  await addTx(page, { amount: '9', note: 'Myki top up' })
  await addTx(page, { amount: '30', note: 'Aldi' })
  await tab(page, 'Activity')
  await page.getByRole('searchbox', { name: 'Search transactions' }).fill('myki')
  await expect(page.getByText('1 match')).toBeVisible()
  await expect(page.getByRole('button', { name: /Myki top up/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Aldi/ })).toBeHidden()
})

test('imports a NAB statement', async ({ page }) => {
  await signIn(page)
  await tab(page, 'Settings')
  await page.getByLabel('Choose bank file').setInputFiles(fixture('nab.csv'))
  await expect(page.getByText('NAB · CSV')).toBeVisible()
  await page.getByRole('button', { name: /^Import \d+$/ }).click()
  await expect(page.getByRole('status').filter({ hasText: /Imported \d+ transactions/ })).toBeVisible()
  // Importing the same file again finds nothing new.
  await page.getByLabel('Choose bank file').setInputFiles(fixture('nab.csv'))
  await expect(page.getByRole('tab', { name: 'To import 0' })).toBeVisible()
})

test('asks for the columns of an unknown file and remembers them', async ({ page }) => {
  await signIn(page)
  await tab(page, 'Settings')
  await page.getByLabel('Choose bank file').setInputFiles(fixture('unknown.csv'))
  const sheet = page.getByRole('dialog', { name: 'Pick the columns' })
  await expect(sheet).toBeVisible()
  await sheet.getByLabel('Spending is shown as a positive number').check()
  await sheet.getByRole('button', { name: 'Read the file' }).click()
  await expect(page.getByText(/· CSV/)).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByLabel('Choose bank file').setInputFiles(fixture('unknown.csv'))
  await expect(page.getByText(/· CSV/)).toBeVisible() // no column picker the second time
})

test('a bill with a past date is added straight away', async ({ page }) => {
  await signIn(page)
  await tab(page, 'Settings')
  await page.getByRole('button', { name: 'Add a bill' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Name').fill('Phone')
  await sheet.getByLabel('Amount').fill('35')
  await sheet.getByLabel('Next due').fill(today().slice(0, 8) + '01')
  await sheet.getByRole('button', { name: 'Add bill' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Added 1 bill: Phone' })).toBeVisible()
  await tab(page, 'Activity')
  await expect(page.getByRole('button', { name: /Phone.*bill/ })).toBeVisible()
})

test('adding money to a goal lowers safe to spend', async ({ page }) => {
  await signIn(page)
  await addTx(page, { amount: '1000', note: 'Pay', earned: true })
  await expect(page.getByTestId('safe')).toContainText('$1,000')
  await page.getByRole('button', { name: 'Add a goal' }).click()
  let sheet = page.getByRole('dialog')
  await sheet.getByLabel('Goal').fill('Laptop')
  await sheet.getByLabel('Target').fill('1500')
  await sheet.getByRole('button', { name: 'Add goal' }).click()
  await page.getByRole('button', { name: '+ Add money' }).click()
  sheet = page.getByRole('dialog')
  await sheet.getByLabel('Amount').fill('100')
  await sheet.getByRole('button', { name: 'Add $100.00' }).click()
  await expect(page.getByTestId('safe')).toContainText('$900')
})

test('the add sheet closes with Escape, and by dragging on a phone', async ({ page, isMobile }) => {
  await signIn(page)
  await page.getByRole('button', { name: 'Add transaction' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  if (!isMobile) return
  await page.getByRole('button', { name: 'Add transaction' }).click()
  await page.waitForTimeout(600) // let the sheet finish sliding up before grabbing it
  const box = await page.locator('.grabber').boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  for (let i = 1; i <= 8; i++) { await page.mouse.move(box.x + box.width / 2, box.y + i * 60, { steps: 4 }); await page.waitForTimeout(16) }
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('no sideways scrolling on any screen', async ({ page }) => {
  await signIn(page)
  await addTx(page, { amount: '1234567.89', note: 'A very long description that should never push the page wider than the screen' })
  for (const name of ['Home', 'Activity', 'Insights', 'Settings']) {
    await tab(page, name)
    await page.waitForTimeout(300)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(wide, `${name} scrolls sideways`).toBeLessThanOrEqual(0)
  }
})
