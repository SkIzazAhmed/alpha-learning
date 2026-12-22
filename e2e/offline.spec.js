import { test, expect } from '@playwright/test'

test('a deep link renders offline after the first visit', async ({ page, context }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('alphaLearn.v1')) {
      localStorage.setItem(
        'alphaLearn.v1',
        JSON.stringify({ version: 1, theme: 'scope', looks: { notebook: true, scope: true } }),
      )
    }
  })
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  // The worker does not claim open pages (updates apply on the next open), so the
  // first page it controls is the next one loaded.
  await page.reload()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), { timeout: 15000 })
    .toBe(true)

  await context.setOffline(true)
  const response = await page.goto('/level/w1-ch1')
  expect(response?.fromServiceWorker()).toBe(true)
  await expect(page.getByRole('heading', { level: 1, name: 'Introduction to alpha design' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-look', 'scope')
})
