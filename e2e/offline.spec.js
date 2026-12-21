import { test, expect } from '@playwright/test'

test('a deep link renders offline after the first visit', async ({ page, context }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('alphaLearn.v1')) {
      localStorage.setItem(
        'alphaLearn.v1',
        JSON.stringify({ version: 2, theme: 'scope', awards: {}, answers: {}, solved: {} }),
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
  const response = await page.goto('/station/metrics')
  expect(response?.fromServiceWorker()).toBe(true)
  await expect(page.getByRole('heading', { name: 'Metrics' }).first()).toBeVisible()
})
