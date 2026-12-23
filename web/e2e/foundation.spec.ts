import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('shows the 15 disciplines and moves between pages', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Command Center' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Disciplines' }).getByRole('listitem')).toHaveCount(15)
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page).toHaveURL('/settings')
  await expect(page).toHaveTitle('Settings | PKU')
})

test('keeps settings after a reload', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('radio', { name: 'Large' }).click()
  await page.getByRole('switch', { name: 'Reduce motion' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large')
  await expect(page.getByRole('switch', { name: 'Reduce motion' })).toBeChecked()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Large' })).toBeChecked()
  await expect(page.getByRole('switch', { name: 'Reduce motion' })).toBeChecked()
  await expect(page.locator('html')).toHaveCSS('font-size', '18px')
})

test('the protection button gives an answer', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Protect my data' }).click()
  await expect(page.getByText(/^(On\. The browser|The browser said no)/)).toBeVisible()
})

test('opens, navigates and saves without internet', async ({ page, context }) => {
  await page.goto('/settings')
  await expect(page.getByText('Ready. PKU opens on this device')).toBeVisible()
  await context.setOffline(true)
  await page.goto('/settings')
  await expect(page.getByRole('status').getByText('Offline').filter({ visible: true })).toHaveCount(1)
  await page.getByRole('radio', { name: 'Small' }).click()
  await expect(page.getByRole('radio', { name: 'Small' })).toBeChecked()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Small' })).toBeChecked()
  await page.getByRole('link', { name: /Command Center|Home/ }).click()
  await expect(page.getByRole('region', { name: 'Disciplines' }).getByRole('listitem')).toHaveCount(15)
})

test('an unknown address offers a way back', async ({ page }) => {
  await page.goto('/nowhere')
  await page.getByRole('link', { name: 'Go to Command Center' }).click()
  await expect(page).toHaveURL('/')
})

for (const path of ['/', '/wiki', '/wiki/unsorted', '/trash', '/settings', '/nowhere']) {
  test(`${path} is accessible and does not scroll sideways`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(errors).toEqual([])
  })
}
