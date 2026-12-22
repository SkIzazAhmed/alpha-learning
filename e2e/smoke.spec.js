import { test, expect } from '@playwright/test'

// A minimal AlphaLearn smoke: the home page, the fund, World 1 and the first lesson.
test('phone: open home, see the fund and World 1, open the first lesson', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-look', 'notebook')
  await expect(page.getByRole('heading', { level: 1, name: 'AlphaLearn' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Fund \$10,000/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /World 1.*Getting started/ })).toBeVisible()

  await page.getByRole('link', { name: 'Continue: What an alpha is' }).click()
  await expect(page).toHaveURL(/\/lesson\/w1-ch1-l1$/)
  await expect(page.getByRole('heading', { level: 1, name: 'What an alpha is' })).toBeVisible()
  await expect(page.getByRole('main')).toHaveCount(1)
  await expect(page.getByRole('link', { name: /Fund/ })).toHaveCount(1)

  // No sideways scroll on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
